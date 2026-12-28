#!/usr/bin/env python3
"""Checks to run before every push: python3 tests/check.py
Static checks only, no browser needed. Exits 1 if anything fails.
After changing a file in assets/, run it once with --stamp to update the version on its links."""
import hashlib, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = ["index.html", "elsewhere/index.html", "projects/index.html", "404.html", "music/index.html"]
fails = []

def check(ok, what):
    print(("PASS  " if ok else "FAIL  ") + what)
    if not ok:
        fails.append(what)

def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf8") as f:
        return f.read()

# 1. Every internal link and in-page jump points at something that exists.
broken = []
for page in PAGES:
    html = read(page)
    ids = set(re.findall(r'\sid="([^"]+)"', html))
    base = os.path.dirname(os.path.join(ROOT, page))
    for url in re.findall(r'(?:href|src)="([^"]+)"', html):
        if url.startswith(("http://", "https://")):
            continue
        path, _, frag = url.partition("#")
        path = path.partition("?")[0]
        if not path:
            if frag and frag not in ids:
                broken.append(f"{page}: {url}")
            continue
        target = os.path.join(ROOT, path.lstrip("/")) if path.startswith("/") else os.path.normpath(os.path.join(base, path))
        if os.path.isdir(target):
            target = os.path.join(target, "index.html")
        if not os.path.exists(target) or (frag and f'id="{frag}"' not in open(target, encoding="utf8").read()):
            broken.append(f"{page}: {url}")
check(not broken, f"internal links resolve {broken or ''}")

# 2. No personal contact details anywhere that is served.
personal = re.compile(r"mailto:|[\w.+-]+@[\w-]+\.[a-z]{2,}|\(\d{3}\)\s?\d{3}-\d{4}|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b", re.I)
leaks = []
for folder, _, files in os.walk(ROOT):
    if ".git" in folder or folder.endswith("tests"):
        continue
    for name in files:
        if name.endswith((".html", ".css", ".js", ".txt", ".xml", ".svg", ".md")):
            rel = os.path.relpath(os.path.join(folder, name), ROOT)
            if personal.search(read(rel)):
                leaks.append(rel)
check(not leaks, f"no email address or phone number in site files {leaks or ''}")
try:
    pdf = subprocess.run(["pdftotext", os.path.join(ROOT, "Grant-Phillips-Resume.pdf"), "-"], capture_output=True, text=True).stdout
    check(not personal.search(pdf), "no email address or phone number in the resume PDF")
except FileNotFoundError:
    print("SKIP  resume PDF text check (pdftotext not installed)")

# 3. Outside links and the resume open in a new tab.
home = read("index.html")
plain = [t for p in PAGES for t in re.findall(r'<a\b[^>]*\bhref="https?://[^"]*"[^>]*>', read(p)) if 'target="_blank"' not in t or "noopener" not in t]
check(not plain, f"outside links open in a new tab {plain[:2] or ''}")
check(all('target="_blank"' in t for t in re.findall(r'<a\b[^>]*Resume\.pdf"[^>]*>', home)), "resume links open in a new tab")

# 4. The home page stays about professional work.
# The About bio is the one place music may be mentioned, in a plain sentence with no links.
bio = re.search(r'<div class="me-bio">.*?</div>', home, re.S).group(0)
check("<a" not in bio, "About bio has no links")
body = re.sub(r"<[^>]+>", " ", home[home.index("<body"):].replace(bio, ""))
off_topic = [w for w in ("drum", "band", "spotify", "song") if re.search(rf"\b{w}", body, re.I)]
check(not off_topic, f"home page text has no off-topic words {off_topic or ''}")

# 5. Security settings are still in place.
check(all("Content-Security-Policy" in read(p) for p in PAGES[:4]), "every page sets a content security policy")
check(not any(re.search(r"<script(?![^>]*\bsrc=)(?![^>]*application/ld\+json)", read(p)) for p in PAGES), "no inline scripts")
check(not any(re.search(r'\sstyle="', read(p)) for p in PAGES), "no inline style attributes")
check("access_key" not in home, "form key is not in the page markup")
# The Spotify player is built into the other side's markup, so it plays without scripts. It is the
# only frame on the site: no other page has one, and only that page's policy lets a frame in.
check(all(("<iframe" in read(p)) == (p == "elsewhere/index.html") for p in PAGES), "only the other side has a frame")
check(re.findall(r'<iframe[^>]*\bsrc="([^"]*)"', read("elsewhere/index.html")) == ["https://open.spotify.com/embed/playlist/3144Zwv1I7gisl8hQUjC2p"], "the one frame is the Spotify playlist")
frames = {p: re.findall(r"frame-src ([^;\"]*)", read(p)) for p in PAGES}
check(all(v == (["https://open.spotify.com"] if p == "elsewhere/index.html" else []) for p, v in frames.items()),
      f"only the other side may frame Spotify, and nothing else {[p for p, v in frames.items() if v] or ''}")

# 5b. Visits are counted with GoatCounter's own script (count.v5.js, unchanged), served from this site.
#     The three real pages use it, and their policy lets it report to that one address and nowhere else.
counters = {p: re.findall(r'<script data-goatcounter="(https://[a-z0-9-]+\.goatcounter\.com/count)" src="[./]*assets/count\.js[^"]*" defer>', read(p)) for p in PAGES}
allowed = {p: re.findall(r"https://[^\s;\"]*goatcounter[^\s;\"]*", "".join(re.findall(r'Content-Security-Policy" content="([^"]*)"', read(p)))) for p in PAGES}
check(all(len(counters[p]) == (p in PAGES[:3]) and counters[p] == allowed[p] for p in PAGES) and len({u for v in counters.values() for u in v}) == 1,
      "the visit counter is on the three real pages and matches their policy")
check(hashlib.sha256(read("assets/count.js").encode()).hexdigest()[:16] == "9e4391f5c18cb24d", "the visit counter script is the published version")
check(not any(re.search(r"no (?:analytics|tracking)", read(p), re.I) for p in PAGES), "no page says that visits are not counted")

# 6. Every skill chip has at least one place behind it, with jobs before side projects.
skills = re.findall(r"<div( data-lead)?>\s*<dt>([^<]+)</dt>\s*<dd><ul>(.*?)</ul></dd>", home, re.S)
empty = [name for _, name, uses in skills if "<li" not in uses]
order = [name for _, name, uses in skills if (k := re.findall(r"<li( data-app)?>", uses)) != sorted(k)]
check(len(skills) == home.count("<dt>", home.index('id="skills"'), home.index('class="stats"')) and not empty and not order,
      f"every skill lists where it was used, jobs first {empty + order or ''}")
check(sum(bool(lead) for lead, _, _ in skills) == 8, "eight skills in the first row")

# 7. Employer facts stay general. Words that are not used on the site are kept here as hashes.
held = {'24be8ee76308', 'a9aa8e7d8aae', '2b3e49070e75', 'a83f9620972b'}
words = lambda p: re.findall(r"[a-z0-9]+", re.sub(r"<[^>]+>", " ", read(p)).lower())
found = [p for p in PAGES if any(hashlib.sha256(w.encode()).hexdigest()[:12] in held for w in words(p))]
counts = [p for p in PAGES if re.search(r"\b\d[\d,]*\+? (?:\w+ ){0,2}incidents", re.sub(r"<[^>]+>", " ", read(p)))]
check(not found + counts, f"employer facts stay general {found + counts or ''}")
# Growth in trained users is given as 7x, with no head count beside it.
counted = [p for p in PAGES if re.search(r"7x[^<]{0,40}\b(?:to|of|from)\b[^<]{0,12}\d{2}", read(p))]
check(not counted, f"trained-user growth is given as 7x with no head count {counted or ''}")
# 7b. Accessibility rules that can be read from the markup.
skips, bare, named, tint = [], [], [], []
for page in PAGES[:4]:
    html = read(page)
    last = 0
    for lvl in map(int, re.findall(r"<h([1-6])\b", html)):
        if last and lvl > last + 1:
            skips.append(f"{page}: h{last} to h{lvl}")
        last = lvl
    # A link with a line to itself (set off by <br>) needs the taller target that .solo gives it.
    bare += [f"{page}: {m[:60]}" for m in re.findall(r"<br>\s*(<a\b[^>]*>)", html) + re.findall(r"(<a\b[^>]*>)(?:(?!</a>).)*</a>\s*<br>", html) if 'class="solo"' not in m]
    # A label on a plain div or span is ignored by screen readers unless the element has a role.
    named += [f"{page}: {m[:60]}" for m in re.findall(r"<(?:div|span)\b[^>]*aria-label=[^>]*>", html) if "role=" not in m]
check(not skips, f"no heading level is skipped {skips or ''}")
check(not bare, f"links on their own line have the taller target {bare or ''}")
check(not named, f"labelled divs and spans have a role {named or ''}")
other = read("elsewhere/index.html")
side_bg = re.search(r"--bg:(#[0-9a-f]{6})", read("assets/otherside.css")).group(1)
check(re.findall(r'<meta name="theme-color" content="([^"]+)"', other) == [side_bg], "the other side's browser colour matches its background")
css = read("assets/site.css")
check(bool(re.search(r"\n\.sprints\{[^}]*scroll-margin-top", css)), "the sprint strip lands below the pinned header")
check(".board{grid-auto-flow:row" in css.split("@media print")[1], "every column of the board prints")

# 8. Shared styles and scripts are linked with a version taken from their content, so a
#    browser never pairs a new page with an old cached stylesheet. Run with --stamp to update.
ASSET = re.compile(r'((?:href|src)=")([^"?]*assets/[\w.-]+\.(?:css|js))(?:\?v=[0-9a-f]*)?(")')
stale = []
for page in PAGES:
    html = read(page)
    base = os.path.dirname(os.path.join(ROOT, page))
    def stamp(m):
        rel = m.group(2)
        target = os.path.join(ROOT, rel.lstrip("/")) if rel.startswith("/") else os.path.normpath(os.path.join(base, rel))
        ver = hashlib.sha1(open(target, "rb").read()).hexdigest()[:8]
        return f"{m.group(1)}{rel}?v={ver}{m.group(3)}"
    fresh = ASSET.sub(stamp, html)
    if fresh != html:
        if "--stamp" in sys.argv:
            with open(os.path.join(ROOT, page), "w", encoding="utf8") as f:
                f.write(fresh)
        else:
            stale.append(page)
check(not stale, f"style and script links carry the current version (run: python3 tests/check.py --stamp) {stale or ''}")

print()
print("All checks passed." if not fails else f"{len(fails)} check(s) failed.")
sys.exit(1 if fails else 0)
