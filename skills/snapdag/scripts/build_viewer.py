#!/usr/bin/env python3
"""Build the local SnapDAG viewer: embed every map JSON into one self-contained HTML page.

Usage:
  python3 build_viewer.py [--dir snapdag] [--open]

Reads   <dir>/maps/*.json   (one file per map, format below)
Writes  <dir>/SnapDAG.html  (open it in any browser; reload after each rebuild)

Map file format:
  {"id": "m...", "title": "...", "createdAt": ms, "updatedAt": ms,
   "nodes": [{"id": "n...", "p": null|"n...", "k": "q"|"o", "t": "...", "a": "...", "s": "...", "r": [], "c": ms}]}
"""
import argparse, glob, json, os, subprocess, sys, webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, '..', 'assets', 'app.html')


def check(m, path):
    problems = []
    ids = [n.get('id') for n in m.get('nodes', [])]
    known = set(ids)
    if len(known) != len(ids):
        problems.append('duplicate node ids')
    for n in m.get('nodes', []):
        nid = n.get('id')
        if n.get('k') not in ('q', 'o'):
            problems.append(f'{nid}: k must be "q" or "o"')
        if n.get('p') is not None and n['p'] not in known:
            problems.append(f'{nid}: parent {n["p"]} does not exist')
        for r in n.get('r', []) or []:
            if r not in known:
                problems.append(f'{nid}: knowledge ref {r} does not exist')
    parent = {n['id']: n.get('p') for n in m.get('nodes', []) if 'id' in n}
    for nid in parent:  # cycle check
        seen, cur = set(), nid
        while cur is not None:
            if cur in seen:
                problems.append(f'{nid}: parent chain has a cycle'); break
            seen.add(cur); cur = parent.get(cur)
    for p in problems:
        print(f'warning [{os.path.basename(path)}]: {p}', file=sys.stderr)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir', default='snapdag')
    ap.add_argument('--open', action='store_true', help='open the viewer in the default browser')
    a = ap.parse_args()
    maps = []
    for path in sorted(glob.glob(os.path.join(a.dir, 'maps', '*.json'))):
        with open(path, encoding='utf-8') as f:
            m = json.load(f)
        if not m.get('id'):
            m['id'] = os.path.splitext(os.path.basename(path))[0]
        check(m, path)
        maps.append(m)
    maps.sort(key=lambda m: m.get('updatedAt', 0), reverse=True)  # newest map opens first
    with open(APP, encoding='utf-8') as f:
        html = f.read()
    seed = json.dumps(maps, ensure_ascii=False).replace('<', '\\u003c')
    tag = f'<script type="application/json" id="seed">{seed}</script>\n'
    i = html.rfind('<script>')
    html = html[:i] + tag + html[i:]
    out = os.path.join(a.dir, 'SnapDAG.html')
    os.makedirs(a.dir, exist_ok=True)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(html)
    print(f'{out}  ({len(maps)} map(s), {sum(len(m.get("nodes", [])) for m in maps)} node(s))')
    if a.open:
        url = 'file://' + os.path.abspath(out)
        try:
            if sys.platform == 'darwin':
                subprocess.run(['open', out], check=False)
            elif sys.platform.startswith('linux'):
                subprocess.run(['xdg-open', out], check=False)
            else:
                webbrowser.open(url)
        except Exception:
            print('Open this file in a browser: ' + url)


if __name__ == '__main__':
    main()
