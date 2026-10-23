#!/usr/bin/env python3
"""Inline css/fonts.css and css/site.css into the marketing pages.

The /blog page is intentionally left alone. Re-run this after editing
either CSS file so the inlined copy stays identical to the files.
"""

from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
PAGES = [
    "index.html",
    "services.html",
    "process.html",
    "about.html",
    "contact.html",
    "privacy.html",
    "404.html",
]

css = (ROOT / "css" / "fonts.css").read_text() + "\n" + (ROOT / "css" / "site.css").read_text()
if "</style" in css.lower():
    sys.exit("CSS contains a style closing tag and cannot be inlined safely.")

style = '<style id="critical-css">\n' + css.rstrip() + "\n</style>"
pattern = re.compile(r'<style id="critical-css">.*?</style>', re.DOTALL)

for name in PAGES:
    path = ROOT / name
    text = path.read_text()
    updated, count = pattern.subn(style, text, count=1)
    if count != 1:
        sys.exit(f"{name} is missing <style id=\"critical-css\">")
    path.write_text(updated)
    print(f"{name}: inlined {len(css)} bytes")
