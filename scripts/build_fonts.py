#!/usr/bin/env python3
"""Subset and download the web fonts used by the site.

Reads every character that appears in index.html / css / js and asks Google Fonts
for a tiny woff2 subset containing exactly those glyphs. The generated fonts are
stored in assets/fonts and committed with the site, so the page never depends on
Google Fonts at runtime.
"""
from __future__ import annotations

import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "fonts"
OUT.mkdir(parents=True, exist_ok=True)
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
)

TARGETS = [
    # (family query, output key, regex for the css rule block)
    ("Noto Serif SC:wght@400;500;600;700;900", "noto-serif-sc", "Noto Serif SC"),
    ("Ma Shan Zheng", "ma-shan-zheng", "Ma Shan Zheng"),
    ("Cormorant Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700", "cormorant-garamond", "Cormorant Garamond"),
]


def collect_text() -> tuple[str, str]:
    chars: set[str] = set()
    for rel in ("index.html", "css/style.css", *[p.relative_to(ROOT).as_posix() for p in sorted((ROOT / "js").glob("*.js"))]):
        p = ROOT / rel
        if p.exists():
            chars.update(p.read_text(encoding="utf-8"))
    # common characters users might type that we want in the pretty serif
    chars.update("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")
    chars.update("，。、；：？！“”‘’（）《》〈〉【】—…·～￥…％℃°′″")
    chars.update("的一是不了在人有我他这中大来上国个到说们为子和你地出道也时年得就那要下以生会自着去之过家学对可她里后小么心多天而能好都然没日于起还发成事只作当想看文无开手十用主行方又如前所本见经头面公同三已老从动两长知民样些活气明力间吗很给最跟呢吧啊哦呀嘛啦")
    chars.discard("\n")
    chars.discard("\r")
    chars.discard("\t")
    # remove characters that would break the URL / subsetter (control chars, surrogates)
    clean = "".join(sorted(c for c in chars if ord(c) >= 32 and not (0xD800 <= ord(c) <= 0xDFFF)))
    cjk = "".join(c for c in clean if ord(c) > 0x2000)
    latin = "".join(c for c in clean if 32 <= ord(c) < 0x2000)
    extra_latin = "".join(chr(c) for c in range(32, 127)) + "·—–’‘“”…"
    latin = "".join(sorted(set(latin + extra_latin)))
    return cjk, latin


def fetch_css(query: str, text: str) -> str:
    url = (
        "https://fonts.googleapis.com/css2?family="
        + urllib.parse.quote(query, safe=":;,@")
        + "&display=swap&text="
        + urllib.parse.quote(text, safe="")
    )
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as resp:
        return resp.read().decode("utf-8")


def download(url: str, dest: Path) -> None:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as resp:
        dest.write_bytes(resp.read())


def main() -> None:
    cjk, latin = collect_text()
    print(f"cjk chars: {len(cjk)}, latin chars: {len(latin)}")
    manifest_lines: list[str] = []

    for query, key, family in TARGETS:
        text = cjk if family != "Cormorant Garamond" else latin
        css = fetch_css(query, text)
        blocks = re.findall(r"@font-face\s*\{[^}]*\}", css)
        print(f"{family}: {len(blocks)} @font-face blocks")
        # group by (style, weight) and download unique files
        seen: dict[str, str] = {}
        for i, block in enumerate(blocks):
            style = re.search(r"font-style:\s*([^;]+);", block)
            weight = re.search(r"font-weight:\s*([^;]+);", block)
            url_m = re.search(r"url\((https://[^)]+)\)", block)
            if not url_m:
                continue
            style_v = style.group(1).strip() if style else "normal"
            weight_v = weight.group(1).strip() if weight else "400"
            url = url_m.group(1)
            filename = f"{key}-{style_v}-{weight_v.replace(' ', '-')}.woff2"
            if url not in seen:
                download(url, OUT / filename)
                seen[url] = filename
                print("  ", filename, (OUT / filename).stat().st_size // 1024, "KB")
            manifest_lines.append(
                f'@font-face{{font-family:"{family}";font-style:{style_v};font-weight:{weight_v};'
                f'font-display:swap;src:url("../assets/fonts/{seen[url]}") format("woff2");}}'
            )

    # Write a helper css that documents how the files map (not linked from the site)
    (OUT / "_fontfaces.css").write_text("\n".join(manifest_lines) + "\n", encoding="utf-8")
    print("done")


if __name__ == "__main__":
    main()
