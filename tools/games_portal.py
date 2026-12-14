#!/usr/bin/env python3
"""Zip the English games for web game portals (CrazyGames Basic Launch and the like).

Each zip holds one self-contained game: index.html at the top, with kit.css, kit.js and the
pictures beside it, relative paths only, and no link back to the Hania360 games page (portals do
not allow links out of the game). No portal SDK and no ads: CrazyGames Basic Launch takes the
game as it is, and its SDK only comes in at Full Launch.

Run python3 tools/games_en.py first, then:  python3 tools/games_portal.py OUT_DIR
"""
import pathlib, re, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent / "public/_a/games.hania360.com"
GAMES = ["karney-or", "crystals", "tower"]
LINKS_OUT = [
    '<a class="btn icon" href="../" aria-label="All games">☰</a>',
    '<a href="../" aria-label="All games" style="color:#fff;align-self:center;font-weight:800">All games</a>',
]


def build(name, out_dir):
    html = (ROOT / "en" / name / "index.html").read_text(encoding="utf-8")
    for a in LINKS_OUT:
        html = html.replace(a, "")
    html = html.replace('"../../kit.css"', '"kit.css"').replace('"../../kit.js"', '"kit.js"').replace('"../../ui.js"', '"ui.js"')
    html = html.replace("url(../../img/", "url(img/").replace("'../../img/", "'img/")
    if "../" in html:
        sys.exit(f"{name}: a path still points outside the game folder")
    files = {"index.html": html.encode("utf-8")}
    for f in ("kit.css", "kit.js", "ui.js"):
        if f'"{f}"' in html:
            files[f] = (ROOT / f).read_bytes()
    for img in sorted(set(re.findall(r"img/([\w.-]+\.(?:jpg|png|webp))", html))):
        files["img/" + img] = (ROOT / "img" / img).read_bytes()
    dest = out_dir / f"hania360-{name}-en.zip"
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
        for path, data in files.items():
            z.writestr(path, data)
    print(f"{dest}  {sum(len(d) for d in files.values()) // 1024} KB  {len(files)} files")


out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "dist-games")
out.mkdir(parents=True, exist_ok=True)
for g in GAMES:
    build(g, out)
