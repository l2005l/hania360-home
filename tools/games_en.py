#!/usr/bin/env python3
"""English versions of three Hania360 browser games, for players abroad and for web game portals.

Reads the Hebrew games in public/_a/games.hania360.com/<game>/index.html and writes
public/_a/games.hania360.com/en/<game>/index.html. Every Hebrew string is swapped for its English
text; the script stops if a string is missing, so a change to a Hebrew game shows up here.
Run it again after changing one of these games:  python3 tools/games_en.py
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "public/_a/games.hania360.com"

COMMON = [
    ('lang="he" dir="rtl"', 'lang="en" dir="ltr"'),
    ("toLocaleString('he')", "toLocaleString('en')"),
    ("g.direction='rtl'", "g.direction='ltr'"),
    ('aria-label="כל המשחקים"', 'aria-label="All games"'),
    ('aria-label="צליל"', 'aria-label="Sound"'),
]

GAMES = {
    "crystals": [
        ('<title>אוצר הקריסטלים</title><meta name="description" content="משחק התאמת שלושה עם קריסטלים, פיצוצים ורצפים">',
         '<title>Crystal Treasure</title><meta name="description" content="A match-3 puzzle game with crystals, bombs and combos. Free to play in your browser.">'),
        ('aria-label="לוח הקריסטלים"', 'aria-label="Crystal board"'),
        ('<h1 id="t">אוצר<br>הקריסטלים</h1>', '<h1 id="t">Crystal<br>Treasure</h1>'),
        ('<p id="p">החליקו להחלפת שכנים וחברו 3 זהים.<br>4 יוצרים פצצה 💥<br>5 יוצרים כוכב שמנקה צבע שלם 🌟<br>25 מהלכים, יעד 3,000.</p>',
         '<p id="p">Swipe to swap neighbours and match 3.<br>Match 4 to make a bomb 💥<br>Match 5 to make a star that clears a whole colour 🌟<br>25 moves, target 3,000.</p>'),
        ('▶ שחקו', '▶ Play'),
        ("+' נק׳'", "+' pts'"),
        ("'נשארו '+moves+' מהלכים'", "moves+' moves left'"),
        ("'רצף ×'", "'Combo ×'"),
        ("'ערבוב!'", "'Shuffle!'"),
        ("' נקודות<br>'", "' points<br>'"),
        ("'🏆 שיא חדש!'", "'🏆 New best!'"),
        ("'השיא: '", "'Best: '"),
        ("'↺ שוב'", "'↺ Again'"),
    ],
    "tower": [
        ('<title>מגדל עד השמיים</title><meta name="description" content="משחק תזמון: בונים מגדל קומה על קומה מהשדה ועד הכוכבים">',
         '<title>Sky Tower</title><meta name="description" content="A one-tap timing game: stack floor on floor, from the meadow up to the stars. Free to play in your browser.">'),
        ('aria-label="המגדל"', 'aria-label="The tower"'),
        ('id="score">0 קומות<', 'id="score">0 floors<'),
        ('<h1 id="t">מגדל עד<br>השמיים</h1>', '<h1 id="t">Sky<br>Tower</h1>'),
        ('<p id="p">הקישו כדי להניח את הקומה.<br>מה שבולט נחתך!<br>הנחה מושלמת ברצף מרחיבה את המגדל.<br>במחשב: מקש הרווח.</p>',
         '<p id="p">Tap to drop the floor.<br>Whatever hangs over gets cut off!<br>Perfect drops in a row make the tower wider.<br>On a computer: press Space.</p>'),
        ('▶ בונים', '▶ Build'),
        ("textContent='0 קומות'", "textContent='0 floors'"),
        ("n+' קומות'+(combo>1?' · מושלם ×'+combo:'')", "n+(n===1?' floor':' floors')+(combo>1?' · perfect ×'+combo:'')"),
        ("textContent=n+' קומות'", "textContent=n+(n===1?' floor':' floors')"),
        ("'🏆 שיא חדש!'", "'🏆 New best!'"),
        ("'השיא שלך: '", "'Your best: '"),
        ("'↺ שוב'", "'↺ Again'"),
    ],
    "karney-or": [
        ('<title>קרני אור</title>', '<title>Light Beams: Mirror Puzzle</title><meta name="description" content="Rotate mirrors and prisms to guide the light, collect crystals and light the lighthouse. 18 levels in three worlds. Free to play in your browser.">'),
        ('content="קרני אור: a Hebrew light-beam mirror puzzle game.', 'content="Light Beams: a light-beam mirror puzzle game in English.'),
        ('<h1>קרני<br>אור</h1>', '<h1>Light<br>Beams</h1>'),
        ('<p>סובבו מראות, אספו קריסטלים<br>והדליקו את המגדלור!</p>', '<p>Turn the mirrors, collect the crystals<br>and light the lighthouse!</p>'),
        ('▶ שחקו', '▶ Play'),
        ('font-weight:800">כל המשחקים</a>', 'font-weight:800">All games</a>'),
        ('aria-label="בית"', 'aria-label="Home"'),
        ('aria-label="שלבים"', 'aria-label="Levels"'),
        ('aria-label="לוח המשחק"', 'aria-label="Game board"'),
        ('↺ מחדש', '↺ Restart'),
        ('💡 רמז', '💡 Hint'),
        ('id="next">הבא ◀</button>', 'id="next">Next ▶</button>'),
        ("['🌙 ליל כוכבים','🌊 זריחה בים','🌿 בוקר בשדה']", "['🌙 Starry Night','🌊 Sea Sunrise','🌿 Meadow Morning']"),
        ("'הקישו על המראה כדי לסובב אותה. האור צריך להגיע למגדלור.'", "'Tap a mirror to turn it. The light has to reach the lighthouse.'"),
        ("'אספו את כל הקריסטלים בדרך!'", "'Collect every crystal on the way!'"),
        ("'חדש: מנסרה! היא מפצלת את הקרן לשתיים.'", "'New: a prism! It splits the beam in two.'"),
        ("`שלב ${i+1}`", "`Level ${i+1}`"),
        ("`מהלכים ${moves} · יעד ${L.par}`", "`Moves ${moves} · target ${L.par}`"),
        ("['יפה!','מצוין!','מושלם!']", "['Nice!','Great!','Perfect!']"),
        ("'סיימתם את כל השלבים! 🏆'", "'You finished every level! 🏆'"),
        ("`${moves} מהלכים`", "`${moves} moves`"),
        ("'לכל השלבים':'הבא ◀'", "'All levels':'Next ▶'"),
        ("'סובבו את המראה המהבהבת'", "'Turn the flashing mirror'"),
    ],
}

HEB = re.compile(r"[֐-׿]")


def build(name, pairs):
    src = (ROOT / name / "index.html").read_text(encoding="utf-8")
    out = src
    for he, en in pairs + COMMON:
        if he not in out:
            if any(he == c[0] for c in COMMON):
                continue  # not every game has every shared string
            sys.exit(f"{name}: Hebrew text not found, update tools/games_en.py: {he[:60]}")
        out = out.replace(he, en)
    # One folder deeper: shared files and pictures are two levels up.
    out = out.replace('"../kit.css"', '"../../kit.css"').replace('"../kit.js"', '"../../kit.js"').replace('"../ui.js"', '"../../ui.js"')
    out = out.replace("url(../img/", "url(../../img/").replace("'../img/", "'../../img/")
    left = [l for l in out.splitlines() if HEB.search(l)]
    if left:
        sys.exit(f"{name}: Hebrew left in the English version:\n" + "\n".join(l[:160] for l in left))
    dest = ROOT / "en" / name / "index.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(out, encoding="utf-8")
    print("wrote", dest.relative_to(ROOT.parent.parent.parent))


for n, p in GAMES.items():
    build(n, p)
