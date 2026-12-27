#!/usr/bin/env python3
"""Kontrola před nasazením (pouští ji GitHub Actions při každém pushi, jde spustit i ručně z kořene repozitáře):
  - verze sedí všude: v aplikaci, v offline kopii (sw.js) a ve version.json, ze kterého čte hrot.org/projects.html
  - version.json má platný stav a datum
  - offline kopie (CORE v sw.js) a odkazy v index.html míří jen na soubory, které existují
  - čísla ve version.json (facts: dřeva, dekorace, fáze hráze), která píše hrot.org, sedí s kódem
  - jediná Bitcoin adresa je ta z CLAUDE.md"""
import json, os, re, subprocess, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
P = []
def bad(m): P.append(m)
def read(p): return open(p, encoding="utf8").read()

vj = json.load(open("version.json", encoding="utf8"))
if vj.get("state") not in ("live", "in-store", "store-pending", "prep"): bad(f"version.json: neznámý stav {vj.get('state')!r}")
if not re.fullmatch(r"\d{4}-\d\d-\d\d", vj.get("updated", "")): bad("version.json: datum `updated` není RRRR-MM-DD")
SOURCES = [("manifest.base.json", r'"version": "([^"]+)"'), ("demo/version.js", r"HRAZ_VERSION = '([^']+)'")]
for path, rx in SOURCES:
    m = re.search(rx, read(path))
    if not m: bad(f"{path}: verze nenalezena"); continue
    if m.group(1) != vj["version"]: bad(f"{path} má verzi {m.group(1)}, ale version.json {vj['version']}")

# čísla, která hrot.org píše o Hrazu (facts ve version.json, zapisuje je build.mjs), musí sedět s kódem
try:
    have = json.loads(subprocess.run(["node", "-e", "const vm=require('vm'),fs=require('fs');const c={window:{},self:{},console,navigator:{}};vm.createContext(c);"
        "vm.runInContext(fs.readFileSync('src/shared.js','utf8')+';this.f=JSON.stringify({woods:WOODS.length,decorations:DECOS.length,stages:LEVELS.length})',c);console.log(c.f)"],
        capture_output=True, text=True, check=True).stdout)
    if vj.get("facts") != have: bad(f"version.json: facts jsou {vj.get('facts')}, ale v kódu {have} (spusť node build.mjs)")
except Exception as e: bad(f"nepodařilo se spočítat dřeva a dekorace (node): {e}")

if os.path.exists("sw.js"):
    s = read("sw.js")
    core = re.search(r"CORE\s*=\s*\[(.*?)\]", s, re.S)
    for f in re.findall(r'"([^"]+)"', core.group(1)) if core else []:
        if f not in ("./",) and not os.path.exists(f): bad(f"sw.js (CORE) obsahuje {f}, který neexistuje")

s = re.sub(r"<(pre|code|script)\b.*?</\1>", "", read("index.html"), flags=re.S)
for u in re.findall(r'\b(?:href|src)="([^"]*)"', s):
    u = u.split("#")[0].split("?")[0]
    if not u or ":" in u or u.startswith(("${", "//")) or u.endswith("/"): continue
    if not os.path.exists(u): bad(f"index.html odkazuje na {u}, který neexistuje")

allowed = re.search(r"`(bc1[a-z0-9]+)`", read("CLAUDE.md")).group(1)
for t in subprocess.run(["git", "ls-files"], capture_output=True, text=True).stdout.split():
    if t.startswith(("vendor/", "dist/")) or not re.search(r"\.(html|js|css|json|md|txt|webmanifest|sql)$", t): continue
    try: txt = read(t)
    except (OSError, UnicodeDecodeError): continue
    if any(a != allowed for a in re.findall(r"\b(bc1[ac-hj-np-z02-9]{25,87})\b", txt)): bad(f"{t}: jiná Bitcoin adresa než ta z CLAUDE.md")

if P:
    print(f"{len(P)} problém(y):"); [print(" -", p) for p in P]; sys.exit(1)
print(f"Vše v pořádku: verze {vj['version']}, stav {vj['state']}.")
