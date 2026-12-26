#!/usr/bin/env python3
"""Static HTML, JSON-LD, XML, security.txt, and header policy verifier for Swastik Equator."""

import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    errors = []
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for req in (
        "<title>",
        'name="description"',
        'name="viewport"',
        'rel="canonical"',
        'property="og:title"',
        'hreflang="en"',
        'role="tab"',
    ):
        if req not in html:
            errors.append(f"index.html missing {req}")
    for m in re.finditer(r'<a\b[^>]*target=["\']_blank["\'][^>]*>', html, re.I):
        if "noopener" not in m.group(0):
            errors.append(f"external link missing noopener: {m.group(0)[:80]}")
    blocks = re.findall(
        r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        html,
        re.S | re.I,
    )
    if not blocks:
        errors.append("index.html missing JSON-LD")
    for b in blocks:
        try:
            json.loads(b)
        except json.JSONDecodeError as exc:
            errors.append(f"invalid JSON-LD: {exc}")

    for req_file in ("robots.txt", "sitemap.xml", "feed.xml", "llms.txt", "SECURITY.md", ".well-known/security.txt"):
        if not (ROOT / req_file).is_file():
            errors.append(f"missing {req_file}")

    gfile = ROOT / "google086bd2fbe3444030.html"
    if gfile.is_file() and gfile.read_text(encoding="utf-8").strip() != "google-site-verification: google086bd2fbe3444030.html":
        errors.append("google086bd2fbe3444030.html content invalid")

    for xf in ("sitemap.xml", "feed.xml"):
        try:
            ET.parse(ROOT / xf)
        except ET.ParseError as exc:
            errors.append(f"{xf} invalid XML: {exc}")

    vj = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    hdr_keys = {h["key"].lower() for block in vj.get("headers", []) for h in block.get("headers", [])}
    for hk in ("content-security-policy", "strict-transport-security", "x-content-type-options", "x-frame-options", "cross-origin-opener-policy", "cross-origin-resource-policy"):
        if hk not in hdr_keys:
            errors.append(f"vercel.json missing header: {hk}")

    if errors:
        print("FAILED:\n" + "\n".join(errors))
        return 1
    print("Swastik Equator verification PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
