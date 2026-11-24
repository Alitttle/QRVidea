import * as THREE from 'three';
import {buildObjects} from './geometry.js';

// Positions in each arrangement have their own resting distance, depth and
// orientation; the phone is composed along its vertical axis.
const configurations = {
  desktop: {
    qr:    {p:[.03,.03,.56],    r:[.105,-.18,-.068], size:[2.99,2.99]},
    video: {p:[-2.24,1.39,.27], r:[.14,.29,.095],    size:[1.92,1.28]},
    photo: {p:[2.32,1.40,-.02], r:[-.13,-.25,-.13],  size:[1.73,1.76]},
    audio: {p:[-2.52,-1.38,.38],r:[.10,.24,.155],    size:[1.93,1.78]},
    pdf:   {p:[2.34,-1.43,.15], r:[.105,-.25,-.11],  size:[1.39,1.65]}
  },
  mobile: {
    qr:    {p:[0,0,.52],        r:[.075,-.125,-.045], size:[2.99,2.99]},
    video: {p:[-1.64,2.13,.16], r:[.09,.23,.09],     size:[1.92,1.28]},
    photo: {p:[1.57,2.27,-.05], r:[-.08,-.22,-.14],  size:[1.73,1.76]},
    audio: {p:[-1.82,-1.83,.31],r:[.08,.21,.13],     size:[1.93,1.78]},
    pdf:   {p:[1.43,-1.80,.04], r:[.08,-.21,-.12],   size:[1.39,1.65]}
  }
};
const clamp = THREE.MathUtils.clamp;

function releaseMeshes(group) {
  const materials = new Set(), textures = new Set();
  group.traverse(object => {
    object.geometry?.dispose();
    if (Array.isArray(object.material)) {
      for (const material of object.material) materials.add(material);
    } else if (object.material) {
      materials.add(object.material);
    }
    if (object.isInstancedMesh) object.dispose();
  });
  for (const material of materials) {
    if (material.map) textures.add(material.map);
    if (material.matcap) textures.add(material.matcap);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
}

// Called from completed renders only. A null timestamp breaks the observation
// period so hidden tabs, offscreen time and open previews never lower the rate.
function observeSlowFrames(notify) {
  let warmupStart = null, windowStart = null, frameCount = 0, slowWindows = 0, reported = false;
  return function sample(time) {
    if (reported) return;
    if (time === null) {
      warmupStart = windowStart = null;
      frameCount = slowWindows = 0;
      return;
    }
    if (warmupStart === null) warmupStart = time;
    if (time - warmupStart < 2000) return;
    if (windowStart === null) {windowStart = time; return;}
    frameCount++;
    const duration = time - windowStart;
    if (duration < 1000) return;
    const fps = 1000 * frameCount / duration;
    slowWindows = fps < 10 ? slowWindows + 1 : 0;
    windowStart = time;
    frameCount = 0;
    if (slowWindows === 3) {
      reported = true;
      notify({fps});
    }
  };
}

export function createScene({host, qrImage, assets, onActivate, onHover, onPositions, onFallback, onSlow}) {
  const mobileQuery = matchMedia('(max-width: 760px)');
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let mobile = mobileQuery.matches;
  let reducedMotion = reducedQuery.matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true, antialias: true, powerPreference: mobile ? 'low-power' : 'default'
    });
  } catch (error) {
    onFallback?.(error);
    return null;
  }
  renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'hero-scene-canvas';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style, {display:'block',width:'100%',height:'100%',touchAction:'pan-y'});
  host.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-4,4,3,-3,.1,35);
  camera.position.z = 12;
  camera.updateMatrixWorld();
  scene.add(new THREE.HemisphereLight(0xfffaee,0xaabfac,1.8));
  const key = new THREE.DirectionalLight(0xfff9eb,1.4);
  key.position.set(-3,5,7);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xc9e7da,.65);
  fill.position.set(4,1,3);
  fill.visible = !mobile;
  scene.add(fill);
  const art = new THREE.Group();
  scene.add(art);
  let models = buildObjects(art,{qrImage,assets,mobile,onLoad:invalidate});
  let entries = Object.entries(models.objects);
  let selectable = Object.values(models.objects);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const parallax = new THREE.Vector2();
  const targetParallax = new THREE.Vector2();
  const projected = new THREE.Vector3();
  let width = 1, height = 1, dpr = 1;
  let progress = 0, targetProgress = 0, frames = 0, elapsed = 0;
  let focus = null, hover = null, rayHover = null;
  let lastTime = 0, nextFrame = 0, frame = 0, pointerStart = null, clickTarget = null;
  let inView = true, disposed = false, needsAnchors = true;
  const previousPositions = {};
  const emphasis = {qr:0, video:0, photo:0, audio:0, pdf:0};
  const visibility = () => inView && !document.hidden;
  // Omitting onSlow is the caller's explicit "keep 3D" choice.
  const sampleSlow = onSlow ? observeSlowFrames(onSlow) : null;

  function resize() {
    width = Math.max(1,host.clientWidth);
    height = Math.max(1,host.clientHeight);
    if (mobile!==mobileQuery.matches) {
      mobile = mobileQuery.matches;
      sampleSlow?.(null);
      models.cancelLoads();
      releaseMeshes(art);
      art.clear();
      models = buildObjects(art,{qrImage,assets,mobile,onLoad:invalidate});
      entries = Object.entries(models.objects);
      selectable = Object.values(models.objects);
      fill.visible = !mobile;
      targetParallax.set(0,0);
    }
    const aspect = width / height;
    const spanY = mobile ? Math.max(6.25,5.00/aspect) : Math.max(5.03,7.12/aspect);
    camera.left = -spanY * aspect / 2;
    camera.right = -camera.left;
    camera.top = spanY / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    dpr = Math.min(window.devicePixelRatio || 1,mobile ? 1.35 : 1.6);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width,height,false);
    needsAnchors = true;
    invalidate();
  }
  function projectPositions(layout) {
    if (!onPositions) return;
    const positions = {};
    let changed = needsAnchors;
    for (const [id,object] of entries) {
      const [w,h] = layout[id].size;
      let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
      for (const side of [-1,1]) {
        for (const end of [-1,1]) {
          projected.set(side*w/2,end*h/2,.08).applyMatrix4(object.matrixWorld).project(camera);
          const x = (.5 + projected.x/2)*width;
          const y = (.5 - projected.y/2)*height;
          xMin = Math.min(xMin,x); xMax = Math.max(xMax,x);
          yMin = Math.min(yMin,y); yMax = Math.max(yMax,y);
        }
      }
      const p = {x:(xMin+xMax)/2,y:(yMin+yMax)/2,w:xMax-xMin,h:yMax-yMin};
      positions[id] = p;
      const prev = previousPositions[id];
      if (!prev || Math.abs(p.x-prev.x)>.45 || Math.abs(p.y-prev.y)>.45 ||
        Math.abs(p.w-prev.w)>.6 || Math.abs(p.h-prev.h)>.6) changed = true;
    }
    if (changed) {
      Object.assign(previousPositions,positions);
      onPositions(positions);
      needsAnchors = false;
    }
  }
  function render(now) {
    frame = 0;
    if (disposed || !visibility()) return;
    const interval = 1000/(mobile ? 30 : 60);
    if (!reducedMotion && now+.45<nextFrame) {
      frame = requestAnimationFrame(render);
      return;
    }
    // Carry fractional frame time across refreshes (e.g. a 165 Hz display
    // targeting 60/30). Measuring only since the last RAF rounds both down.
    if (!nextFrame || now-nextFrame>interval*2) nextFrame = now;
    nextFrame += interval;
    const dt = lastTime ? Math.min(.07,(now-lastTime)/1000) : 1/60;
    lastTime = now;
    elapsed += dt;
    const smoothing = reducedMotion ? 1 : 1-Math.exp(-dt*7);
    parallax.lerp(targetParallax,smoothing);
    progress += (targetProgress-progress)*smoothing;
    const layout = mobile ? configurations.mobile : configurations.desktop;
    const motion = reducedMotion ? 0 : 1;
    art.rotation.set(-parallax.y*.035*motion,parallax.x*.052*motion,0);
    const light = Math.sin(progress*Math.PI);
    models.glass.uniforms.response.value = light;
    models.orbit.scale.set(mobile ? .76 : 1,mobile ? 1.3 : 1,1);
    models.orbit.rotation.z = mobile ? .80 : .22;
    models.shadow.position.y = mobile ? -1.59 : -1.96;
    for (let i=0; i<entries.length; i++) {
      const [id,object] = entries[i];
      const {p,r} = layout[id];
      const core = id==='qr';
      const active = id===focus ? 1 : id===hover ? .64 : 0;
      emphasis[id] += (active-emphasis[id])*smoothing;
      const emphasisAmount = emphasis[id];
      const stagger = clamp((progress - i*.028) / (1-i*.028),0,1);
      const ease = stagger*stagger*(3-2*stagger);
      // Arc inward, then settle outside the code's quiet zone. Depth
      // separates foreground from rear objects even in portrait orientation.
      const settle = 1 - (mobile ? .115 : .164)*ease;
      const lift = core ? 0 : Math.sin(ease*Math.PI)*.095;
      const sway = Math.sin(elapsed*.62+i*1.19)*.017*motion;
      const horizontal = id==='audio' ? 1-.064*ease : settle;
      object.position.set(p[0]*(core?1:horizontal),p[1]*(core?1:settle)+lift+sway,
        p[2]+emphasisAmount*.25+(core?.04:.16)*ease);
      object.rotation.set(r[0]*(1-emphasisAmount*.70),r[1]*(1-emphasisAmount*.84),
        r[2]*(1-emphasisAmount*.69)+(core?0:lift*.16));
      const baseScale = mobile ? (core ? .87 : .78) : 1;
      object.scale.setScalar(baseScale*(1+emphasisAmount*(core?.15:.11)+(core?.025*ease:0)));
    }
    scene.updateMatrixWorld();
    renderer.render(scene,camera);
    frames++;
    projectPositions(layout);
    if (sampleSlow && mobile && !reducedMotion) {
      sampleSlow(document.querySelector('dialog[open]') ? null : performance.now());
    }
    if (!reducedMotion && !disposed) frame = requestAnimationFrame(render);
  }
  function invalidate() {
    if (!disposed && !frame && visibility()) frame = requestAnimationFrame(render);
  }
  function syncVisibility() {
    if (!visibility()) {
      sampleSlow?.(null);
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      nextFrame = 0;
      return;
    }
    invalidate();
  }
  function motionChanged() {
    reducedMotion = reducedQuery.matches;
    sampleSlow?.(null);
    nextFrame = 0;
    if (reducedMotion) targetParallax.set(0,0);
    invalidate();
  }
  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    raycaster.setFromCamera(pointer,camera);
    const intersections = raycaster.intersectObjects(selectable,true);
    if (!intersections.length) return null;
    let object = intersections[0].object;
    while (object && !object.userData.id) object = object.parent;
    return object?.userData.id || null;
  }
  function reportHover(id) {
    if (rayHover===id) return;
    rayHover = id;
    canvas.style.cursor = id ? 'pointer' : '';
    hover = id;
    onHover?.(id);
    invalidate();
  }
  function move(event) {
    if (event.pointerType==='touch' || mobile) return;
    const id = hit(event);
    if (!reducedMotion) targetParallax.copy(pointer);
    reportHover(id);
    invalidate();
  }
  function leave() {
    targetParallax.set(0,0);
    reportHover(null);
    invalidate();
  }
  function start(event) {
    clickTarget = null;
    if (event.isPrimary && event.button===0) pointerStart = {id:event.pointerId,x:event.clientX,y:event.clientY};
  }
  function end(event) {
    const start = pointerStart;
    pointerStart = null;
    if (!start || start.id!==event.pointerId || Math.hypot(event.clientX-start.x,event.clientY-start.y)>10) return;
    clickTarget = hit(event);
  }
  function click(event) {
    const id = clickTarget;
    clickTarget = null;
    // The click must already target the canvas before opening the dialog.
    // Opening it from pointerup retargets the synthetic tap to its backdrop.
    if (id) onActivate?.(id,event);
  }
  const cancel = () => {pointerStart = null; clickTarget = null;};
  function contextLost(event) {
    event.preventDefault();
    dispose();
    onFallback?.(new Error('WebGL context lost'));
  }
  canvas.addEventListener('webglcontextlost',contextLost);
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('pointerdown',start);
  canvas.addEventListener('pointerup',end);
  canvas.addEventListener('click',click);
  canvas.addEventListener('pointercancel',cancel);
  document.addEventListener('visibilitychange',syncVisibility);
  mobileQuery.addEventListener('change',resize);
  reducedQuery.addEventListener('change',motionChanged);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncVisibility();
  });
  observer.observe(host);
  const resizer = new ResizeObserver(resize);
  resizer.observe(host);
  resize();
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    models.cancelLoads();
    observer.disconnect();
    resizer.disconnect();
    document.removeEventListener('visibilitychange',syncVisibility);
    mobileQuery.removeEventListener('change',resize);
    reducedQuery.removeEventListener('change',motionChanged);
    canvas.removeEventListener('webglcontextlost',contextLost);
    canvas.removeEventListener('pointermove',move);
    canvas.removeEventListener('pointerleave',leave);
    canvas.removeEventListener('pointerdown',start);
    canvas.removeEventListener('pointerup',end);
    canvas.removeEventListener('click',click);
    canvas.removeEventListener('pointercancel',cancel);
    releaseMeshes(art);
    renderer.dispose();
    canvas.remove();
  }
  return {
    setFocus(id) {focus = id; invalidate();},
    setHover(id) {hover = id; invalidate();},
    setProgress(value) {targetProgress = clamp(value,0,1); invalidate();},
    getStats() {
      return {frames, dpr, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
        progress, visible: visibility(), reducedMotion, mobile, parallaxX:parallax.x, parallaxY:parallax.y,
        focus, hover, targetFps: mobile ? 30 : 60};
    },
    dispose
  };
}
