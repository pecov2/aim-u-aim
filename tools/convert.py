#!/usr/bin/env python3
"""WordPress のエクスポート XML を AIM UNIVERSITY の Markdown 記事に変換する(移行用・1回だけ使う)。

使い方: python3 tools/convert.py <export.xml> <uploadsフォルダ> <出力先リポジトリ>
- 公開中の投稿だけを content/posts/YYYY-MM-DD-<ID>.md にする(下書き・非公開は変換しない)
- 記事 URL は今と同じ /archives/<ID>/ になるよう、front matter に id を入れる
- 本文で使っている画像とアイキャッチだけを、同じパスのまま wp-content/uploads/ にコピーする
- Rinker の商品([itemlink])は front matter の products に、AFFINGER の部品は {{card}} {{button}} :::box などに置きかえる
"""
import html, os, re, shutil, sys
import xml.etree.ElementTree as ET
from urllib.parse import unquote
import yaml
from markdownify import MarkdownConverter

NS = {"wp": "http://wordpress.org/export/1.2/", "content": "http://purl.org/rss/1.0/modules/content/",
      "excerpt": "http://wordpress.org/export/1.2/excerpt/"}
SITE_RE = r"https?://(?:www\.)?u-aim\.com"

# 旧カテゴリー → 新しい 5 つのセクション(上から順に当てはめる)
SECTION_RULES = [
    ("network", {"回線"}),
    ("device", {"マウス", "キーボード", "マウスパッド", "コントローラー", "デバイス", "サウンド", "ヘッドセット", "ヘッドホン", "マイク", "モニター"}),
    ("fps", {"FPS", "フォートナイト", "感度", "トレーニング", "プロゲーマー", "Eスポーツ", "目"}),
    ("pc", {"PC設定", "PC", "cpu", "グラボ", "トラブル", "セキュリティ", "アプリ"}),
]


def section_of(cat_names):
    for key, names in SECTION_RULES:
        if any(c in names for c in cat_names):
            return key
    return "journal"


def text(el, path):
    x = el.find(path, NS)
    return (x.text or "") if x is not None else ""


def metas(item):
    return {text(m, "wp:meta_key"): text(m, "wp:meta_value") for m in item.findall("wp:postmeta", NS)}


def attrs(s):
    return dict(re.findall(r'(\w+)="([^"]*)"', s))


def wpautop(s):
    """WordPress の自動段落(空行で <p>、改行で <br>)をまねる。"""
    s = s.replace("\r\n", "\n")
    block = r"(?:table|thead|tfoot|caption|col|colgroup|tbody|tr|td|th|div|dl|dd|dt|ul|ol|li|pre|form|map|area|blockquote|address|math|style|p|h[1-6]|hr|fieldset|legend|section|article|aside|hgroup|header|footer|nav|figure|figcaption|details|menu|summary)"
    s = re.sub(r"(<" + block + r"[\s/>])", r"\n\n\1", s)
    s = re.sub(r"(</" + block + r">)", r"\1\n\n", s)
    out = []
    for chunk in re.split(r"\n\s*\n", s):
        c = chunk.strip()
        if not c:
            continue
        if re.match(r"</?" + block + r"[\s/>]", c) or re.match(r"%%\w+", c):
            out.append(c)
        else:
            out.append("<p>" + c.replace("\n", "<br>\n") + "</p>")
    return "\n".join(out)


class Conv(MarkdownConverter):
    """markdownify の調整: マーカーは <mark>、太字赤は **、余計な装飾は捨てる。"""

    def convert_mark(self, el, text, *args, **kw):
        t = text.strip()
        return f"<mark>{t}</mark>" if t else ""

    def convert_figcaption(self, el, text, *args, **kw):
        inner = "".join(str(c) for c in el.contents).strip()
        inner = re.sub(r"<(?!/?(?:a|strong|em|mark|br)\b)[^>]+>", "", inner)
        return f"\n\n%%CAP%%{inner}\n\n" if inner else ""

    def convert_img(self, el, text, *args, **kw):
        src = el.get("src") or ""
        alt = (el.get("alt") or "").replace("]", "")
        return f"![{alt}]({src})" if src else ""


def to_md(h):
    md = Conv(heading_style="ATX", bullets="-", strong_em_symbol="*", escape_underscores=False,
              escape_asterisks=False, escape_misc=False, newline_style="BACKSLASH").convert(h)
    md = md.replace(" ", " ")
    # 改行の \ を、Markdown の行末スペース2つ(強制改行)にする
    md = re.sub(r"\\\n", "  \n", md)
    md = re.sub(r"%%CAP%%(.*)", lambda m: '<p class="cap">' + m.group(1).strip() + "</p>", md)
    md = md.replace("</mark><mark>", "")
    md = re.sub(r"\n{3,}", "\n\n", md)
    return md.strip() + "\n"


def main(xml_path, uploads_dir, out):
    root = ET.parse(xml_path).getroot()
    ch = root.find("channel")
    items = ch.findall("item")

    # 添付ファイル(ID → uploads 内のパス)
    att = {}
    for it in items:
        if text(it, "wp:post_type") == "attachment":
            f = metas(it).get("_wp_attached_file")
            if f:
                att[text(it, "wp:post_id")] = f
    # Rinker の商品データ
    rinker = {}
    for it in items:
        if text(it, "wp:post_type") == "yyi_rinker":
            m = metas(it)
            rinker[text(it, "wp:post_id")] = {
                "name": html.unescape(text(it, "title")).strip(),
                "keyword": m.get("yyi_rinker_keyword", "").strip(),
                "amazon_url": m.get("yyi_rinker_amazon_title_url", "").strip(),
                "rakuten_url": m.get("yyi_rinker_rakuten_title_url", "").strip(),
                "image": (m.get("yyi_rinker_m_image_url") or m.get("yyi_rinker_s_image_url") or "").strip(),
            }
    # カテゴリー・タグの term_id → slug(st-catgroup / st-taggroup 用)
    term_slug = {}
    for c in ch.findall("wp:category", NS):
        term_slug[("cat", text(c, "wp:term_id"))] = unquote(text(c, "wp:category_nicename"))
    for t in ch.findall("wp:tag", NS):
        term_slug[("tag", text(t, "wp:term_id"))] = unquote(text(t, "wp:tag_slug"))

    posts = [it for it in items if text(it, "wp:post_type") == "post" and text(it, "wp:status") == "publish"]
    # 固定ページ: WordPress の ID → (保存名, 旧URLのパス)
    PAGES = {"1846": None, "1895": ("privacy", "/privacy/")}
    for it in items:
        if text(it, "wp:post_type") == "page" and text(it, "wp:status") == "publish" and unquote(text(it, "wp:post_name")) == "aim":
            PAGES[text(it, "wp:post_id")] = ("aim", "/aim/")
    pages = [it for it in items if text(it, "wp:post_type") == "page" and PAGES.get(text(it, "wp:post_id"))]
    os.makedirs(os.path.join(out, "content", "pages"), exist_ok=True)
    published_ids = {text(it, "wp:post_id") for it in posts}
    pdir = os.path.join(out, "content", "posts")
    os.makedirs(pdir, exist_ok=True)
    used_files, report = set(), []

    for it in posts + pages:
        pid = text(it, "wp:post_id")
        is_page = it in pages
        m = metas(it)
        title = html.unescape(text(it, "title")).strip()
        date = text(it, "wp:post_date")[:10]
        updated = text(it, "wp:post_modified")[:10]
        cats, tags = [], []
        for c in it.findall("category"):
            nm, slug = html.unescape(c.text or "").strip(), unquote(c.get("nicename") or "")
            (cats if c.get("domain") == "category" else tags).append({"name": nm, "slug": slug})
        body = text(it, "content:encoded")
        products, warn = [], []

        # --- 広告・スクリプトを外す
        body = re.sub(r"<script\b.*?</script>", "", body, flags=re.S | re.I)
        body = re.sub(r"<ins\b[^>]*adsbygoogle.*?</ins>", "", body, flags=re.S | re.I)
        body = re.sub(r"<!--.*?-->", "", body, flags=re.S)
        body = re.sub(r"<a [^>]*a8\.net[^>]*>\s*</a>\s*<img [^>]*a8\.net[^>]*>", "", body, flags=re.S)
        body = re.sub(r"<img [^>]*(?:a8\.net|moshimo)[^>]*/?>", "", body)

        # --- ショートコード
        body = re.sub(r"\[toc\]", "", body)

        def cap(mm):
            inner = mm.group(1)
            img = re.search(r"<img[^>]*>", inner)
            t = re.sub(r"<img[^>]*>", "", inner).strip()
            return f"<figure>{img.group(0) if img else ''}<figcaption>{t}</figcaption></figure>"
        body = re.sub(r"\[caption[^\]]*\](.*?)\[/caption\]", cap, body, flags=re.S)

        def item(mm):
            r = rinker.get(attrs(mm.group(1)).get("post_id", ""))
            if not r:
                warn.append(f"Rinker の商品が見つからない: {mm.group(0)}")
                return ""
            products.append({k: v for k, v in r.items() if v})
            return f"\n\n%%PRODUCT {len(products) - 1}%%\n\n"
        body = re.sub(r"\[itemlink([^\]]*)\]", item, body)

        # 「こちらもCHECK」付きのカード
        def card_label(mm):
            a = attrs(mm.group(2))
            lab = re.sub(r"<[^>]+>", "", mm.group(1)).strip()
            return f"\n\n%%CARD {a.get('id', '')} {lab}%%\n\n"
        body = re.sub(r"\[st-div[^\]]*\]\s*\[st-minihukidashi[^\]]*\]([^\[]*)\[/st-minihukidashi\]\s*\[/st-div\]\s*\[st-card([^\]]*)\]",
                      card_label, body, flags=re.S)

        def card(mm):
            a = attrs(mm.group(1))
            return f"\n\n%%CARD {a.get('id', '')} {a.get('label', '').strip()}%%\n\n"
        body = re.sub(r"\[st-card([^\]]*)\]", card, body)
        body = re.sub(r"\[st-minihukidashi[^\]]*\](.*?)\[/st-minihukidashi\]", r"<p><strong>\1</strong></p>", body, flags=re.S)
        body = re.sub(r"\[/?st-div[^\]]*\]", "", body)

        def button(mm):
            a = attrs(mm.group(1))
            return f"\n\n%%BUTTON {a.get('url', '')} {a.get('title', '').strip()}%%\n\n"
        body = re.sub(r"\[st-mybutton([^\]]*)\]", button, body)

        def box(mm):
            t = attrs(mm.group(1)).get("title", "").strip()
            return f"\n\n%%BOX {t}%%\n\n{mm.group(2)}\n\n%%END%%\n\n"
        body = re.sub(r"\[st-mybox([^\]]*)\](.*?)\[/st-mybox\]", box, body, flags=re.S)
        body = re.sub(r"\[st-kaiwa1\](.*?)\[/st-kaiwa1\]", r"\n\n%%TALK%%\n\n\1\n\n%%END%%\n\n", body, flags=re.S)

        def memo(mm):
            cls = attrs(mm.group(1)).get("myclass", "")
            kind = "question" if "question" in cls else "answer" if "answer" in cls else "attention" if "attention" in cls else "memo"
            return f"\n\n%%MEMO {kind}%%\n\n{mm.group(2)}\n\n%%END%%\n\n"
        body = re.sub(r"\[st-cmemo([^\]]*)\](.*?)\[/st-cmemo\]", memo, body, flags=re.S)

        def group(mm):
            kind = "cat" if mm.group(1) == "cat" else "tag"
            a = attrs(mm.group(2))
            slug = term_slug.get((kind, a.get(kind, "")))
            if not slug:
                warn.append(f"一覧のカテゴリー/タグが見つからない: {mm.group(0)[:60]}")
                return ""
            return f"\n\n%%LIST {kind} {slug}%%\n\n"
        body = re.sub(r"\[st-(cat|tag)group([^\]]*)\]", group, body)
        left = set(re.findall(r"\[(st-[\w-]+|itemlink|caption)", body))
        if left:
            warn.append(f"変換できなかった部品: {left}")

        # --- 装飾の整理
        body = re.sub(r'<span class="st-mymarker-s">(.*?)</span>', r"<mark>\1</mark>", body, flags=re.S)
        body = re.sub(r'<span class="(?:hutoaka|huto)">(.*?)</span>', r"<strong>\1</strong>", body, flags=re.S)
        body = re.sub(r"&nbsp;", " ", body)

        # --- サイト内リンクと画像パス
        def link(mm):
            n = mm.group(1)
            if n not in published_ids:
                warn.append(f"公開されていない記事へのリンク: /archives/{n}")
            return f"/archives/{n}/"
        body = re.sub(SITE_RE + r"/archives/(\d+)/?(?![\w/-])", link, body)
        body = re.sub(SITE_RE + r"/\?p=(\d+)", link, body)
        body = re.sub(SITE_RE + r"/aim/?(?=[\"'\s<])", "/aim/", body)
        body = re.sub(SITE_RE + r"/archives/category/([^\"'\s<]+?)/?(?=[\"'\s<])", lambda mm: "/archives/category/" + unquote(mm.group(1)) + "/", body)
        body = re.sub(SITE_RE + r"/?(?=[\"'])", "/", body)
        body = re.sub(SITE_RE + r"(/wp-content/uploads/[^\"'\s)<]+)", r"\1", body)
        for f in re.findall(r"/wp-content/uploads/([^\"'\s)<]+)", body):
            used_files.add(unquote(f))

        h = wpautop(body)
        md = to_md(h)
        # 目印を、ビルドが読む書き方に直す
        md = re.sub(r"%%PRODUCT (\d+)%%", r"{{product \1}}", md)
        md = re.sub(r"%%CARD (\d*) ?(.*?)%%", lambda mm: "{{card " + mm.group(1) + (" " + mm.group(2) if mm.group(2) else "") + "}}", md)
        md = re.sub(r"%%BUTTON (\S*) ?(.*?)%%", lambda mm: "{{button " + mm.group(1).replace("https://u-aim.com/aim", "/aim/") + " " + mm.group(2) + "}}", md)
        md = re.sub(r"%%LIST (\w+) (\S+)%%", r"{{list \1 \2}}", md)
        md = re.sub(r"%%BOX ?(.*?)%%", lambda mm: ":::box" + (" " + mm.group(1) if mm.group(1) else ""), md)
        md = re.sub(r"%%TALK%%", ":::talk", md)
        md = re.sub(r"%%MEMO (\w+)%%", r":::\1", md)
        md = re.sub(r"%%END%%", ":::", md)
        # 行だけの URL(WordPress の埋め込み)
        md = re.sub(r"(?m)^https?://(?:www\.)?u-aim\.com/tweak/?\s*$", "{{tweak}}", md)
        md = re.sub(r"(?m)^(https?://\S+)\s*$", r"{{embed \1}}", md)
        md = re.sub(r"(?m)^/archives/(\d+)/\s*$", r"{{card \1}}", md)
        if "%%" in md:
            warn.append("目印が残っている")
        for mm in re.findall(r"\{\{card (\d*)", md):
            if mm not in published_ids:
                warn.append(f"カードの記事が公開されていない: {mm}")

        thumb = att.get(m.get("_thumbnail_id", ""))
        if thumb:
            used_files.add(thumb)
            # 一覧用の小さいサイズ(WordPress が作った -300x200 などの画像)も一緒に運ぶ
            stem, ext = os.path.splitext(thumb)
            d = os.path.join(uploads_dir, os.path.dirname(thumb))
            if os.path.isdir(d):
                for fn in os.listdir(d):
                    if re.fullmatch(re.escape(os.path.basename(stem)) + r"-\d+x\d+" + re.escape(ext), fn):
                        used_files.add(os.path.join(os.path.dirname(thumb), fn))
        desc = (m.get("_aioseo_description") or html.unescape(text(it, "excerpt:encoded"))).strip()
        if not desc or "#" in desc:
            plain = re.sub(r"[#*>\[\]()!`{}:|_-]", "", re.sub(r"\(/[^)]*\)|<[^>]+>|\{\{[^}]*\}\}", "", md))
            desc = re.sub(r"\s+", " ", plain).strip()[:110]
        if is_page:
            name, path = PAGES[pid]
            body_md = re.sub(r"(?s)\A\s*# [^\n]*\n", "", md)
            fm = {"title": title, "path": path, "description": desc}
            if products:
                fm["products"] = products
            front = yaml.safe_dump(fm, allow_unicode=True, sort_keys=False, width=1000)
            open(os.path.join(out, "content", "pages", f"{name}.md"), "w", encoding="utf-8").write(f"---\n{front}---\n\n{body_md}")
            report.append((pid, title, warn))
            continue
        fm = {"id": int(pid), "title": title, "date": date}
        if updated and updated != date:
            fm["updated"] = updated
        fm["description"] = desc
        fm["section"] = section_of([c["name"] for c in cats])
        fm["categories"] = [c["slug"] for c in cats]
        if tags:
            fm["tags"] = [t["name"] for t in tags]
        if thumb:
            fm["image"] = "/wp-content/uploads/" + thumb
        if products:
            fm["products"] = products
        front = yaml.safe_dump(fm, allow_unicode=True, sort_keys=False, width=1000)
        open(os.path.join(pdir, f"{date}-{pid}.md"), "w", encoding="utf-8").write(f"---\n{front}---\n\n{md}")
        report.append((pid, title, warn))

    # カテゴリー・タグの表示名(slug → 名前)
    terms = {"categories": {}, "tags": {}}
    for c in ch.findall("wp:category", NS):
        terms["categories"][unquote(text(c, "wp:category_nicename"))] = html.unescape(text(c, "wp:cat_name"))
    for t in ch.findall("wp:tag", NS):
        terms["tags"][html.unescape(text(t, "wp:tag_name"))] = unquote(text(t, "wp:tag_slug"))
    open(os.path.join(out, "content", "terms.yml"), "w", encoding="utf-8").write(
        "# WordPress から引き継いだカテゴリー(slug: 表示名)とタグ(名前: slug)。旧 URL を残すために使う\n"
        + yaml.safe_dump(terms, allow_unicode=True, sort_keys=False))

    # 画像のコピー(同じパスのまま)
    missing = []
    for f in sorted(used_files):
        src = os.path.join(uploads_dir, f)
        if os.path.exists(src):
            dst = os.path.join(out, "wp-content", "uploads", f)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(src, dst)
        else:
            missing.append(f)
    print(f"記事 {len(posts)} 本 / 画像 {len(used_files) - len(missing)} 枚をコピー / 見つからない画像 {len(missing)} 枚")
    for f in missing:
        print("  画像なし:", f)
    for pid, t, w in report:
        for x in w:
            print(f"  [{pid}] {t[:30]}: {x}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
