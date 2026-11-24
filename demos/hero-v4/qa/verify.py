"""Exercise a running Hero V4 demo with Playwright. Requires Pillow and zxing-cpp."""

import argparse
import json
import math
from io import BytesIO
import time
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image
import zxingcpp
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "evidence"
MEDIA = ("video", "photo", "audio", "pdf")
EXPECTED_QR = "http://localhost:4390/hero-demo/#example"
CASES = {
    "desktop": (1440, 900),
    "android-390": (390, 844),
    "android-375": (375, 812),
    "android-360": (360, 800),
    "webkit-390": (390, 844),
    "webkit-auto": (390, 844),
    "fallback": (390, 844),
    "reduced": (1440, 900),
    "low-power": (360, 800),
    "throttled": (390, 844),
}


def decode(path):
    with Image.open(path) as image:
        return [result.text for result in zxingcpp.read_barcodes(image)]


def require(condition, detail):
    if not condition:
        raise AssertionError(str(detail))
    return detail


def layout(page):
    return page.evaluate("""() => {
      const box = document.querySelector('#create-btn').getBoundingClientRect();
      const center = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return {width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
        height: innerHeight, ctaBottom: Math.round(box.bottom),
        ctaHit: !!center?.closest('#create-btn'), totalHeight: document.documentElement.scrollHeight};
    }""")


def stats(page):
    return page.locator("#stage").evaluate("el => el.getSceneStats?.() || {}")


def center_stage(stage):
    stage.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")


def begin_scroll_probe(page):
    page.evaluate("""() => {
      window.qaScroll = {times:[], start:performance.now()};
      const sample = t => {
        if (!window.qaScroll) return;
        window.qaScroll.times.push(t);
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }""")


def end_scroll_probe(page):
    times = page.evaluate("() => {const times=window.qaScroll.times;window.qaScroll=null;return times}")
    values = sorted(b-a for a,b in zip(times,times[1:]))
    if not values:
        return {"intervals":0}
    return {"intervals":len(values), "p95Ms":round(values[math.ceil(len(values)*.95)-1],1),
            "maxMs":round(values[-1],1), "over50Ms":sum(v>50 for v in values)}


def perf(page):
    return page.evaluate("""() => {
      const navigation = performance.getEntriesByType('navigation')[0];
      const entries = performance.getEntriesByType('resource');
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return {domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
        loadMs: Math.round(navigation.loadEventEnd), fcpMs: fcp && Math.round(fcp.startTime),
        lcpMs: window.qaLcp || null, timeToWebglReadyMs: window.qaReady || null,
        transferBytes: navigation.transferSize + entries.reduce((n,e) => n+e.transferSize,0),
        resourceCount: entries.length, startupRequests: entries.map(e=>new URL(e.name).pathname)};
    }""")


def actual_fps(page):
    first = page.evaluate("() => [performance.now(), document.querySelector('#stage').getSceneStats()]")
    page.wait_for_timeout(3000)
    end = page.evaluate("() => [performance.now(), document.querySelector('#stage').getSceneStats()]")
    duration = (end[0] - first[0]) / 1000
    frames = end[1]["frames"] - first[1]["frames"]
    return {"elapsedSeconds": round(duration, 2), "renderedFrames": frames,
            "fps": round(frames / duration, 1), "scene": end[1]}


def raf_probe(page, simple_gl=False):
    return page.evaluate("""async simpleGL => {
      let gl, canvas;
      if (simpleGL) {
        canvas=document.createElement('canvas'); canvas.width=460; canvas.height=460;
        document.body.append(canvas); gl=canvas.getContext('webgl2'); gl.clearColor(.15,.3,.2,1);
      }
      const start=performance.now(); let frames=0;
      await new Promise(resolve => {
        const step=() => {
          frames++; if (gl) gl.clear(gl.COLOR_BUFFER_BIT);
          if (performance.now()-start>=2200) resolve(); else requestAnimationFrame(step);
        }; requestAnimationFrame(step);
      });
      const ms=performance.now()-start;
      if (canvas) canvas.remove();
      return {frames, milliseconds:Math.round(ms), fps:Math.round(frames*10000/ms)/10};
    }""",simple_gl)


def audio_detail(browser, base_url):
    context = browser.new_context(viewport={"width":1440,"height":900},device_scale_factor=2,locale="es-MX")
    try:
        page = context.new_page()
        page.goto(base_url)
        page.wait_for_function("document.querySelector('#stage').dataset.renderer==='webgl'")
        page.wait_for_timeout(2600)
        stage = page.locator("#stage")
        area = stage.bounding_box()
        label = stage.locator('[data-label="audio"]').bounding_box()
        w = round(area["width"]*.36)
        h = round(area["width"]*.365)
        clip = {"x":round(label["x"]+label["width"]/2-w/2), "y":round(label["y"]+label["height"]+9-h),
                "width":w, "height":h}
        page.screenshot(path=EVIDENCE/"audio-detail.png",clip=clip)
        return {"pageDPR":2,"canvasDPR":stats(page)["dpr"],"cssClip":clip}
    finally:
        context.close()


def swipe(cdp, start, end):
    def touch(kind, x, y):
        points = [] if kind == "touchEnd" else [{"x": x, "y": y}]
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

    touch("touchStart", *start)
    for step in range(1, 9):
        ratio = step / 8
        touch("touchMove", *(a + (b - a) * ratio for a, b in zip(start, end)))
        time.sleep(0.018)
    touch("touchEnd", *end)


def test_case(pw, browser, case, base_url):
    width, height = CASES[case]
    phone = width < 600
    webkit = case.startswith("webkit")
    profile = pw.devices["iPhone 13"] if webkit else pw.devices["Pixel 7"] if phone else {}
    options = {**profile, "viewport": {"width": width, "height": height},
               "locale": "es-MX", "reduced_motion": "reduce" if case == "reduced" else "no-preference"}
    options.pop("default_browser_type", None)
    context = browser.new_context(**options)
    page = context.new_page()
    page.set_default_timeout(20000 if webkit else 6000)
    errors, bad, requests, mutations = [], [], [], []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda response: bad.append([response.status, response.url]) if response.status >= 400 else None)
    page.on("request", lambda req: requests.append(req.url))
    page.on("request", lambda req: mutations.append([req.method, req.url]) if req.method not in ("GET","HEAD","OPTIONS") else None)
    page.add_init_script("""
      if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) {
        new PerformanceObserver(list => {window.qaLcp = Math.round(list.getEntries().at(-1).startTime)})
          .observe({type:'largest-contentful-paint', buffered:true});
      }
      new MutationObserver(() => {
        if (!window.qaReady && document.getElementById('stage')?.dataset.renderer === 'webgl')
          window.qaReady = Math.round(performance.now());
        if (window.qaReady && !window.qaFallbackAt && document.getElementById('stage')?.dataset.modeReason === 'low-fps')
          window.qaFallbackAt = Math.round(performance.now());
      }).observe(document, {subtree:true, attributes:true, attributeFilter:['data-renderer']});
    """)
    if case == "fallback":
        page.add_init_script("""
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(name,...args) {
            return /webgl/.test(name) ? null : original.call(this,name,...args);
          };""")
    if case == "throttled":
        page.add_init_script("""
          window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()),220);
          window.cancelAnimationFrame = clearTimeout;
        """)
    result = {"viewport": [width, height], "browser": browser.version, "checks": {}}

    def check(name, fn):
        try:
            result["checks"][name] = {"pass": True, "detail": fn()}
        except Exception as e:
            result["checks"][name] = {"pass": False, "detail": str(e).split("Call log:")[0].strip()}
            print(f"  {case}.{name}: {e}", flush=True)

    try:
        suffix = "?mode=2d" if case == "low-power" else "?mode=3d" if case == "webkit-390" else ""
        page.goto(base_url + suffix, wait_until="load")
        page.wait_for_function("['webgl','2d'].includes(document.querySelector('#stage')?.dataset.renderer)")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(1200)
        if case == "webkit-auto":
            timeline = []
            deadline = time.monotonic() + 18
            while time.monotonic() < deadline:
                snapshot = page.evaluate("""() => {
                    const el=document.querySelector('#stage');
                    return {elapsedMs:Math.round(performance.now()), renderer:el.dataset.renderer,
                      reason:el.dataset.modeReason, frames:el.getSceneStats()?.frames || 0,
                      visible:el.getSceneStats()?.visible ?? null};
                }""")
                timeline.append(snapshot)
                if snapshot["reason"] == "low-fps":
                    break
                page.wait_for_timeout(750)
            result["defaultSceneTimeline"] = timeline
            if timeline[-1]["renderer"] == "2d":
                result["fallbackDocumentRAF"] = raf_probe(page)
        if case == "throttled":
            page.wait_for_function("window.qaFallbackAt",timeout=40000)
        if case in ("webkit-auto","throttled"):
            result["autoFallbackMs"] = page.evaluate("window.qaFallbackAt ? window.qaFallbackAt-window.qaReady : null")
        result["browserUA"] = page.evaluate("navigator.userAgent")
        result["performance"] = perf(page)
        initial_media = [u for u in requests if Path(urlsplit(u).path).suffix.lower() in (".mp4", ".webm", ".wav", ".mp3", ".m4a", ".pdf")]
        check("noMediaFileOnLoad", lambda: require(not initial_media, initial_media))
        geometry = layout(page)
        check("layout", lambda: require(geometry["scrollWidth"] == width and geometry["ctaBottom"] <= height and geometry["ctaHit"], geometry))
        stage = page.locator("#stage")
        renderer = stage.get_attribute("data-renderer")
        expected = ("2d" if case in ("fallback", "low-power","throttled") or case=="webkit-auto" and result["autoFallbackMs"] else "webgl")
        check("renderer", lambda: require(renderer == expected, renderer))
        full_test = case == "desktop" or phone and case not in ("fallback", "low-power", "webkit-auto", "throttled")
        if renderer == "webgl":
            result["gpu"] = stage.evaluate("""el => {
              const gl = el.querySelector('canvas')?.getContext('webgl2'); if (!gl) return null;
              const ext = gl.getExtension('WEBGL_debug_renderer_info');
              return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
            }""")
            result["renderSample"] = actual_fps(page)
        if full_test:
            screenshot = EVIDENCE / f"{case}.png"
            page.screenshot(path=screenshot, full_page=True, timeout=45000)
            check("decodeFullPageScreenshot", lambda: require(EXPECTED_QR in (codes := decode(screenshot)), codes))
            if webkit and renderer == "webgl":
                result["postScreenshotSample"] = actual_fps(page)
        dialog = page.locator("#media-preview[open]")

        def close():
            if dialog.count():
                dialog.get_by_role("button", name="Cerrar vista previa").click()
            dialog.wait_for(state="hidden")

        def tap_label(label):
            # A floating, world-projected label never reaches Playwright WebKit's
            # "stable" threshold. Apply a normal touch at its live screen centre.
            center_stage(stage)
            point = label.bounding_box()
            page.touchscreen.tap(point["x"]+point["width"]/2, point["y"]+point["height"]/2)

        def media(kind):
            close()
            label = stage.locator(f'[data-label="{kind}"]')
            if phone:
                tap_label(label)
                focused = stage.get_attribute("data-focus")
                require(focused == kind and dialog.count() == 0, f"first tap: {focused}")
                tap_label(label)
            else:
                label.click()
            dialog.wait_for()
            require(dialog.get_attribute("data-media") == kind, dialog.get_attribute("data-media"))
            if kind in ("video", "audio"):
                playback = dialog.locator(kind).evaluate("""async el => {
                  el.muted=true;
                  try { await el.play(); } catch (error) {return {error:error.name};}
                  await new Promise(resolve => setTimeout(resolve,250));
                  const info = {time:el.currentTime, duration:el.duration, src:el.currentSrc,
                    width:el.videoWidth || null}; el.pause(); return info;
                }""", timeout=10000)
                if "error" in playback and webkit:
                    original = "flor.mp4" if kind == "video" else "brisa.mp3"
                    download = dialog.locator(f'a[download="{original}"]')
                    download.wait_for(state="visible")
                    received = context.request.get(download.evaluate("a=>a.href"))
                    original_bytes = (ROOT / "hero-demo" / "assets" / original).read_bytes()
                    require(received.ok and received.body() == original_bytes, "Original file unavailable")
                    detail = {"nativePlayback":False,"error":playback["error"],"downloadVerified":original,
                              "verifiedBytes":len(original_bytes)}
                    if kind == "video":
                        dialog.get_by_role("button",name="Reproducir fotogramas").click()
                        page.wait_for_function("Number(document.querySelector('dialog[open] canvas')?.dataset.frame)>1",timeout=15000)
                        frame = dialog.locator("canvas").get_attribute("data-frame")
                        dialog.get_by_role("button",name="Pausar").click()
                        detail["fallbackFrame"] = frame
                else:
                    require("error" not in playback and playback["duration"] > 0 and playback["time"] > 0, playback)
                    if kind == "video":
                        require(playback["width"] > 0, playback)
                    detail = {"nativePlayback":True, **playback}
            elif kind == "photo":
                detail = dialog.locator("img").first.evaluate("async img => {await img.decode();return [img.naturalWidth,img.naturalHeight]}")
                require(min(detail) > 64, detail)
            else:
                link = dialog.locator('a[href*=".pdf"]').first
                response = context.request.get(link.evaluate("a=>a.href"))
                detail = [response.status, response.body()[:5].decode("ascii", "replace"), len(response.body())]
                require(detail[0] == 200 and detail[1] == "%PDF-", detail)
            close()
            return detail

        if case in ("desktop", "android-390", "webkit-390"):
            for kind in MEDIA:
                check(f"preview-{kind}", lambda k=kind: media(k))
            close()
        elif case != "reduced":
            check("preview-photo", lambda: media("photo"))
            close()

        if case == "desktop":
            def pick_mesh(kind, distances=(.065,.09,.045,.12), offsets=(0,-.014,.014,-.035,.035)):
                center_stage(stage)
                area = stage.bounding_box()
                label = stage.locator(f'[data-label="{kind}"]').bounding_box()
                for distance in distances:
                    for offset in offsets:
                        x = label["x"] + label["width"]/2 + area["width"]*offset
                        y = label["y"] - area["width"]*distance
                        if page.evaluate("([x,y]) => document.elementFromPoint(x,y)?.tagName", [x,y]) != "CANVAS":
                            continue
                        page.mouse.move(x,y)
                        if stage.get_attribute("data-hover") != kind:
                            continue
                        page.mouse.click(x,y)
                        dialog.wait_for()
                        found = dialog.get_attribute("data-media")
                        close()
                        return require(found == kind, {"canvasHit": found, "viewportPoint": [round(x),round(y)]})
                raise AssertionError("No WebGL mesh ray hit at the sampled points")
            for kind in MEDIA:
                check(f"canvasRaycast-{kind}", lambda k=kind: pick_mesh(k))
            check("headphoneEarcup", lambda: pick_mesh("audio",(.08,.09,.06),(-.072,-.080,-.064)))
            check("headphoneOpening", lambda: pick_mesh("audio",(.13,.12),(0,)))
            check("headphoneDetailScreenshot", lambda: audio_detail(browser,base_url))
            def motion():
                area = stage.bounding_box()
                left, top, w, h = (area[k] for k in ("x","y","width","height"))
                page.mouse.move(left+w*.15, top+h*.42)
                page.wait_for_timeout(500)
                a = stats(page)
                page.mouse.move(left+w*.85, top+h*.68)
                page.wait_for_timeout(500)
                b = stats(page)
                require(abs(b["parallaxX"]-a["parallaxX"]) > .15, [a,b])
                stage.locator('[data-label="pdf"]').hover()
                page.wait_for_function("document.querySelector('#stage').dataset.hover === 'pdf'")
                return [a["parallaxX"], b["parallaxX"], "pdf"]
            check("parallaxAndHover", motion)

            def convergence():
                page.evaluate("scrollTo({top:0,behavior:'instant'})")
                page.wait_for_timeout(1000)
                before = stats(page)["progress"]
                begin_scroll_probe(page)
                for _ in range(4):
                    page.mouse.wheel(0, 45)
                    page.wait_for_timeout(45)
                page.wait_for_timeout(250)
                result["nativeScrollRAF"] = end_scroll_probe(page)
                page.wait_for_timeout(1000)
                after = stats(page)["progress"]
                yy = page.evaluate("scrollY")
                return require(yy > 30 and after > before + .08, [before, after, yy])
            check("wheelConvergence", convergence)

            def pause():
                stage.evaluate("el=>el.style.transform='translateY(400vh)'")
                page.wait_for_function("!document.querySelector('#stage').getSceneStats().visible")
                a = stats(page)["frames"]
                page.wait_for_timeout(500)
                b = stats(page)["frames"]
                stage.evaluate("el=>el.style.removeProperty('transform')")
                return require(a == b, [a, b, "stage temporarily moved outside viewport"])
            check("offscreenPause", pause)

        if case.startswith("android"):
            def touch_navigation():
                center_stage(stage)
                area = stage.bounding_box()
                y = min(height-75, max(80, area["y"]+area["height"]*.48))
                cdp = context.new_cdp_session(page)
                old = stage.get_attribute("data-focus")
                swipe(cdp, (width*.8,y), (width*.22,y))
                page.wait_for_timeout(300)
                new = stage.get_attribute("data-focus")
                require(new in MEDIA and old != new, [old,new])
                page.evaluate("scrollTo({top:0,behavior:'instant'})")
                page.wait_for_timeout(150)
                box = stage.bounding_box()
                start_y = min(height - 20, box["y"] + box["height"] - 4)
                before = page.evaluate("scrollY")
                begin_scroll_probe(page)
                swipe(cdp, (width*.45, start_y), (width*.45, max(28,start_y-245)))
                page.wait_for_timeout(250)
                result["nativeScrollRAF"] = end_scroll_probe(page)
                after = page.evaluate("scrollY")
                cdp.detach()
                return require(after > before + 20, {"swipeFocus":[old,new], "verticalScroll":[before,after]})
            check("nativeSwipeAndScroll", touch_navigation)

        if case in ("android-390","webkit-390"):
            def finger_pick(kind):
                center_stage(stage)
                area = stage.bounding_box()
                label = stage.locator(f'[data-label="{kind}"]').bounding_box()
                for distance in (.075,.095,.055,.12):
                    for offset in (0,-.016,.016):
                        x = label["x"]+label["width"]/2 + area["width"]*offset
                        y = label["y"]-area["width"]*distance
                        if page.evaluate("([x,y])=>document.elementFromPoint(x,y)?.tagName", [x,y]) != "CANVAS":
                            continue
                        page.touchscreen.tap(x,y)
                        if stage.get_attribute("data-focus") != kind:
                            if dialog.count():
                                close()
                            continue
                        if not dialog.count():
                            page.touchscreen.tap(x,y)
                        page.wait_for_timeout(220)
                        if not dialog.count():
                            label = stage.locator(f'[data-label="{kind}"]').bounding_box()
                            continue
                        selected = dialog.get_attribute("data-media")
                        close()
                        return require(selected == kind, {"canvasTouch":selected,"point":[round(x),round(y)]})
                raise AssertionError("Touch did not select this mesh")
            for kind in MEDIA:
                check(f"touchMesh-{kind}", lambda k=kind: finger_pick(k))

        if case == "reduced":
            sample = result.get("renderSample", {})
            check("reducedMotionIdle", lambda: require(sample.get("scene",{}).get("reducedMotion") and sample["renderedFrames"] <= 2,sample))

        def qr():
            label = stage.locator('[data-label="qr"]')
            tap_label(label) if phone else label.click()
            if not dialog.count() and phone:
                tap_label(label)
            dialog.wait_for()
            require(dialog.get_attribute("data-media") == "qr", dialog.get_attribute("data-media"))
            file = EVIDENCE / f"qr-focus-{case}.png"
            if case == "desktop":
                page.screenshot(path=file)
                codes = decode(file)
                require(EXPECTED_QR in codes, codes)
            close()
            page.locator("#example-btn").click()
            dialog.wait_for()
            detail = dialog.get_attribute("data-media")
            if detail == "qr":
                dialog.locator("[data-preview=photo]").click()
                require(dialog.get_attribute("data-media") == "photo","Cannot open an item from the collection")
                dialog.locator("[data-collection]").click()
                require(dialog.get_attribute("data-media") == "qr","Cannot return to the collection")
            page.keyboard.press("Escape")
            dialog.wait_for(state="hidden")
            return require(detail == "qr", detail)
        check("qrAndDirectExample", qr)
        close()
        def text_entry():
            button = page.locator('[data-media="audio"]:not(dialog)').first
            button.tap() if phone else button.click()
            dialog.wait_for()
            detail = dialog.get_attribute("data-media")
            close()
            return require(detail == "audio", detail)
        check("textEntry", text_entry)
        if case in ("webkit-auto","throttled") and result["autoFallbackMs"]:
            def restore_3d():
                page.locator("#view-mode").click()
                page.wait_for_function("document.querySelector('#stage').dataset.renderer==='webgl'")
                center_stage(stage)
                page.wait_for_timeout(7200)
                info = stats(page)
                return require(stage.get_attribute("data-renderer") == "webgl" and info["frames"]>4,info)
            check("restore3DAfterLowFps", restore_3d)
        if case in ("desktop","android-390"):
            def generate():
                page.locator("#create-btn").click()
                creator = page.locator("#creator[open]")
                creator.locator("#qr-url").fill("https://example.org/hero-v4")
                creator.get_by_role("button", name="Generar QR").click()
                generated = creator.locator("canvas")
                generated.wait_for(state="visible")
                codes = decode(BytesIO(generated.screenshot()))
                uri = creator.locator("a[download]").get_attribute("href")
                creator.get_by_role("button", name="Cerrar").click()
                require(uri and uri.startswith(("blob:", "data:image/png")), "Download missing")
                return require("https://example.org/hero-v4" in codes and not mutations, {"decoded": codes, "mutationRequests": mutations})
            check("generateQRLocally", generate)
        if case == "desktop":
            def switch_viewports():
                modes = []
                for size in ({"width":390,"height":844},{"width":1440,"height":900}):
                    page.set_viewport_size(size)
                    page.wait_for_function("(w)=>document.querySelector('#stage').getSceneStats()?.mobile === (w<761)", arg=size["width"])
                    modes.append([size["width"],stats(page)["mobile"]])
                return modes
            check("resizeLive", switch_viewports)
            def graceful_loss():
                page.locator("#view-mode").click()
                page.wait_for_function("document.querySelector('#stage').dataset.renderer==='2d'")
                page.locator("#view-mode").click()
                page.wait_for_function("document.querySelector('#stage').dataset.renderer==='webgl'")
                stage.evaluate("el=>el.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
                page.wait_for_function("document.querySelector('#stage').dataset.renderer==='2d'")
                return text_entry()
            check("toggleAndContextLoss", graceful_loss)
        check("consoleAndHttp", lambda: require(not errors and not bad, {"errors":errors, "httpErrors":bad}))
        if case == "webkit-auto":
            page.goto("about:blank")
            result["emptyDocumentRAF"] = raf_probe(page)
            result["singleWebglClearRAF"] = raf_probe(page, simple_gl=True)
    except Exception as error:
        result["checks"]["testSetup"] = {"pass":False, "detail":str(error)}
    finally:
        context.close()
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:4390/hero-demo/")
    parser.add_argument("--cases", choices=CASES.keys(), nargs="+", default=list(CASES))
    args = parser.parse_args()
    EVIDENCE.mkdir(exist_ok=True)
    failed = False
    with sync_playwright() as pw:
        for case in args.cases:
            print(f"Checking {case}", flush=True)
            try:
                browser = pw.webkit.launch() if case.startswith("webkit") else pw.chromium.launch(channel="chrome")
                try:
                    data = test_case(pw, browser, case, args.url)
                finally:
                    browser.close()
            except Exception as error:
                data = {"checks":{"browserLaunch":{"pass":False,"detail":str(error)}}}
            output = EVIDENCE / f"{case}.json"
            output.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            failed |= any(not item["pass"] for item in data["checks"].values())
    raise SystemExit(int(failed))


if __name__ == "__main__":
    main()
