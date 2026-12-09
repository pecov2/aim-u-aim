#!/usr/bin/env python3
"""1本の記事ファイルをチェックする(サイト全体はビルドしない)。

使い方: python3 tools/check_post.py content/posts/2023-04-03-14.md [...]
- front matter の必須項目、部品({{product}} {{card}} :::box など)の書き方、画像の有無、サイト内リンク先、本文の長さを確かめる
- 問題がなければ OK、あれば NG と理由を表示する
"""
import glob, os, re, sys
import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECTIONS = {"pc", "fps", "network", "device", "journal"}


def published_ids():
    ids = set()
    for f in glob.glob(os.path.join(ROOT, "content", "posts", "*.md")):
        fm = yaml.safe_load(open(f, encoding="utf-8").read().split("---", 2)[1]) or {}
        if not fm.get("draft"):
            ids.add(int(fm["id"]))
    return ids


def check(path, ids):
    errs = []
    raw = open(path, encoding="utf-8").read()
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", raw, re.S)
    if not m:
        return ["front matter がない"]
    try:
        fm = yaml.safe_load(m.group(1)) or {}
    except Exception as e:
        return [f"front matter の YAML が読めない: {e}"]
    body = m.group(2)
    for k in ("id", "title", "date", "description", "section"):
        if not fm.get(k):
            errs.append(f"{k} がない")
    if fm.get("section") not in SECTIONS:
        errs.append("section が不正")
    if str(fm.get("id")) not in os.path.basename(path):
        errs.append("ファイル名の ID と id が違う")
    t = str(fm.get("title", ""))
    if not 20 <= len(t) <= 50:
        errs.append(f"タイトルの長さ {len(t)} 字(目安 28〜45)")
    d = str(fm.get("description", ""))
    if not 70 <= len(d) <= 130:
        errs.append(f"description の長さ {len(d)} 字(目安 80〜120)")
    img = fm.get("image")
    if img and not os.path.exists(os.path.join(ROOT, img.lstrip("/"))):
        errs.append(f"image のファイルがない: {img}")
    prods = fm.get("products") or []
    for n in re.findall(r"\{\{product (\d+)\}\}", body):
        if int(n) >= len(prods):
            errs.append(f"{{{{product {n}}}}} に対応する products がない")
    for n in re.findall(r"\{\{card (\d+)", body):
        if int(n) not in ids:
            errs.append(f"{{{{card {n}}}}} の記事は公開されていない")
    for n in re.findall(r"\]\(/archives/(\d+)/?\)", body):
        if int(n) not in ids:
            errs.append(f"/archives/{n}/ へのリンク先が公開されていない")
    for src in re.findall(r"!\[[^\]]*\]\((/[^)\s]+)\)", body):
        if not os.path.exists(os.path.join(ROOT, src.lstrip("/"))):
            errs.append(f"画像がない: {src}")
    bad = re.findall(r"\{\{(?!product \d+\}\}|card \d+(?: [^}]*)?\}\}|button \S+ [^}]+\}\}|list (?:cat|tag) \S+\}\}|embed https?://\S+\}\}|partners\}\})[^}]*\}\}", body)
    if bad:
        errs.append(f"書き方の違う部品: {bad[:3]}")
    opens = re.findall(r"(?m)^:::(\w+)", body)
    closes = re.findall(r"(?m)^:::\s*$", body)
    if len(opens) != len(closes):
        errs.append(f":::囲み の開き {len(opens)} と閉じ {len(closes)} の数が合わない")
    for k in opens:
        if k not in {"box", "talk", "memo", "attention", "question", "answer"}:
            errs.append(f"使えない囲み :::{k}")
    if re.search(r"u-aim\.com/tweak|最適化サービス", body):
        errs.append("終了したサービスへの案内が残っている")
    text = re.sub(r"\{\{[^}]*\}\}|!\[[^\]]*\]\([^)]*\)|<[^>]+>|[#*>|`:-]", "", body)
    n = len(re.sub(r"\s", "", text))
    if not 2000 <= n <= 7000:
        errs.append(f"本文の長さ {n} 字(目安 2,500〜5,000)")
    if len(re.findall(r"(?m)^## ", body)) < 3:
        errs.append("## 見出しが3つ未満")
    if not fm.get("sources"):
        errs.append("sources(確かめた公式ページなど)がない")
    return errs


if __name__ == "__main__":
    ids = published_ids()
    bad = 0
    for p in sys.argv[1:]:
        e = check(p, ids)
        print(("OK  " if not e else "NG  ") + os.path.basename(p) + ("" if not e else "\n    - " + "\n    - ".join(e)))
        bad += bool(e)
    sys.exit(1 if bad else 0)
