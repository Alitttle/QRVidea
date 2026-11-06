#!/usr/bin/env python3
"""
Build Spanish custom-page preset pack from the English pack.

Translates name / previewTitle / previewText / HTML visible text+attrs EN→ES
via Google (deep_translator). Preserves existing Spanish tabs.

Usage (from cuplayer-admin):
  env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy \\
    python3.11 scripts/build-es-preset-pack-from-en.py
"""
from __future__ import annotations

import json
import re
import time
from pathlib import Path

from deep_translator import GoogleTranslator

ROOT = Path(__file__).resolve().parents[1]
EN_PATH = ROOT / "src/intl/locales/custom_page_presets/packs/en_US.json"
ES_PATH = ROOT / "src/intl/locales/custom_page_presets/packs/es_ES.json"
CACHE_PATH = ROOT / "scripts/.es-preset-html-cache.json"

VISIBLE_ATTRS = {
    "alt",
    "title",
    "placeholder",
    "aria-label",
    "data-name",
    "data-category-name",
}

ES_TABS = {
    "title": "Título",
    "content": "Cuerpo",
    "image": "Imágenes",
    "route": "Navegación",
    "bottomNav": "Navegación inferior",
    "line": "Separadores",
    "video": "Vídeo",
    "column": "Columna",
    "category": "Categorías",
    "formCollection": "Formularios",
    "qrcode": "Código QR",
}

# Keep as-is (brands / units / short tokens)
SKIP_EXACT = {
    "NEW",
    "PDF",
    "QR",
    "VIP",
    "4K",
    "END",
    "Ch.",
    "No.",
    "24h",
    "OK",
    "AI",
    "H",
    "H1",
    "H2",
    "H3",
    "i",
    "you",
}

translator = GoogleTranslator(source="en", target="es")


def should_translate(s: str) -> bool:
    if not s or not s.strip():
        return False
    t = s.strip()
    if t in SKIP_EXACT:
        return False
    if len(t) <= 1:
        return False
    if not re.search(r"[A-Za-z]", t):
        return False
    if re.fullmatch(r"[\d\s%{}[\].,:/\\|_+*=#@!-]+", t):
        return False
    if t.startswith("http") or t.startswith("data:"):
        return False
    # already Spanish-ish and no English function words — still translate; Google handles
    return True


def collect_from_html(html: str, acc: set[str]) -> None:
    for m in re.finditer(r"<!--([\s\S]*?)-->", html):
        body = m.group(1)
        core = body.strip()
        if should_translate(core):
            acc.add(core)
    for m in re.finditer(r">([^<]+)<", html):
        core = m.group(1).strip()
        if should_translate(core):
            acc.add(core)
    for m in re.finditer(r'\s([a-zA-Z][\w-]*)="([^"]*)"', html):
        attr, value = m.group(1), m.group(2)
        if attr in VISIBLE_ATTRS and should_translate(value):
            acc.add(value)


def translate_html(html: str, mapping: dict[str, str]) -> str:
    def tr(core: str) -> str:
        return mapping.get(core, core)

    def repl_comment(m: re.Match[str]) -> str:
        body = m.group(1)
        core = body.strip()
        if not should_translate(core):
            return f"<!--{body}-->"
        leading = body[: len(body) - len(body.lstrip())]
        trailing = body[len(body.rstrip()) :]
        return f"<!--{leading}{tr(core)}{trailing}-->"

    out = re.sub(r"<!--([\s\S]*?)-->", repl_comment, html)

    def repl_text(m: re.Match[str]) -> str:
        body = m.group(1)
        core = body.strip()
        if not should_translate(core):
            return f">{body}<"
        leading = body[: len(body) - len(body.lstrip())]
        trailing = body[len(body.rstrip()) :]
        return f">{leading}{tr(core)}{trailing}<"

    out = re.sub(r">([^<]+)<", repl_text, out)

    def repl_attr(m: re.Match[str]) -> str:
        full, attr, value = m.group(0), m.group(1), m.group(2)
        if attr not in VISIBLE_ATTRS or not should_translate(value):
            return full
        translated = tr(value).replace('"', "&quot;")
        return f' {attr}="{translated}"'

    out = re.sub(r'\s([a-zA-Z][\w-]*)="([^"]*)"', repl_attr, out)
    return out


def batch_translate(strings: list[str], cache: dict[str, str], batch_size: int = 40) -> dict[str, str]:
    mapping = dict(cache)
    pending = [s for s in strings if s not in mapping]
    print(f"to translate: {len(pending)} (cached {len(strings) - len(pending)})")
    for i in range(0, len(pending), batch_size):
        chunk = pending[i : i + batch_size]
        try:
            results = translator.translate_batch(chunk)
            if not isinstance(results, list) or len(results) != len(chunk):
                raise RuntimeError("bad batch result")
            for src, dst in zip(chunk, results):
                if isinstance(dst, str) and dst.strip():
                    mapping[src] = dst
                else:
                    mapping[src] = src
        except Exception as e:
            print(f"batch fail @ {i}: {e}; fallback one-by-one")
            for src in chunk:
                if src in mapping:
                    continue
                try:
                    mapping[src] = translator.translate(src)
                    time.sleep(0.05)
                except Exception as e2:
                    print(f"  fail: {src[:40]!r} {e2}")
                    mapping[src] = src
        print(f"  progress {min(i + batch_size, len(pending))}/{len(pending)}")
        CACHE_PATH.write_text(
            json.dumps(mapping, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        time.sleep(0.2)
    return mapping


def main() -> None:
    en = json.loads(EN_PATH.read_text(encoding="utf-8"))
    cache = (
        json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        if CACHE_PATH.exists()
        else {}
    )

    uniq: set[str] = set()
    items = en["custom_page_presets"]["items"]
    for it in items.values():
        for field in ("name", "previewTitle", "previewText"):
            v = it.get(field)
            if isinstance(v, str) and should_translate(v):
                uniq.add(v)
        html = it.get("html") or ""
        if isinstance(html, str):
            collect_from_html(html, uniq)

    strings = sorted(uniq, key=lambda s: (len(s), s))
    mapping = batch_translate(strings, cache)

    out_items = {}
    for id_, it in items.items():
        html = it.get("html") or ""
        out_items[id_] = {
            "name": mapping.get(it.get("name") or "", it.get("name")),
            "previewTitle": mapping.get(
                it.get("previewTitle") or "", it.get("previewTitle")
            ),
            "previewText": mapping.get(
                it.get("previewText") or "", it.get("previewText")
            ),
            "html": translate_html(html, mapping) if isinstance(html, str) else html,
            "exprSlots": it.get("exprSlots") or [],
        }

    out = {
        "custom_page_presets": {
            "tabs": dict(ES_TABS),
            "bracket_prefix": dict(ES_TABS),
            "items": out_items,
        }
    }
    ES_PATH.write_text(
        json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    CACHE_PATH.write_text(
        json.dumps(mapping, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    sample = out_items.get("content_01") or out_items.get("video_01") or next(
        iter(out_items.values())
    )
    print("written", ES_PATH)
    print("sample name", sample.get("name"))
    print("sample html snippet", (sample.get("html") or "")[:180])


if __name__ == "__main__":
    main()
