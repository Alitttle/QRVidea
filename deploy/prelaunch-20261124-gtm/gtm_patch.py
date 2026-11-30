#!/usr/bin/env python3
"""Insert the Google Tag Manager container into an a-site deployment in place.

Runs *inside* the a-site container (the image has python3), against whatever version
of the site is currently on disk. Nothing is copied from the repository, so unreleased
front-end work stays out of production.

    python3 gtm_patch.py /site/app          # patch
    python3 gtm_patch.py /site/app --dry-run

All checks run before anything is written: if one replacement does not match exactly,
the container is left untouched. Prints a JSON report on stdout.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

GTM_ID = "GTM-NTL9H4KJ"
GTM_ORIGIN = "https://www.googletagmanager.com"

SNIPPET = """<!-- Google Tag Manager -->
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NTL9H4KJ"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
</script>
<!-- End Google Tag Manager -->
"""

PAGES = (
    "welcome.html",
    "index.html",
    "auth.html",
    "recover.html",
    "solutions.html",
    "viewer.html",
    "privacy.html",
    "terms.html",
    "faq/index.html",
)

IMG_ORIGINS = (
    "https://www.googletagmanager.com https://www.google-analytics.com "
    "https://*.google-analytics.com https://www.googleadservices.com "
    "https://googleads.g.doubleclick.net https://www.google.com"
)
CONNECT_ORIGINS = (
    "https://www.googletagmanager.com https://*.googletagmanager.com "
    "https://www.google-analytics.com https://*.google-analytics.com "
    "https://*.analytics.google.com https://stats.g.doubleclick.net "
    "https://www.googleadservices.com https://googleads.g.doubleclick.net "
    "https://www.google.com"
)
SCRIPT_ORIGINS = (
    "https://www.googletagmanager.com https://www.google-analytics.com "
    "https://www.googleadservices.com https://googleads.g.doubleclick.net"
)

# (old, new, required). The strings are literal source text of server.py's default CSP.
POLICY_EDITS = (
    ("img-src 'self' data:;", "img-src 'self' data: " + IMG_ORIGINS + ";", True),
    (
        "script-src 'self';",
        "script-src 'self' 'unsafe-inline' " + SCRIPT_ORIGINS + ";",
        True,
    ),
    (
        "connect-src 'self' {BACKEND_API_URL};",
        "connect-src 'self' {BACKEND_API_URL} " + CONNECT_ORIGINS + ";",
        True,
    ),
    (
        "frame-src {BACKEND_ADMIN_URL}/;",
        "frame-src {BACKEND_ADMIN_URL}/ " + GTM_ORIGIN + ";",
        False,
    ),
)


def patch_page(text: str) -> str:
    if GTM_ID in text:
        raise ValueError("already patched")
    if text.count("<head>") != 1:
        raise ValueError(f"expected exactly one <head>, found {text.count('<head>')}")
    return text.replace("<head>", "<head>\n" + SNIPPET, 1)


def patch_server(text: str) -> str:
    if "googletagmanager.com" in text:
        raise ValueError("already patched")
    updated = text
    applied = []
    for old, new, required in POLICY_EDITS:
        count = updated.count(old)
        if count == 0:
            if required:
                raise ValueError(f"policy fragment not found: {old}")
            continue
        if count > 1:
            raise ValueError(f"policy fragment is ambiguous ({count}x): {old}")
        updated = updated.replace(old, new, 1)
        applied.append(old)
    if "unsafe-eval" in updated:
        raise ValueError("refusing: unsafe-eval would be allowed")
    return updated


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry_run = "--dry-run" in sys.argv
    if len(args) != 1:
        print(json.dumps({"ok": False, "error": "usage: gtm_patch.py <site dir> [--dry-run]"}))
        return 2
    root = Path(args[0])
    report = {"ok": False, "root": str(root), "dry_run": dry_run, "pages": [], "skipped": [], "server": "", "error": ""}

    pending: dict[Path, str] = {}
    try:
        for name in PAGES:
            path = root / name
            if not path.is_file():
                report["skipped"].append(f"{name} (missing)")
                continue
            try:
                pending[path] = patch_page(path.read_text(encoding="utf-8"))
                report["pages"].append(name)
            except ValueError as error:
                if str(error) == "already patched":
                    report["skipped"].append(f"{name} (already patched)")
                else:
                    raise ValueError(f"{name}: {error}") from error

        server_path = root / "server.py"
        if not server_path.is_file():
            raise ValueError("server.py not found")
        try:
            pending[server_path] = patch_server(server_path.read_text(encoding="utf-8"))
            report["server"] = "patched"
        except ValueError as error:
            if str(error) == "already patched":
                report["server"] = "already patched"
            else:
                raise

        if not dry_run:
            for path, text in pending.items():
                temp = path.with_name(path.name + ".gtm-tmp")
                stat = path.stat()
                temp.write_text(text, encoding="utf-8", newline="")
                os.chmod(temp, stat.st_mode & 0o777)
                try:
                    os.chown(temp, stat.st_uid, stat.st_gid)
                except (AttributeError, PermissionError, OSError):
                    pass  # not root / not POSIX: the existing mode still applies
                os.replace(temp, path)
        report["ok"] = True
    except ValueError as error:
        report["error"] = str(error)

    print(json.dumps(report, ensure_ascii=False))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
