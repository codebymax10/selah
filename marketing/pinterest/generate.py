#!/usr/bin/env python3
"""Pinterest pin generator for Selah's Ask / Explain content.

Edit pins.json, then run:  python3 marketing/pinterest/generate.py [id ...]
Writes out/<id>.png (1080x1620, 2:3) and out/pins.csv (title, description, alt text).
*word* in "answer" renders in terracotta. Needs Google Chrome installed.
"""
import csv, html, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BG = os.path.normpath(os.path.join(HERE, "..", "..", "assets", "images", "home-parchment-bg.png"))
FONT = "https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,200..800;1,6..72,200..800&display=swap"

W, H = 540, 810          # CSS px; rendered at 2x → 1080x1620
CARD = dict(x=60, y=92, w=420, h=598)

FOIL = ("background: linear-gradient(118deg, #6E4A1A 0%, #A9813C 24%, #D2AA5E 42%, #8F6526 60%, #C29A50 80%, #7A5320 100%); "
        "-webkit-background-clip: text; background-clip: text; color: transparent")
PRESS = ""
INK, ACC = "#24170E", "#8A4A1E"
RULE = '<span style="display: block; width: 30px; height: 1px; background: linear-gradient(90deg, #A27A3A, #E2C383, #A27A3A)"></span>'


def rich(text):
    t = html.escape(text, quote=False)
    return re.sub(r"\*(.+?)\*", rf'<span style="color: {ACC}">\1</span>', t)


def page(pin):
    c = CARD
    label = html.escape(pin["label"])
    prompt = html.escape(pin["prompt"], quote=False)
    ref = html.escape(pin["ref"])
    return f'''<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="{FONT}">
<style>html,body{{margin:0;background:#F5EFE5}}</style></head><body>
<div style="position: relative; width: {W}px; height: {H}px; overflow: hidden; background: #F5EFE5 url('file://{BG}') center 70% / cover no-repeat; font-family: 'Newsreader', Georgia, serif">
<div style="position: absolute; inset: 0; background: rgba(252, 247, 240, 0.30)"></div>

<div style="position: absolute; left: {c['x']}px; top: {c['y']}px; width: {c['w']}px; height: {c['h']}px; border-radius: 22px; background: rgba(255, 253, 249, 0.94); border: 1px solid rgba(196, 131, 74, 0.14); box-sizing: border-box; box-shadow: 0 2px 6px rgba(120, 80, 40, 0.06), 0 24px 60px rgba(120, 80, 40, 0.14)">
<div id="fit" style="position: absolute; inset: 0; box-sizing: border-box; padding: 56px 50px 50px; display: flex; flex-direction: column; justify-content: space-between; gap: 34px; overflow: hidden">
<div style="flex-grow: 1; display: flex; flex-direction: column; justify-content: center; gap: 30px">
<div style="display: flex; flex-direction: column; gap: 10px">
{f'<span style="font-size: 11px; font-weight: 600; letter-spacing: 0.3em; color: #A8662A">{label}</span>' if label else ""}
<p style="margin: 0; font-size: 22px; line-height: 1.35; color: #6A5644; {PRESS}">{prompt}</p>
</div>
<p id="answer" style="margin: 0; font-weight: 400; font-size: 40px; line-height: 1.2; letter-spacing: -0.014em; color: {INK}; {PRESS}">{rich(pin["answer"])}</p>
</div>
{f'<span style="font-size: 11px; font-weight: 600; letter-spacing: 0.3em; color: #A8662A">{ref}</span>' if ref else ""}
</div>
</div>

<div style="position: absolute; left: 0; bottom: 50px; width: {W}px; display: flex; flex-direction: column; align-items: center; gap: 8px">
<span style="font-size: 13px; font-weight: 500; letter-spacing: 0.46em; padding-left: 0.46em; color: #8F7E6E">SELAH</span>
</div>

</div>
<script>
// Shrink the answer until the card's content fits (long answers), never below 24px.
document.fonts.ready.then(() => {{
  const box = document.getElementById('fit'), a = document.getElementById('answer');
  let s = 40;
  while (box.scrollHeight > box.clientHeight + 1 && s > 24) {{ s -= 1; a.style.fontSize = s + 'px'; }}
}});
</script>
</body></html>'''


def main():
    pins = json.load(open(os.path.join(HERE, "pins.json")))
    only = set(sys.argv[1:])
    os.makedirs(OUT, exist_ok=True)
    rows = []
    for pin in pins:
        alt = f'{pin["prompt"]} — {re.sub(r"[*]", "", pin["answer"])}'
        rows.append([f"{pin['id']}.png", pin["title"], pin["description"], alt])
        if only and pin["id"] not in only:
            continue
        src = os.path.join(OUT, f"{pin['id']}.html")
        png = os.path.join(OUT, f"{pin['id']}.png")
        open(src, "w").write(page(pin))
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                        f"--window-size={W},{H}", "--force-device-scale-factor=2",
                        "--virtual-time-budget=8000", f"--screenshot={png}", f"file://{src}"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.remove(src)
        print("✓", pin["id"])
    with open(os.path.join(OUT, "pins.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["image", "title", "description", "alt_text"])
        w.writerows(rows)


if __name__ == "__main__":
    main()
