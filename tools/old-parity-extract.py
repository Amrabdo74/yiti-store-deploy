#!/usr/bin/env python3
"""Read the old store's own templates and language files and print, per screen, the
columns in order, the filter fields and the buttons — the authority for parity.

Usage:
    python3 tools/old-parity-extract.py --src /tmp/yiti-old-src [--area purpletree|core] [--screen NAME]

The old source is pulled read-only over ssh; see docs/old-vs-new-feature-register.md for the pull command.
Nothing here writes to the old server: it only reads the local copy.
"""
import argparse, glob, json, os, re, sys


def load_langs(lang_root, recursive=False):
    """Map language-file name -> its key/value table.

    Core screens keep one file per screen under the area folder (localisation/country.php), so for
    those the key is the path without the extension; purpletree keeps them flat.
    """
    langs = {}
    pattern = os.path.join(lang_root, "**/*.php") if recursive else os.path.join(lang_root, "*.php")
    for f in glob.glob(pattern, recursive=recursive):
        rel = os.path.relpath(f, lang_root)[:-4]
        txt = open(f, encoding="utf-8", errors="replace").read()
        langs[rel] = dict(
            re.findall(r"\$_\[['\"]([a-z0-9_]+)['\"]\]\s*=\s*'((?:[^'\\]|\\.)*)'", txt)
        )
    return langs


def keys_in(pattern, text):
    out = []
    for m in re.finditer(pattern, text):
        if m.group(1) not in out:
            out.append(m.group(1))
    return out


def describe(twig_path, langs):
    txt = open(twig_path, encoding="utf-8", errors="replace").read()
    thead = re.search(r"<thead>.*?</thead>", txt, re.S)
    head = thead.group(0) if thead else ""
    cols = keys_in(r"\{\{\s*((?:text|column)_[a-z0-9_]+)\s*\}\}", head)
    best, best_cover = None, -1
    for name, table in langs.items():
        cover = sum(1 for k in cols if table.get(k))
        if cover > best_cover:
            best, best_cover = name, cover
    table = langs.get(best, {}) if langs else {}

    def label(key):
        if table.get(key):
            return table[key]
        for candidate in langs.values():
            if candidate.get(key):
                return candidate[key]
        return key

    filter_keys = keys_in(r"\{\{\s*(entry_[a-z0-9_]+)\s*\}\}", txt)
    button_keys = keys_in(r"\{\{\s*(button_[a-z0-9_]+)\s*\}\}", txt)
    return {
        "language_file": best,
        "columns": [label(k) for k in cols],
        "filters": [label(k) for k in filter_keys],
        "buttons": [label(k) for k in button_keys],
        "column_keys": cols,
        "filter_keys": filter_keys,
        "button_keys": button_keys,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, help="local copy of the old public_html")
    ap.add_argument("--area", default="purpletree", choices=["purpletree", "core", "all"])
    ap.add_argument("--screen", help="only this template name, without .twig")
    args = ap.parse_args()

    roots = []
    if args.area in ("purpletree", "all"):
        roots.append(("extension/purpletree_multivendor",
                      os.path.join(args.src, "admin/view/template/extension/purpletree_multivendor"),
                      os.path.join(args.src, "admin/language/ar-ar/purpletree_multivendor")))
    if args.area in ("core", "all"):
        # Core OpenCart screens keep their Arabic in admin/language/ar, not ar-ar.
        roots.append(("", os.path.join(args.src, "admin/view/template"),
                      os.path.join(args.src, "admin/language/ar")))

    result = {}
    for prefix, tpl_dir, lang_root in roots:
        langs = load_langs(lang_root, recursive=not prefix)
        pattern = os.path.join(tpl_dir, "*.twig") if prefix else os.path.join(tpl_dir, "**/*.twig")
        for path in sorted(glob.glob(pattern, recursive=not prefix)):
            name = os.path.basename(path)[:-5]
            if args.screen and name != args.screen:
                continue
            described = describe(path, langs)
            if not prefix:
                rel = os.path.relpath(path, tpl_dir)[:-5]
                described["language_file"] = rel[:-5] if rel.endswith("_list") else rel
                exact = langs.get(described["language_file"], {})
                if exact:
                    described["columns"] = [exact.get(k, k) for k in described["column_keys"]]
                    described["filters"] = [exact.get(k, k) for k in described["filter_keys"]]
                    described["buttons"] = [exact.get(k, k) for k in described["button_keys"]]
            result[name] = described
    json.dump(result, sys.stdout, ensure_ascii=False, indent=1)
    print()


if __name__ == "__main__":
    main()
