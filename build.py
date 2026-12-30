#!/usr/bin/env python3
"""AIM UNIVERSITY: content/posts/*.md から静的サイトを作る(Myon ミュオンと同じ仕組み)。

使い方:
  python3 build.py            サイトを作る
  python3 build.py --next-id  新しい記事に使う ID(いちばん大きい ID + 1)を表示する

- 記事: content/posts/YYYY-MM-DD-<ID>.md (先頭に YAML の front matter。項目は AUTOPOST.md を参照)
- 記事の URL は WordPress 時代と同じ /archives/<ID>/
- 出力: index.html, archives/<ID>/, archives/page/N/, archives/category/<slug>/, archives/tag/<slug>/,
        pc/ fps/ network/ device/ journal/, aim/, privacy/, feed.xml, sitemap.xml
"""
import glob, hashlib, html, json, os, re, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import illus  # noqa: E402
import uiparts as ui  # noqa: E402  (検索・困りごと・ツール一覧・絞り込みなど、探すための部品)
from datetime import datetime, timezone, timedelta
from email.utils import format_datetime
from urllib.parse import quote, unquote

try:
    import markdown, yaml
except ImportError:
    sys.exit("pip install markdown pyyaml --break-system-packages を実行してください")

ROOT = os.path.dirname(os.path.abspath(__file__))
JST = timezone(timedelta(hours=9))
esc = lambda s: html.escape(str(s), quote=True)

SITE = {
    "name": "AIM UNIVERSITY",
    "catch": "FPSのPC設定・回線・デバイスの教科書",
    "tagline": "撃ち勝つ環境は、設定で作る。FPSのためのPC設定・回線・デバイスの教科書。",
    "url": "https://aim.u-aim.com",
    "author": "AIM UNIVERSITY",
    "per_page": 24,
    "portal": "https://u-aim.com/",                 # u-aim.com のトップ(各サイトの入り口)
    "contact": "",                                   # お問い合わせフォームの URL(Google フォームなど)。空ならページに案内だけ出す
    "x": "",                                         # X のアカウント URL(できたら入れる)
    "ga": "",                                        # Google アナリティクスの測定 ID(G-XXXXXXX)
    "adsense": "ca-pub-8050823753741478",            # Google AdSense(自動広告)。空にすると広告を出さない
    "site_verification": "je_pc231iBQYWUbg4uSlQ4kXUlQir4-WV-FEVbzVlks",                         # Search Console の google-site-verification(HTML タグ方式のとき)
    "aff": {   # 商品ボックスの紹介リンク(Myon と同じ公開用 ID)
        "amazon_tag": "aim01-22",
        "rakuten_id": "1d37b754.97b26f56.1d37b755.887edd0a",
        "vc_sid": "3574134", "vc_pid": "887147799",
    },
}
# セクション: キー → (英名, 日本語, 説明)
SECTIONS = {
    "pc": ("PC SETTINGS", "PC設定", "OS・ドライバー・パーツの設定を詰めて、入力遅延とフレームのブレを減らす。"),
    "fps": ("GAME", "ゲーム・上達", "感度・トレーニング・プロの設定。撃ち合いに勝つための考え方。"),
    "network": ("NETWORK", "回線", "Ping・パケットロス・ルーター。ラグの原因を一つずつ消す。"),
    "device": ("DEVICE", "デバイス", "マウス・キーボード・モニター・サウンドの選び方と設定。"),
    "journal": ("JOURNAL", "ジャーナル", "ゲームの外の話。テック・暮らし・雑記。"),
}
SEC_ICON = {
    "pc": '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
    "fps": '<circle cx="12" cy="12" r="7.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    "network": '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor"/>',
    "device": '<rect x="7" y="2.5" width="10" height="19" rx="5"/><path d="M12 2.5v6M7 9h10"/>',
    "journal": '<path d="M5 3.5h11l3 3v14H5z"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
}


def icon(key, cls="ico"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{SEC_ICON[key]}</svg>'


# ---------- 読み込み ----------
def read_md(path):
    raw = open(path, encoding="utf-8").read()
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", raw, re.S)
    if not m:
        raise SystemExit(f"front matter がありません: {path}")
    return yaml.safe_load(m.group(1)) or {}, m.group(2)


TERMS = yaml.safe_load(open(os.path.join(ROOT, "content", "terms.yml"), encoding="utf-8"))
CAT_NAMES = TERMS.get("categories") or {}   # slug → 表示名
TAG_SLUGS = TERMS.get("tags") or {}         # 名前 → slug


def tag_slug(name):
    if name in TAG_SLUGS:
        return TAG_SLUGS[name]
    s = re.sub(r"[\s/?#%&]+", "-", name.strip().lower()).strip("-")
    return s or "tag"


def load_posts():
    posts, ids = [], {}
    for path in sorted(glob.glob(os.path.join(ROOT, "content", "posts", "*.md"))):
        fn = os.path.basename(path)
        meta, body = read_md(path)
        for k in ("id", "title", "date", "description"):
            if not meta.get(k):
                raise SystemExit(f"{fn}: {k} がありません")
        if meta.get("draft"):
            continue
        meta["id"] = int(meta["id"])
        if meta["id"] in ids:
            raise SystemExit(f"{fn}: id {meta['id']} が {ids[meta['id']]} とかぶっています")
        ids[meta["id"]] = fn
        meta["date"] = str(meta["date"])
        meta["updated"] = str(meta.get("updated") or meta["date"])
        meta["section"] = meta.get("section") or "journal"
        if meta["section"] not in SECTIONS:
            raise SystemExit(f"{fn}: section は {', '.join(SECTIONS)} のどれかにしてください")
        meta["categories"] = meta.get("categories") or []
        meta["tags"] = meta.get("tags") or []
        meta["products"] = meta.get("products") or []
        meta["sources"] = meta.get("sources") or []
        meta["path"] = f"/archives/{meta['id']}/"
        meta["_md"] = body
        posts.append(meta)
    posts.sort(key=lambda p: (p["date"], p["id"]), reverse=True)
    return posts


def load_pages():
    pages = []
    for path in sorted(glob.glob(os.path.join(ROOT, "content", "pages", "*.md"))):
        meta, body = read_md(path)
        meta["products"] = meta.get("products") or []
        meta["_md"] = body
        meta["_name"] = os.path.basename(path)[:-3]
        pages.append(meta)
    return pages


# ---------- 部品 ----------
def fmt_date(d):
    y, m, dd = d.split("-")
    return f"{y}.{m}.{dd}"


def thumb_src(p, want=480):
    """一覧用に、WordPress が作った小さめの画像があればそれを使う。"""
    im = p.get("image")
    if not im:
        return None
    full = os.path.join(ROOT, im.lstrip("/"))
    stem, ext = os.path.splitext(full)
    best = None
    for f in glob.glob(glob.escape(stem) + "-*x*" + ext):
        mm = re.search(r"-(\d+)x(\d+)" + re.escape(ext) + "$", f)
        if mm and int(mm.group(1)) >= want and (best is None or int(mm.group(1)) < best[0]):
            best = (int(mm.group(1)), f)
    return im if not best else im[: im.rfind("/") + 1] + os.path.basename(best[1])


def webp(src):
    """重い JPG/PNG は、軽い WebP 版(同じ場所に .webp を付けた名前)を作ってそちらを使う。作れなければ元の画像のまま。"""
    if not src or not src.startswith("/wp-content/") or not src.lower().endswith((".jpg", ".jpeg", ".png")):
        return src
    full = os.path.join(ROOT, src.lstrip("/"))
    out = full + ".webp"
    if not os.path.exists(out):
        try:
            if os.path.getsize(full) < 40_000:
                return src
            from PIL import Image
            with Image.open(full) as im:
                im = im.convert("RGBA") if im.mode in ("P", "LA") else im
                im.save(out, "WEBP", quality=80, method=6)
        except Exception:
            return src
    return src + ".webp" if os.path.getsize(out) < os.path.getsize(full) * 0.9 else src


# ---------- 写真のない記事の「表紙」 ----------
# 写真がない記事は、同じイラストを使い回さず、記事ごとに文字で組んだ表紙を作る。
COVER_SUF = ["の意味とは", "の使い方と効果", "の使い方", "の設定方法", "の設定", "の選び方", "とは", "の違い", "の基本"]
COVER_CUT = ["の原因", "の使い方", "の効果", "の違い", "の選び方", "の設定", "とき", "を", "で", "、", "！", "が"]
def _m(*parts):
    return "".join(parts)


# 表紙の柄: セクションごとに3通り。記事ごとに柄・色・置き方を変えて、同じ表紙が並ばないようにする
COVER_MOTIF = {
    "pc": [
        _m(*(f'<rect x="{8 + c * 22}" y="{8 + r * 22}" width="16" height="16" rx="2"{" class=f" if (r, c) == (1, 2) else ""}/>' for r in range(4) for c in range(4))),
        _m('<rect x="24" y="24" width="52" height="52" rx="4"/><rect class="f" x="40" y="40" width="20" height="20" rx="2"/>',
           *(f'<path d="M{30 + i * 10} 24V8M{30 + i * 10} 76v16M24 {30 + i * 10}H8M76 {30 + i * 10}h16"/>' for i in range(5))),
        _m(*(f'<rect x="6" y="{10 + i * 20}" width="88" height="12" rx="2"/>' + "".join(f'<rect x="{12 + j * 14}" y="{13 + i * 20}" width="9" height="6"{" class=f" if (i, j) == (2, 4) else ""}/>' for j in range(5)) for i in range(4))),
    ],
    "fps": [
        '<circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="31"/><circle cx="50" cy="50" r="16"/><path d="M50 0v30M50 70v30M0 50h30M70 50h30"/><circle class="f" cx="50" cy="50" r="4"/>',
        '<path d="M50 6v30M50 64v30M6 50h30M64 50h30M8 22V8h14M78 8h14v14M92 78v14H78M22 92H8V78"/><circle class="f" cx="50" cy="50" r="3.5"/>',
        _m('<circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="20"/>',
           *(f'<circle cx="{50 + dx}" cy="{50 + dy}" r="2.6"{" class=f" if k == 0 else ""}/>' for k, (dx, dy) in enumerate([(3, -2), (-8, 5), (11, 9), (-4, -13), (16, -6), (-15, -4), (6, 18), (-12, 15)]))),
    ],
    "network": [
        _m(*(f'<rect x="{6 + i * 19}" y="{90 - (i + 1) * 17}" width="12" height="{(i + 1) * 17}" rx="2"{" class=f" if i == 3 else ""}/>' for i in range(5))),
        '<path d="M2 60h14l6-30 8 52 8-40 6 18h12l5-26 7 44 6-18h24"/><circle class="f" cx="64" cy="34" r="4"/>',
        '<path d="M18 22L50 50L84 26M50 50L28 82M50 50L80 74M18 22L28 82"/><circle cx="18" cy="22" r="7"/><circle cx="84" cy="26" r="7"/><circle cx="28" cy="82" r="7"/><circle cx="80" cy="74" r="7"/><circle class="f" cx="50" cy="50" r="9"/>',
    ],
    "device": [
        _m(*(f'<circle cx="{10 + c * 16}" cy="{10 + r * 16}" r="{5 if (r + c) % 3 else 2.5}"{" class=f" if (r, c) == (2, 3) else ""}/>' for r in range(6) for c in range(6))),
        '<rect x="28" y="6" width="44" height="88" rx="22"/><path d="M50 6v34M28 40h44"/><rect class="f" x="46" y="16" width="8" height="14" rx="4"/>',
        _m(*(f'<rect x="{6 + c * 18 + (r % 2) * 6}" y="{14 + r * 18}" width="14" height="14" rx="3"{" class=f" if (r, c) == (1, 2) else ""}/>' for r in range(4) for c in range(4 if r % 2 else 5))),
    ],
    "journal": [
        _m(*(f'<path d="M4 {10 + i * 14}h{92 - (i % 3) * 22}"/>' for i in range(7))),
        _m(*(f'<rect x="{6 + i * 11}" y="{6 + i * 11}" width="{88 - i * 22}" height="{88 - i * 22}" rx="2"/>' for i in range(4)), '<rect class="f" x="44" y="44" width="12" height="12"/>'),
        _m(*(f'<path d="M{-40 + i * 14} 100L{40 + i * 14} 0"/>' for i in range(9))),
    ],
}


def vlen(s):
    """見た目の長さ(全角を1、半角を約0.56として数える)。"""
    import unicodedata
    return sum(1 if unicodedata.east_asian_width(c) in "WF" else .56 for c in s)


def cover_phrase(p):
    """表紙に大きく置く言葉。front matter の cover があればそれ、なければタイトルから短く取り出す。"""
    if p.get("cover"):
        return str(p["cover"])
    t = p["title"].strip()
    m = re.search(r"「([^」]{2,16})」", t)
    if m and vlen(m.group(1)) <= 12:
        return m.group(1)
    head = re.split(r"[｜|:：?？]", t)[0].strip()
    for suf in COVER_SUF:
        if head.endswith(suf) and vlen(head[: -len(suf)]) >= 1.5:
            head = head[: -len(suf)]
            break
    paren = re.sub(r"[（(][^()（）]*[)）]$", "", head).strip()
    if paren != head and vlen(paren) >= 2:
        head = paren
    if vlen(head) > 18:
        best = 0
        for mk in COVER_CUT:
            for mm in re.finditer(re.escape(mk), head):
                i = mm.start()
                if 5 <= vlen(head[:i]) <= 20 and i > best:
                    best = i
        if best:
            head = head[:best]
    return head


def cover_html(ph):
    """英数字の語(Anti-Lag や 2.0 など)は途中で折り返さない。"""
    return re.sub(r"[A-Za-z0-9][A-Za-z0-9.+\-]*[A-Za-z0-9+]", lambda m: f'<span class="nw">{m.group(0)}</span>' if "-" in m.group(0) or "." in m.group(0) else m.group(0), esc(ph))


def cover(p, cls="thumb", tag="div"):
    """文字で組んだ記事の表紙。色の組み合わせは記事ごとに3通りから選ぶ。"""
    ph = cover_phrase(p)
    n = vlen(ph)
    fs = 17 if n <= 4 else 13.5 if n <= 7 else 11 if n <= 10 else 9 if n <= 14 else 7.6 if n <= 20 else 6.4
    toks = re.findall(r"[ァ-ヴー]+|[A-Za-z0-9.+\-]+|[一-龥々]+", ph)
    fl = max([vlen(t) for t in toks] + [3])
    # 枠の高さに収まるまで字を小さくする(折り返しを、語のまとまりで見積もる)
    wd = lambda x: sum(1 if ord(c) > 255 else 1.05 if c.isupper() else .8 for c in x)   # 見出し用の英字は幅が広い
    unit = [wd(x) for x in re.findall(r"[A-Za-z0-9.+\-]+(?:の|と|は|を|で)?|[ァ-ヴー]+(?:の|と|は|を|で)?|[一-龥々]+[ぁ-ん]{0,3}|[ぁ-ん]+|.", ph)]
    while fs > 5:
        wide, ln, x = 76 / fs, 1, 0
        for u in unit:
            if x and x + u > wide:
                ln, x = ln + 1, 0
            x += u
        if ln * fs <= 24 and max(unit) <= wide:
            break
        fs = round(fs - .5, 1)
    h = int(hashlib.md5(str(p["id"]).encode()).hexdigest()[:8], 16)
    v, m, pos = h % 3, (h // 3) % 3, ((h // 9) % 2 if n <= 9 else 0)
    sec = p["section"]
    motif = COVER_MOTIF.get(sec, COVER_MOTIF["journal"])[m]
    return (f'<{tag} class="{cls} cov cv{v} cp{pos}" data-sec="{sec}" style="--fs:{fs};--fl:{fl:.1f}" aria-hidden="true"><span class="cov-in">'
            f'<svg class="cov-m" viewBox="0 0 100 100" aria-hidden="true">{motif}</svg>'
            f'<span class="cov-k">{SECTIONS[sec][0]}</span><span class="cov-no">No.{esc(str(p["id"]))}</span>'
            f'<span class="cov-t" lang="ja">{cover_html(ph)}</span></span></{tag}>')


def thumb(p, cls="thumb", want=480, eager=False):
    """記事の絵。写真の有無にかかわらず、記事ごとに文字で組んだ表紙でそろえる(写真は本文と SNS の画像に使う)。"""
    return cover(p, cls)


def sec_label(key, link=True):
    inner = f'<span class="lbl" data-sec="{key}">{SECTIONS[key][1]}</span>'
    return f'<a class="lbl-a" href="/{key}/">{inner}</a>' if link else inner


def upd_label(p):
    """公開から1か月以上あとに直した記事は、一覧でも更新日を出す(古い情報に見えないように)。"""
    gap = (datetime.fromisoformat(p["updated"]) - datetime.fromisoformat(p["date"])).days
    return f'<span class="upd">更新 {fmt_date(p["updated"])}</span>' if gap > 30 else ""


def card(p, big=False):
    """編集誌風の記事カード: 写真(またはイラスト)、セクション、タイトル。"""
    return (f'<article class="card{" card-big" if big else ""}" data-sec="{p["section"]}" data-post="{p["id"]}"><a class="card-a" href="{p["path"]}">'
            f'{thumb(p, want=768 if big else 480, eager=big)}'
            f'<div class="card-b"><div class="card-meta"><i class="kd kd-{p["_kind"]}">{ui.KINDS[p["_kind"]]}</i>{sec_label(p["section"], False)}<time datetime="{p["date"]}">{fmt_date(p["date"])}</time>{upd_label(p)}</div>'
            f'<h3 class="card-t">{esc(p["title"])}</h3>'
            f'<p class="card-d">{esc(ui.one_line(p, 90 if big else 62))}</p>'

            '</div></a></article>')


def card_row(p):
    """雑誌の右段のような、小さな横長カード(写真+タイトル)。"""
    return (f'<article class="crow" data-sec="{p["section"]}" data-post="{p["id"]}"><a href="{p["path"]}">{thumb(p, "crow-thumb", 300)}'
            f'<span class="crow-b"><span class="card-meta">{sec_label(p["section"], False)}<time datetime="{p["date"]}">{fmt_date(p["date"])}</time>{upd_label(p)}</span>'
            f'<span class="crow-t">{esc(p["title"])}</span></span></a></article>')


def mag(posts):
    """雑誌風: 左に大きな1本、右に小さな3本。"""
    if not posts:
        return ""
    return (f'<div class="mag">{card(posts[0], big=True)}<div class="mag-side">' + "".join(card_row(q) for q in posts[1:4]) + "</div></div>")


def grid(posts, cls="grid"):
    return f'<div class="{cls}">' + "".join(card(p) for p in posts) + "</div>"


def link_card(q, label=""):
    lab = f'<span class="lc-label">{esc(label)}</span>' if label else ""
    return (f'<a class="lc" href="{q["path"]}">{thumb(q, "lc-thumb", 300)}<span class="lc-b">{lab}'
            f'<span class="lc-t">{esc(q["title"])}</span><span class="lc-d">{esc(q["description"][:70])}…</span>'
            f'<span class="lc-more">この記事を読む →</span></span></a>')


def aff_links(prod):
    a = SITE["aff"]
    kw = prod.get("keyword") or prod["name"]
    q = quote(kw)
    amazon = prod.get("amazon_url") or (f"https://www.amazon.co.jp/s?k={q}" + (f"&tag={quote(a['amazon_tag'])}" if a["amazon_tag"] else ""))
    rs = f"https://search.rakuten.co.jp/search/mall/{q}/"
    rakuten = prod.get("rakuten_url") or (f"https://hb.afl.rakuten.co.jp/hgc/{a['rakuten_id']}/?pc={quote(rs, safe='')}&m={quote(rs, safe='')}" if a["rakuten_id"] else rs)
    ys = f"https://shopping.yahoo.co.jp/search?p={q}"
    yahoo = (f"https://ck.jp.ap.valuecommerce.com/servlet/referral?sid={a['vc_sid']}&pid={a['vc_pid']}&vc_url={quote(ys, safe='')}"
             if a["vc_sid"] and a["vc_pid"] else ys)
    return amazon, rakuten, yahoo


def prod_obj(name):
    """写真が無い商品の絵を、名前から選ぶ。"""
    for k, o in (("モニター", "monitor"), ("ディスプレイ", "monitor"), ("パッド", "pad"), ("キーボード", "keyboard"), ("ヘッド", "headset"), ("イヤホン", "headset"), ("アンプ", "mixamp"), ("DAC", "mixamp"), ("マウス", "mouse"), ("レシーバー", "mouse"), ("LAN", "router"), ("ルーター", "router"), ("ケーブル", "router"), ("タップ", "router")):
        if k in name:
            return o
    return "chip"


def product_box(prod):
    amazon, rakuten, yahoo = aff_links(prod)
    rel = 'rel="sponsored nofollow noopener" target="_blank"'
    img = (f'<div class="prod-img"><img src="{esc(prod["image"])}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>'
           if prod.get("image") else f'<div class="prod-img prod-noimg">{illus.tool_art(prod_obj(prod["name"]))}</div>')
    return (f'<div class="prod"><span class="prod-pr">PR</span>{img}<div class="prod-body">'
            f'<p class="prod-name">{esc(prod["name"])}</p>'
            + (f'<p class="prod-note">{esc(prod["note"])}</p>' if prod.get("note") else "") +
            f'<div class="prod-btns"><a class="pb pb-amazon" href="{esc(amazon)}" {rel}>Amazon</a>'
            f'<a class="pb pb-rakuten" href="{esc(rakuten)}" {rel}>楽天市場</a>'
            f'<a class="pb pb-yahoo" href="{esc(yahoo)}" {rel}>Yahoo!ショッピング</a></div></div></div>')



def embed(url):
    yt = re.search(r"(?:youtube\.com/watch\?v=|youtu\.be/)([\w-]{11})", url)
    if yt:
        v = yt.group(1)
        return f'<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/{v}" title="YouTube" loading="lazy" allowfullscreen></iframe></div>'
    host = re.sub(r"^https?://(www\.)?", "", url).split("/")[0]
    if host in ("twitter.com", "x.com"):
        return (f'<blockquote class="twitter-tweet" data-dnt="true"><a href="{esc(url)}">{esc(url)}</a></blockquote>')
    return f'<p class="ext"><a href="{esc(url)}" rel="noopener" target="_blank">{esc(url)}</a></p>'


def nest(md):
    """番号つきの項目の下に2〜3文字下げで書かれた箇条書きを、入れ子として読めるように4文字下げにそろえる。"""
    out, code = [], False
    for ln in md.split("\n"):
        if ln.lstrip().startswith("```"):
            code = not code
        out.append("    " + ln.lstrip() if not code and re.match(r"^ {2,3}(?:[-*]|\d+\.) ", ln) else ln)
    return "\n".join(out)


SC_TITLES = {"attention": "注意", "question": "Q", "answer": "A", "memo": "メモ", "talk": "", "box": ""}


def render_body(md, ctx, by_id, posts):
    """記事の Markdown を HTML にする。{{product}} {{card}} などの部品と :::box などの囲みをここで作る。"""
    ph = []

    def keep(h):
        ph.append(h)
        return f"\n\nZZPH{len(ph) - 1}ZZ\n\n"

    used = set()

    def sub(mm):
        kind, arg = mm.group(1), (mm.group(2) or "").strip()
        if kind == "product":
            n = int(arg)
            if n < len(ctx["products"]):
                used.add(n)
                return keep(product_box(ctx["products"][n]))
            return ""
        if kind == "card":
            pid, _, label = arg.partition(" ")
            q = by_id.get(int(pid)) if pid.isdigit() else None
            return keep(link_card(q, label.strip())) if q else ""
        if kind == "button":
            url, _, t = arg.partition(" ")
            ext = url.startswith("http")
            return keep(f'<p class="btn-wrap"><a class="btn" href="{esc(url)}"{" rel=\"noopener\" target=\"_blank\"" if ext else ""}>{esc(t or url)}<span>→</span></a></p>')
        if kind == "list":
            what, _, slug = arg.partition(" ")
            key = "categories" if what == "cat" else "tags"
            hits = [q for q in posts if (slug in q[key] if key == "categories" else any(tag_slug(t) == slug for t in q[key]))
                    and q.get("id") != ctx.get("id")][:9]
            return keep('<div class="mini-grid">' + "".join(link_card(q) for q in hits) + "</div>") if hits else ""
        if kind == "embed":
            return keep(embed(arg))
        return mm.group(0)

    md = re.sub(r"\{\{partners\}\}", lambda m: keep(partners_box()), md)
    md = re.sub(r"\{\{(product|card|button|list|embed)(?:\s+([^}]*))?\}\}", sub, md)

    # 文のすぐ下から始まる箇条書きも、一覧として読めるように1行あける(囲みの中を含む)
    md = re.sub(r"(?m)^(?![-*>|#\s]|\d+\.|:::|\{\{)(.+)\n(?=- \S)", r"\1\n\n", md)
    # :::box タイトル … ::: の囲み
    def box(mm):
        kind, title, inner = mm.group(1), (mm.group(2) or "").strip(), mm.group(3)
        title = title or SC_TITLES.get(kind, "")
        t = f'<p class="sc-title">{esc(title)}</p>\n' if title else ""
        return f'\n<div class="sc sc-{kind}" markdown="1">\n{t}\n{inner}\n</div>\n'
    md = re.sub(r"(?ms)^:::(box|talk|memo|attention|question|answer)[ \t]*([^\n]*)\n(.*?)^:::[ \t]*$", box, md)

    md = nest(md)
    h = markdown.markdown(md, extensions=["extra", "md_in_html", "toc", "sane_lists"],
                          extension_configs={"toc": {"slugify": lambda v, s: "h-" + hashlib.md5(v.encode()).hexdigest()[:6]}})
    # 使われなかった商品は、最後の見出しの前にまとめて入れる
    rest = [product_box(pr) for i, pr in enumerate(ctx["products"]) if i not in used]
    if rest:
        block = "".join(rest)
        idx = h.rfind("<h2")
        h = h[:idx] + block + h[idx:] if idx > 0 else h + block
    h = re.sub(r"<p>ZZPH(\d+)ZZ</p>", lambda m: ph[int(m.group(1))], h)
    h = re.sub(r"ZZPH(\d+)ZZ", lambda m: ph[int(m.group(1))], h)
    # 表は横スクロールできる枠に入れる。画像は遅延読み込み
    h = ui.tables(h)
    h = re.sub(r'<table( class="[^"]*")?>', r'<div class="tbl"><table\1>', h).replace("</table>", "</table></div>")
    h = re.sub(r'<img (?![^>]*loading=)', '<img loading="lazy" decoding="async" ', h)
    h = re.sub(r'(<img [^>]*src=")(/wp-content/[^"]+)"', lambda m: m.group(1) + webp(m.group(2)) + '"', h)
    h = re.sub(r'<img (?![^>]*(?:width|height)=)[^>]*src="(/[^"?]+)[^>]*>', size_img, h)
    # 図解(fig-*.svg)は枠に入れる。スマホでは字が読める大きさのまま横に動かして読む(FIG_JS)
    h = re.sub(r'<p>(<img [^>]*src="[^"]*/fig-[^"/]*\.svg"[^>]*>)</p>', r'<figure class="fig"><div class="fig-w" tabindex="0" role="group" aria-label="図(横に動かせます)">\1</div><figcaption class="fig-hint"><span aria-hidden="true">横に動かせます</span><button type="button" class="fig-b" aria-pressed="false">全体を1画面で見る</button></figcaption></figure>', h)
    # 画面写真は、押すと大きく開く
    h = re.sub(r'<p>(<img [^>]*?src="(/wp-content/[^"]+\.(?:png|jpe?g|webp))"[^>]*>)</p>', r'<p class="zi"><a href="\2" target="_blank" rel="noopener" aria-label="画像を大きく開く">\1</a></p>', h)
    # 外部リンクは新しいタブ
    h = re.sub(r'<a href="(https?://(?!aim\.u-aim\.com)[^"]+)">', r'<a href="\1" rel="noopener" target="_blank">', h)
    return h


_SIZE = {}


def img_size(path):
    """画像の縦横(png / jpg / gif / webp / svg)。読めないときは None。追加の部品は使わない。"""
    if path not in _SIZE:
        r = None
        try:
            b = open(os.path.join(ROOT, unquote(path).lstrip("/")), "rb").read()
            if b[:8] == b"\x89PNG\r\n\x1a\n":
                r = (int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big"))
            elif b[:3] == b"GIF":
                r = (int.from_bytes(b[6:8], "little"), int.from_bytes(b[8:10], "little"))
            elif b[:4] == b"RIFF" and b[8:12] == b"WEBP":
                if b[12:16] == b"VP8X":
                    r = (1 + int.from_bytes(b[24:27], "little"), 1 + int.from_bytes(b[27:30], "little"))
                elif b[12:16] == b"VP8L":
                    v = int.from_bytes(b[21:25], "little")
                    r = ((v & 0x3FFF) + 1, (v >> 14 & 0x3FFF) + 1)
                else:
                    r = (int.from_bytes(b[26:28], "little") & 0x3FFF, int.from_bytes(b[28:30], "little") & 0x3FFF)
            elif b[:2] == b"\xff\xd8":
                i = 2
                while i < len(b) - 9:
                    if b[i] != 0xFF:
                        i += 1
                        continue
                    m = b[i + 1]
                    if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC):
                        r = (int.from_bytes(b[i + 7:i + 9], "big"), int.from_bytes(b[i + 5:i + 7], "big"))
                        break
                    i += 2 if m == 0xFF or 0xD0 <= m <= 0xD9 else 2 + int.from_bytes(b[i + 2:i + 4], "big")
            elif b"<svg" in b[:600]:
                m = re.search(rb'viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"', b[:1500])
                r = (round(float(m[1])), round(float(m[2]))) if m else None
        except (OSError, ValueError):
            r = None
        _SIZE[path] = r if r and min(r) > 0 else None
    return _SIZE[path]


def size_img(m):
    """本文の画像に縦横を書いておく(読み込む前から高さが決まり、目次で飛んだ先がずれない)。"""
    z = img_size(m.group(1))
    return m.group(0).replace("<img ", f'<img width="{z[0]}" height="{z[1]}" ', 1) if z else m.group(0)


def title_html(t):
    """記事の大見出し。「｜」で区切った後ろは次の行から始め、Chill・Boost のような語は途中で折り返さない。"""
    parts = re.split(r"(?<=[｜|])", t)
    def seg(x):
        x = esc(x).replace("｜", "\u2060｜")   # 「｜」だけが次の行の頭に来ないように
        x = re.sub(r"([A-Za-z]{2,}) (?=\d{1,2}(?![\d]))", "\\1\u00a0", x)   # 「ULMB 2」のような名前は途中で折り返さない
        return re.sub(r"[A-Za-z0-9][A-Za-z0-9.+\-\u00a0]*(?:・[A-Za-z0-9][A-Za-z0-9.+\-]*)+", lambda m: f'<span class="nw">{m.group(0)}</span>', x)
    if len(parts) == 1:
        return seg(t)
    return "".join(f'<span class="tseg">{seg(x)}</span>' for x in parts)


_FIGS = None


def frame_fig(svg, key, name, src):
    """図の題と注記を絵の外(HTML の字)に出し、余白を切る。左右に分かれた図は、スマホで縦に積む(data/figs.json。tools/figsplit.js で作る。無い図は題だけ外に出す)。"""
    global _FIGS
    if _FIGS is None:
        f = os.path.join(ROOT, "data", "figs.json")
        _FIGS = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
    m = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg)
    mob = phone_fig(src, key, svg)
    c = _FIGS.get(name) or {}
    for a, b in c.get("sw") or []:   # 縦に積むと「左・右」がずれる言葉は、スマホだけ言いかえる
        svg = svg.replace(a, f"@@{a}@/{b}@@")
    texts = [(float(re.search(r'\by="([\d.]+)"', t).group(1)), float(re.search(r'\bx="([\d.]+)"', t).group(1)), t, re.sub(r"<[^>]+>", "", t).strip())
             for t in re.findall(r"<text\b[^>]*>.*?</text>", svg, re.S) if re.search(r'\by="[\d.]+"', t) and re.search(r'\bx="[\d.]+"', t)]
    k = next((t for t in texts if t[3].startswith("FIG.")), None)
    if not m or not k:
        return f'<div class="fig-svg" data-src="{esc(src)}">{svg}</div>{mob}'
    W, H = float(m.group(1)), float(m.group(2))
    top = [t for t in texts if t[0] <= 101 and t[1] < 70]
    if not 2 <= len(top) <= 3:
        return f'<div class="fig-svg" data-src="{esc(src)}">{svg}</div>{mob}'
    y0 = max(t[0] for t in top) + 12
    side = [t for t in texts if t[0] <= y0 and t not in top and "図は" in t[3]]
    bot = c.get("b", H - 14) + 10
    notes = sorted(t for t in texts if t[0] > bot) if c.get("n") else []
    for t in top + side + notes:
        svg = svg.replace(t[2], "", 1)
    x0, x1 = c.get("x", [0, W])
    x0, x1 = max(0, x0 - 10), min(W, x1 + 10)
    svg = svg.replace(m.group(0), f'viewBox="{x0:g} {y0:g} {x1 - x0:g} {bot - y0:g}"', 1)
    kick = re.sub(r"^FIG\.0*(\d+)\s*[—–-]*\s*", r"図\1 ", k[3])
    if re.fullmatch(r"図\d+ [\x20-\x7e]+", kick) and not re.search(r"[a-z]", kick):   # 英語だけの飾りの名前は出さない
        kick = kick.split(" ")[0]
    ttl = " ".join(t[3] for t in top if t is not k)
    cap = f'<p class="fig-t"><small>{kick}</small><b>{ttl}</b></p>'
    nt = "".join(f"<span>{t[3]}</span>" for t in side + notes)
    nt = f'<p class="fig-n">{nt}</p>' if nt else ""
    stack = mob
    if c.get("p") and not mob:
        i, j = svg.index(">") + 1, svg.rindex("</svg>")
        svg = svg[:i] + f'<g id="{key}-all">' + svg[i:j] + "</g>" + svg[j:]
        stack = '<div class="fig-s" aria-hidden="true">' + "".join(
            f'<svg viewBox="{max(0, a - 10):g} {y0:g} {b - a + 14:g} {bot - y0:g}"><use href="#{key}-all"/></svg>' for a, b in c["p"]) + "</div>"
    out = f'{cap}<div class="fig-svg" data-src="{esc(src)}">{svg}</div>{stack}{nt}'
    return re.sub(r"@@(.*?)@/(.*?)@@", r'<span class="f-pc">\1</span><span class="f-sp">\2</span>', out)


def phone_fig(src, key, svg):
    """スマホ用の縦長の図(同じ名前に -m を付けた SVG)があれば、広い画面用の図のあとに置く。"""
    f = os.path.join(ROOT, src.lstrip("/")[:-4] + "-m.svg")
    if not os.path.exists(f):
        return ""
    s = open(f, encoding="utf-8").read().strip()
    if re.search(r"<script|\son[a-z]+\s*=|<foreignObject", s, re.I):
        return ""
    s = re.sub(r'\bid="([^"]+)"', lambda x: f'id="{key}m-{x.group(1)}"', s)
    s = re.sub(r'url\(#([^)]+)\)', lambda x: f'url(#{key}m-{x.group(1)})', s)
    s = re.sub(r'\shref="#([^"]+)"', lambda x: f' href="#{key}m-{x.group(1)}"', s)
    al = re.search(r'aria-label="[^"]*"', svg)
    return '<div class="fig-s fig-m">' + s.replace("<svg ", f'<svg role="img" {al.group(0) if al else ""} ', 1) + "</div>"


def inline_figs(h, pid):
    """本文の図(サイト内の SVG)を img ではなく埋め込みにして、本文・見出しと同じ字体で描く。"""
    def sub(m):
        src = m.group(2)
        path = os.path.join(ROOT, src.lstrip("/"))
        if not (src.startswith("/wp-content/") and src.endswith(".svg") and os.path.exists(path)):
            return m.group(0)
        svg = open(path, encoding="utf-8").read()
        svg = re.sub(r"<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--.*?-->", "", svg, flags=re.S).strip()
        if re.search(r"<script|on[a-z]+\s*=|<foreignObject", svg, re.I):
            return m.group(0)
        key = re.sub(r"\W", "", os.path.basename(src)[:-4])
        svg = re.sub(r'\bid="([^"]+)"', lambda x: f'id="{key}-{x.group(1)}"', svg)
        svg = re.sub(r'url\(#([^)]+)\)', lambda x: f'url(#{key}-{x.group(1)})', svg)
        svg = re.sub(r'href="#([^"]+)"', lambda x: f'href="#{key}-{x.group(1)}"', svg)
        alt = m.group(1)
        svg = svg.replace("<svg ", f'<svg role="img" aria-label="{alt}" ', 1)
        return frame_fig(svg, key, os.path.basename(src)[:-4], src)
    h = re.sub(r'<img [^>]*?alt="([^"]*)" src="([^"]+\.svg)"\s*/?>', sub, h)

    def lift(m):   # 題は絵の上、注記は絵の下(横に動く枠の外)へ
        w, cap, rest = m.group(1), m.group(2) or "", m.group(3)
        n = re.search(r'<p class="fig-n">.*?</p>', rest, re.S)
        nt = n.group(0) if n else ""
        return f'<figure class="fig{" fig-stk" if 'class="fig-s' in rest else ""}">{cap}{w}{rest.replace(nt, "") if nt else rest}</div>{nt}<figcaption'
    return re.sub(r'<figure class="fig">(<div class="fig-w"[^>]*>)(<p class="fig-t">.*?</p>)?(.*?)</div><figcaption', lift, h, flags=re.S)


def toc(h):
    items = re.findall(r'<h([23]) id="([^"]+)">(.*?)</h\1>', h)
    if sum(1 for lv, _, _ in items if lv == "2") < 3:
        return ""
    li = "".join(f'<li class="toc-{lv}"><a href="#{i}">{re.sub(r"<[^>]+>", "", t)}</a></li>' for lv, i, t in items)
    return f'<details class="toc" open><summary>目次</summary><ol>{li}</ol></details>'


# ---------- ページの枠 ----------
CSS_V = hashlib.md5(open(os.path.join(ROOT, "assets", "style.css"), "rb").read()).hexdigest()[:8]


ACTIVE = set(SECTIONS)   # 記事が1本以上あるセクション(build で決まる)

# AIM UNIVERSITY のツール(app.u-aim.com)。記事の最後に必ず案内し、関係の深い記事では本文の中でも案内する
TOOLS = [
    dict(key="turn", name="振り向き計算・感度変換", en="SENSITIVITY", url="/app/aim-turn/", page="aim-turn", title="振り向き計算・感度変換ツール｜VALORANT・CS2・Apex・Marvel Rivalsの感度をcm/360で換算", lead="マウスを何cm動かすと1周回るか(cm/360)を計算し、ゲームやDPIが変わっても同じ振り向きになる感度に変換します。15のゲームとエイム練習ソフト2つに対応、入れた値はこのブラウザに保存されます。", obj="crosshair", color="#FF9BC2",
         desc="DPI とゲーム内感度から振り向き(cm/360)と eDPI を計算。VALORANT・CS2・Apex・OW2・Marvel Rivals・フォートナイト・R6S・Deadlock・Aimlabs など17タイトルの間で、同じ振り向きになる感度に変換。DPI を変えるときの感度や、測った距離から実際の DPI もわかります。",
         words=["感度", "振り向き", "cm/360", "eDPI", "DPI", "センシ", "ローセンシ", "ハイセンシ", "加速"]),
    dict(key="mouse", name="マウス診断", en="MOUSE CHECK", url="/app/mouse/", page="mouse",
         title="マウス診断｜チャタリング・ドラッグ切れ・ホイール・ポーリングレート・DPI実測をブラウザで",
         lead="そのマウス、故障か、設定か。二重クリック、ドラッグ切れ、ホイールの逆回転、ポーリングレート、カーソルの飛び、実際の DPI を約3分で調べ、結果を1枚の診断書にまとめます。", obj="mouse", color="#8CCBFF",
         desc="マウスの故障をブラウザだけで無料診断。チャタリング(二重クリック)、ドラッグ切れ、ホイールの逆回転、ポーリングレート(8000Hz対応)、カーソルの飛び、DPIの実測と、症状ごとの直しかた・メーカー保証の期間まで。",
         words=["マウス", "ポーリングレート", "チャタリング", "クリック", "ソール", "センサー", "ワイヤレス", "持ち方"]),
    dict(key="hz", name="Hz 比較(リフレッシュレート)", en="REFRESH RATE", url="/app/hz/", page="hz", obj="frames", color="",
         title="リフレッシュレート比較(60Hz・144Hz・240Hz・360Hzの違い)",
         lead="同じ速さで動く的を 60Hz から 360Hz まで並べて、見え方の違いを目で確かめられます。お使いのモニターの Hz も自動で測ります。",
         desc="60Hz・144Hz・240Hz・360Hz の動きの違いを並べて見比べ。お使いのモニターの Hz を自動で測り、1コマの時間や2つの Hz の差も計算します。",
         words=["Hz", "リフレッシュレート", "モニター", "fps", "144", "240", "360", "G-SYNC", "垂直同期"]),
    dict(key="pc", name="CPU・GPU 性能表と相性チェック", en="CPU × GPU", url="/app/pc/", page="pc", obj="chip", color="",
         title="CPU・GPU 性能表と相性チェック(ボトルネック・電源の目安)",
         lead="CPU とグラボを選ぶと、どちらが先に上限になるか(ボトルネック)、推定 fps、競技 FPS で狙える Hz、必要な電源の目安がわかります。GPU 48 種・CPU 30 種の性能表つき。",
         desc="CPU とグラボの組み合わせから、ボトルネック・推定 fps・競技 FPS で狙える Hz・電源容量の目安を表示。乗り換え候補と GPU・CPU の性能表も。",
         words=["CPU", "GPU", "グラボ", "グラフィックボード", "ボトルネック", "電源", "RTX", "Ryzen", "Core"]),
    dict(key="mc", name="マウス比較(手の大きさ・形・似たマウス)", h1='マウス比較<small class="mx-h1">手の大きさ・形・似たマウス</small>', en="MOUSE COMPARE", url="/app/mouse-compare/", page="mouse-compare", obj="mouse", color="",
         title="ゲーミングマウス比較｜手の大きさから探す・形を重ねる・似たマウス探し",
         lead="手の長さと持ち方から、合う大きさのマウスを約220機種の中から探せます。形を重ねて差をmmとgで読み、画面に実寸で出して、買う前に大きさを確かめられます。",
         desc="ゲーミングマウス約220機種の大きさ・形・重さを比較。手の長さと持ち方から合う候補を出し、上・横・後ろ・3Dで重ねて差をmmで表示。似た形で軽い・安いマウス探しと、画面への実寸表示もできる無料の診断です。",
         words=["マウス", "形", "サイズ", "大きさ", "かぶせ", "つかみ", "つまみ", "軽量", "持ち方"]),
    dict(key="at", name="エイムテスト", en="AIM TEST", url="/app/aim-test/", page="aim-test", obj="crosshair", color="",
         title="エイムテスト｜ゲームと同じ感度で測れる6種目(反応速度・フリック・トラッキング)",
         lead="反応速度・フリック・クリック精度・トラッキング・切り返し・切り替えの6種目を、ブラウザだけで測れます。VALORANTやCS2などと同じ感度でも狙えて、どこで時間を使っているかまで分かります。",
         desc="反応速度・フリック・クリック精度・トラッキング・切り返し・切り替えの6種目をブラウザで測定。VALORANT・CS2・Apexなどと同じ感度で狙え、弱点の内訳、伸びのグラフ、感度やマウスの比較まで無料で使えます。",
         words=["エイム", "反応速度", "トラッキング", "フリック", "練習", "上達", "Aim Lab", "KovaaK"]),
    dict(key="mcmp", name="モニター比較(見え方・Hz・つなぐ機器)", h1='モニター比較<small class="mn-h1">見え方・Hz・つなぐ機器で選ぶ</small>', en="MONITOR COMPARE", url="/app/monitor-compare/", page="monitor-compare", obj="monitor", color="",
         title="ゲーミングモニター比較｜敵の大きさとぼけを並べて見る・fpsと机から選ぶ",
         lead="同じ敵が、どの画面でどう見えるか。約@N@機種の大きさ・画素・Hzから見え方を計算して並べ、PCのfps、机の奥行き、PS5やSwitch 2との相性から候補を出します。",
         desc="ゲーミングモニター約@N@機種を比較。敵の頭が何mmに見えるか、動くとどれだけぼけるかを並べて表示し、PCのfps・机の奥行き・予算から候補を診断。PS5・Xbox・Switch 2 で出るHz、応答速度の表記の違い、有機ELの焼き付き保証もわかります。",
         words=["モニター", "Hz", "有機EL", "OLED", "応答速度", "WQHD", "インチ", "ゲーミングモニター", "残像"]),
    dict(key="mon", name="モニター診断", en="MONITOR CHECK", url="/app/monitor/", page="monitor", obj="monitor", color="",
         title="モニターテスト｜リフレッシュレート確認・フレームスキップ・残像・ドット抜けをブラウザで",
         lead="いまの画面が何 Hz で動いているか、フレーム落ちがないかをブラウザで測り、残像・オーバードライブ・フレームスキップ・ドット抜けを目で確かめられます。",
         desc="モニターのリフレッシュレートとフレーム落ちをブラウザで計測。残像・オーバードライブ・フレームスキップ・ドット抜けも確かめられる無料のモニター診断です。",
         words=["モニター", "リフレッシュレート", "Hz", "応答速度", "残像", "オーバードライブ", "フレーム", "ゲーミングモニター"]),
    dict(key="kb", name="キーボード診断", en="KEYBOARD CHECK", url="/app/keyboard/", page="keyboard", obj="keyboard", color="",
         title="キーボード診断(入力テスト・同時押し・チャタリング・連打)",
         lead="全部のキーが反応するか、同時に何キー押せるか(N キーロールオーバー)、チャタリングがないかをブラウザで確かめられます。",
         desc="キーボードの入力テスト。全キーの反応、同時押しの最大数(Nキーロールオーバー)、チャタリング、押していた時間、連打の速さをブラウザで確かめられます。",
         words=["キーボード", "同時押し", "ロールオーバー", "チャタリング", "ラピッドトリガー", "キー", "入力"]),
    dict(key="pad", name="マウスパッド比較・診断", en="MOUSEPAD", url="/app/pad/", page="pad", obj="pad", color="",
         title="マウスパッド比較・診断｜約120種類のスピード系・コントロール系から自分に合う1枚を探す",
         lead="いま使っているパッドや振り向き、机の大きさから、合う滑りとサイズの候補を出します。約120種類を公式の説明で並べ、3枚まで重ねて比べられます。",
         desc="約120種類のマウスパッドを、滑り・硬さ・素材・大きさで比較。いまのパッドより「もう少し滑る・止まる」1枚や、机に置いたときの大きさと180°振り向きの余裕もわかる無料の診断です。",
         words=["マウスパッド", "パッド", "滑り", "止め", "布", "ガラス", "Artisan", "コントロール", "スピード"]),
    dict(key="hs", name="ヘッドセット比較(つながる機械・重さ・電池)", h1='ヘッドセット比較<small class="hs-h1">つながる機械・重さ・電池でしぼる</small>', en="HEADSET COMPARE", url="/app/headset-compare/", page="headset-compare", obj="headset", color="",
         title="ゲーミングヘッドセット比較｜PS5・Switch 2・Xbox・PC、どれにつながるかで選ぶ",
         lead="使う機械を選ぶと、つながるヘッドセットだけが棚に残ります。重さ、電池、スマホの通話を一緒に聞けるかでしぼり、3台まで並べて比べられます。ゲーム用イヤホンも入れて@N@機種。",
         desc="ゲーミングヘッドセット・ゲーム用イヤホン@N@機種を比較。PC・PS5・Xbox・Switch・スマホのどれに、2.4GHz・Bluetooth・USB・3.5mmのどれでつながるかを公式情報で確かめ、重さ・電池・マイク・価格でしぼれる無料の比較表です。",
         words=["ヘッドセット", "ヘッドホン", "イヤホン", "サウンド", "マイク", "足音", "ボイスチャット", "密閉型", "開放型", "Bluetooth", "サラウンド"]),
    dict(key="kc", name="キーボード比較(ラピトリ・大きさ・配列)", h1='キーボード比較<small class="kx-h1">ラピッドトリガー・大きさ・日本語配列</small>', en="KEYBOARD COMPARE", url="/app/keyboard-compare/", page="keyboard-compare", obj="keyboard", color="",
         title="ゲーミングキーボード比較｜ラピッドトリガー・大きさ・日本語配列で選ぶ@N@機種",
         lead="ほしいキーと机の幅から、合うキーボードを@N@機種の中から探せます。マウスが何cm広く振れるか、作動点とラピッドトリガーで入力が何ms変わるかを、図で確かめて選べます。",
         desc="ゲーミングキーボード@N@機種を、横幅・ラピッドトリガー・作動点・日本語配列と英語配列・価格で比較。机でマウスを振れる幅を計算し、3台を同じ縮尺で並べ、キーの深さと入力の速さの違いを試せる無料の診断です。",
         words=["キーボード", "ラピッドトリガー", "磁気スイッチ", "アクチュエーション", "テンキーレス", "60%", "日本語配列", "英語配列", "SOCD"]),
    dict(key="mix", name="ミックスアンプ比較(配線図・対応機種)", h1='ミックスアンプ比較<small class="ma-h1">配線図つき・PS5 / Switch / Xbox / PC 対応表</small>', en="MIXAMP", url="/app/mixamp-compare/", page="mixamp-compare", obj="mixamp", color="",
         title="ミックスアンプ比較｜PS5・PS4・Switch・Xbox・PCのつなぎ方を配線図で(要らない場合も)",
         lead="遊ぶ機種とヘッドセット、話す相手を選ぶと、そもそも要るか、どれを、どのケーブルでつなぐかを配線図で出します。ミックスアンプとゲーム用DAC、ミキサー@N@機種の対応表つき。",
         desc="ミックスアンプ・ゲーム用DAC・ミキサー@N@機種を比較。PS5・PS4・Switch・Switch 2・Xbox・PCごとに、つなぎ方の配線図、要る変換器、使えなくなる機能、本体だけで済む方法を公式情報から無料で確かめられます。",
         words=["ミックスアンプ", "MixAmp", "DAC", "ボイスチャット", "ヘッドセット", "サウンド", "Discord", "マイク", "イコライザー", "足音"]),
]

# サイトとして推すラグ対策ツール(アフィリエイト)。記事・トップ・/lag/ に表示する
PARTNERS = [
    dict(key="gearup", name="GearUP Booster", url="https://aff.gearupglobal.com/product/download/0L7snzu52MgN", article=1474,
         catch="独自技術 AIR で、つながりやすい経路に自動で切り替え",
         points=["ゲームの通信だけを、条件の良い経路に乗せ替える", "PC・スマホに加えて、ルーター版でゲーム機にも", "対応3,000タイトル以上。無料体験あり"]),
    dict(key="exitlag", name="ExitLag", url="https://www.exitlag.com/refer/8616219", article=155,
         catch="複数の経路に同時に送って、パケットロスに強い",
         points=["遅延・ロス・揺らぎを見て経路を選ぶ(VPNではない)", "マルチパスで、1本の経路の取りこぼしを防ぐ", "3日間の無料体験(カード登録不要)"]),
]
PARTNER_ARTICLES = {155, 1474, 2763}
PARTNER_OF = {1474: "gearup", 2763: "gearup", 155: "exitlag"}
# ラグ対策シリーズ(この順で並べる。まだない記事は飛ばす)
LAG_SERIES = [1474, 155, 2763, 2777, 2778, 2779]


def offer_card(key, where="top"):
    """GearUP / ExitLag の記事で目立たせる、ひと目でわかる案内。"""
    pt = next(x for x in PARTNERS if x["key"] == key)
    other = next(x for x in PARTNERS if x["key"] != key)
    rel = 'rel="sponsored nofollow noopener" target="_blank"'
    pts = "".join(f"<li>{esc(x)}</li>" for x in pt["points"])
    head = "この記事のまとめ" if where == "top" else "まずは無料体験で、自分の回線で比べる"
    return (f'<aside class="offer offer-{key}"><div class="offer-top"><span class="offer-k">{head}</span><span class="partner-pr">PR</span></div>'
            f'<p class="offer-t">{esc(pt["name"])}</p><p class="offer-c">{esc(pt["catch"])}</p><ul class="offer-pts">{pts}</ul>'
            f'<div class="offer-btns"><a class="btn offer-go" href="{esc(pt["url"])}" {rel}>{esc(pt["name"])} を無料で試す<span>→</span></a>'
            f'<a class="offer-alt" href="/lag/">{esc(other["name"])} との違い →</a></div>'
            '<p class="offer-note">効果は回線や遊ぶサーバーによって違います。無料体験の間に、使う前と後の Ping とパケットロスを比べてから決めてください。</p></aside>')


def lag_series(by_id, current=None):
    items = [by_id[i] for i in LAG_SERIES if i in by_id]
    if not items:
        return ""
    pos = next((n for n, q in enumerate(items) if q["id"] == current), None)
    lis = "".join(f'<li{" class=now aria-current=true" if n == pos else ""}><a href="{q["path"]}" data-post="{q["id"]}"><i>{n + 1}</i><span>{esc(q["title"])}{"<em>いまここ</em>" if n == pos else ""}</span></a></li>' for n, q in enumerate(items))
    k = f"連載 {pos + 1}/{len(items)}本目" if pos is not None else f"連載 全{len(items)}本"
    nxt = f'<a class="ls-next" href="{items[pos + 1]["path"]}">次の回を読む →</a>' if pos is not None and pos + 1 < len(items) else ""
    if current is not None and pos is None:   # 連載の外の記事では、1行の案内だけにする
        return f'<p class="ls-one"><a href="{items[0]["path"]}"><small>連載 全{len(items)}本</small><b>ラグ・Ping の悩みを、順番に解決する →</b></a></p>'
    return (f'<aside class="lag-series"><p class="ls-k">{k}</p><p class="ls-h">ラグ・Ping の悩みを、順番に解決する</p>'
            f'<ol class="ls-list">{lis}</ol><div class="ls-ft">{nxt}<a class="ls-lead" href="/lag/">GearUP Booster と ExitLag の違いと選び方(PR) →</a></div></aside>')
LAG_WORDS = ["Ping", "ping", "ラグ", "パケットロス", "回線", "遅延", "サーバー"]


def partner_card(pt):
    rel = 'rel="sponsored nofollow noopener" target="_blank"'
    pts = "".join(f"<li>{esc(x)}</li>" for x in pt["points"])
    return (f'<div class="partner"><span class="partner-pr">PR</span><p class="partner-k">ラグ対策ツール</p>'
            f'<p class="partner-t">{esc(pt["name"])}</p><p class="partner-c">{esc(pt["catch"])}</p><ul>{pts}</ul>'
            f'<div class="partner-btns"><a class="btn partner-go" href="{esc(pt["url"])}" {rel}>無料体験を試す<span>→</span></a>'
            f'<a class="partner-more" href="/archives/{pt["article"]}/">詳しい解説</a></div></div>')


# 自社ソフト AIM TUNER の案内(記事・トップ・サイドバー)
TUNER = dict(article="/archives/2776/", dl="/dl/AIM-TUNER-setup.zip", buy="https://aimuniversity.gumroad.com/l/aim-tuner-pro", id=2776)


def no_self(h, path):
    """いま開いているページへ戻るだけのリンクを消す(/lag/ の案内の枠など)。"""
    return re.sub(r'<a [^>]*href="' + re.escape(path) + r'"[^>]*>.*?</a>', "", h, flags=re.S)


def tuner_dl(cls="btn"):
    """AIM TUNER のボタン。PC では押すと ZIP が落ちることを書く。スマホでは使えないので、説明の記事へ送る。"""
    f = os.path.join(ROOT, TUNER["dl"].lstrip("/"))
    mb = f'・{os.path.getsize(f) / 1048576:.1f}MB' if os.path.exists(f) else ""
    return (f'<a class="{cls} dl-pc" href="{TUNER["dl"]}">無料版をダウンロード<small>Windows{mb}</small><span aria-hidden="true">↓</span></a>'
            f'<a class="{cls} dl-sp" href="{TUNER["article"]}">Windows用ソフトの説明を見る<span aria-hidden="true">→</span></a>')


def tuner_box(title="PC の設定、まとめて確かめませんか"):
    return (f'<aside class="tuner-box"><div class="tuner-art">{illus.tool_art("monitor")}</div><div class="tuner-txt">'
            '<p class="tuner-k">AIM TUNER <span>AIM UNIVERSITY のソフト</span></p>'
            f'<p class="tuner-h">{esc(title)}</p>'
            '<p class="tuner-d">リフレッシュレート・メモリ速度・電源プラン・マウス加速など、ゲームに関わる Windows の設定を20項目まとめて診断。回線の遅延・揺れ・パケットロスも測れます。診断と回線テストは無料、変えた設定はいつでも元に戻せます。</p>'
            f'<div class="tuner-btns">{tuner_dl()}<a class="tuner-more" href="{TUNER["article"]}">AIM TUNER の詳しい説明</a></div>'
            '</div></aside>')


def partners_line():
    """回線の話ではない記事では、大きな枠の代わりに1行だけ案内する。"""
    return ('<aside class="pl-1"><span class="pl-pr">PR</span><p>ラグや Ping も気になる人へ: '
            + "・".join(f'<a href="{esc(pt["url"])}" rel="sponsored nofollow noopener" target="_blank">{esc(pt["name"])}</a>' for pt in PARTNERS)
            + '<a class="pl-m" href="/lag/">2つの違い →</a></p></aside>')


def partners_box(title="ラグ・Ping が気になるなら、経路を変えるツールを試す"):
    return (f'<aside class="partners-box"><p class="partners-h">{esc(title)}</p>'
            '<p class="partners-d">回線の速度は出ているのにラグがあるなら、原因はゲームサーバーまでの「通り道」かもしれません。'
            'どちらも無料体験で、使う前と後の Ping を比べられます。<a href="/lag/">2つの違いと選び方 →</a></p>'
            f'<div class="partners">{"".join(partner_card(pt) for pt in PARTNERS)}</div></aside>')


# データを確かめ終える(data/<dir>/READY ができる)まで、そのツールは出さない
_GATED = {"hs": "headsets", "mc": "mice", "kc": "keyboards", "mix": "mixamp", "pad": "pads", "mcmp": "monitors"}
TOOLS = [t for t in TOOLS if t["key"] not in _GATED or os.environ.get("PREVIEW_TOOLS")
         or os.path.exists(os.path.join(ROOT, "data", _GATED[t["key"]], "READY"))]


def tool_scores(text):
    return {t["key"]: sum(text.count(w) for w in t["words"]) for t in TOOLS}


def tool_card(t, big=False):
    art = illus.tool_art(t["obj"])
    return (f'<a class="tool{" tool-big" if big else ""}" href="{t["url"]}"><span class="tool-art">{art}</span>'
            f'<span class="tool-b"><span class="tool-k">FREE TOOL · {t["en"]}</span><span class="tool-t">{esc(t["name"])}</span>'
            f'<span class="tool-d">{esc(t["desc"])}</span><span class="tool-go">無料で使う →</span></span></a>')


TOOL_ONE = {"kc": "ラピトリ・横幅・配列で、合う1台を探す", "hs": "使う機械につながるヘッドセットだけを残す", "mix": "つなぎ方を配線図で。要らない場合も分かる", "turn": "ゲームが変わっても同じ振り向きにする", "mouse": "二重クリック・ポーリングレート・DPI の異常を診断",
            "hz": "60Hz と 240Hz の違いを目で見る", "pc": "CPU と GPU の相性・ボトルネックを確認", "mc": "手の大きさに合うマウスを約220機種から探す",
            "at": "ゲームと同じ感度で、エイムを6種目測定", "mon": "Hz・フレーム落ち・残像をチェック", "mcmp": "敵の見え方と Hz で、約300機種から選ぶ", "kb": "同時押し・チャタリング・入力をテスト",
            "pad": "自分に合う滑りと止めのパッドを診断"}
TOOL_FEATURED = ["mouse", "at"]


def tool_feature(t):
    demo = {"mouse": ("mouse", "ここでマウスを動かす", "入力/秒"), "at": ("aim", "的をクリック", "命中")}.get(t["key"])
    live = (f'<span class="tf-demo" data-demo="{demo[0]}" aria-hidden="true"><canvas></canvas>'
            f'<span class="tf-hud"><span class="tf-hud-k">{demo[2]}</span><b class="tf-hud-v">0</b><span class="tf-hud-s"></span></span>'
            f'<span class="tf-hint">{demo[1]}</span></span>') if demo else ""
    return (f'<a class="tf" href="{t["url"]}"><span class="tf-art">{illus.tool_art(t["obj"])}{live}</span><span class="tf-b">'
            f'<span class="tf-top"><span class="free">FREE</span><span class="tf-k">{t["en"]}</span></span>'
            f'<span class="tf-t">{esc(t["short"])}</span><span class="tf-d">{esc(TOOL_ONE.get(t["key"], ""))}</span>'
            '<span class="tf-go">いますぐ使う<span>→</span></span></span></a>')


def tool_tile(t):
    return (f'<a class="tt" href="{t["url"]}"><span class="tt-ico">{illus.tool_art(t["obj"])}</span>'
            f'<span class="tt-b"><span class="free">FREE</span><b>{esc(t["name"])}</b><span>{esc(TOOL_ONE.get(t["key"], ""))}</span></span>'
            '<span class="tt-go">OPEN</span></a>')


def tools_box(p, skip=None):
    """記事の話題に合う無料ツールだけを並べる。合うものがなければ出さない。"""
    keys = [k for k in ui.tools_for(p) if k != skip][:2]
    if not keys:
        return ""
    return ('<aside class="tools-box"><div class="tools-hd"><p class="tools-h">この記事と一緒に使える無料ツール</p><a class="tools-all" href="/app/">ツール一覧 →</a></div>'
            '<div class="tl-list">' + "".join(ui.tile(ui.tool(k)) for k in keys) + "</div></aside>")


def next_box(rel):
    """本文のすぐあとに置く「次に読む」。1本目を大きく、2本を添える。"""
    if not rel:
        return ""
    p = rel[0]
    one = (f'<a class="nx-1" href="{p["path"]}" data-post="{p["id"]}" data-sec="{p["section"]}">{thumb(p, "nx-th")}<span class="nx-b"><span class="nx-k">次に読む</span>'
           f'<span class="nx-t">{esc(p["title"])}</span><span class="nx-d">{esc(p["description"][:80])}…</span></span></a>')
    li = "".join(f'<li><a href="{q["path"]}" data-post="{q["id"]}">{esc(q["title"])}</a></li>' for q in rel[1:4])
    return f'<nav class="nx" aria-label="次に読む">{one}<ul>{li}</ul></nav>'


def logo():
    return ('<a class="logo" href="/" aria-label="AIM UNIVERSITY トップへ"><svg class="logo-mark" viewBox="0 0 40 40" aria-hidden="true">'
            f'<circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-width="2.4"/>'
            f'<path d="M20 3v9M20 28v9M3 20h9M28 20h9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'
            f'<circle cx="20" cy="20" r="3.2" fill="{illus.AC}"/></svg><span class="logo-t">AIM UNIVERSITY</span></a>')


CUR = {"path": "/", "sec": None}   # いま作っているページ(ナビの「いまここ」に使う)


def header():
    return ui.header(CUR, ACTIVE)


def footer():
    secs = "".join(f'<li><a href="/{k}/">{v[1]}</a></li>' for k, v in SECTIONS.items() if k in ACTIVE)
    x = f'<li><a href="{esc(SITE["x"])}" rel="noopener" target="_blank">X</a></li>' if SITE["x"] else ""
    tl = "".join(f'<div class="f-tl"><h2>{esc(g["name"])}</h2><ul>' + "".join(f'<li><a href="{ui.tool(k)["url"]}">{esc(ui.tool(k)["short"])}</a></li>' for k in g["tools"] if ui.tool(k)) + "</ul></div>" for g in ui.G["tool_groups"])
    return f"""<footer class="site"><div class="f-bg"><div class="in f-cta"><p>撃ち勝つ設定を、<em>今日から。</em></p><div class="f-go"><button class="btn f-find" type="button" data-find>サイトの中を探す<span>{ui.ic("search")}</span></button><a class="f-tr" href="/trouble/">困りごとから探す →</a></div></div><div class="in f-grid">
  <div class="f-about">{logo()}
    <p>{esc(SITE['tagline'])}</p></div>
  <div><h2>記事</h2><ul>{secs}<li><a href="/archives/">すべての記事</a></li><li><a href="/topics/">話題・ゲームから探す</a></li><li><a href="/saved/">あとで読む・履歴</a></li></ul></div>
  {tl}
  <div><h2>ガイド</h2><ul><li><a href="/aim/">PC設定大全</a></li><li><a href="/games/">FPSゲーム図鑑</a></li><li><a href="/archives/2776/">AIM TUNER</a></li><li><a href="/lag/">ラグ対策ツール(PR)</a></li></ul></div>
  <div><h2>サイトについて</h2><ul><li><a href="/contact/">お問い合わせ{"" if SITE["contact"] else "(準備中)"}</a></li><li><a href="/privacy/">プライバシーポリシー</a></li><li><a href="/feed.xml">RSS</a></li>{x}<li><a href="{esc(SITE['portal'])}">u-aim.com トップ</a></li><li><a href="https://spirit.u-aim.com/">Myon ミュオン</a></li></ul></div>
</div><div class="in"><span class="f-mark" aria-hidden="true"><i style="--i:0">A</i><i style="--i:1">I</i><i style="--i:2">M</i> <i style="--i:4">U</i><i style="--i:5">N</i><i style="--i:6">I</i><i style="--i:7">V</i><i style="--i:8">E</i><i style="--i:9">R</i><i style="--i:10">S</i><i style="--i:11">I</i><i style="--i:12">T</i><i style="--i:13">Y</i></span><p class="copy"><span>&copy; {datetime.now(JST).year} AIM UNIVERSITY</span></p></div></div></footer>"""


def page(title, body, desc="", path="/", og_type="website", image=None, extra_head="", sec=None):
    CUR["path"], CUR["sec"] = path, sec
    full = f"{title}｜{SITE['name']}" if title != SITE["name"] else f"{SITE['name']}｜{SITE['catch']}"
    url = SITE["url"] + quote(path)
    d = desc or SITE["tagline"]
    img = f'<meta property="og:image" content="{esc(SITE["url"] + quote(image))}">\n' if image else ""
    ga = (f'<script async src="https://www.googletagmanager.com/gtag/js?id={SITE["ga"]}"></script>'
          f"<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag('js',new Date());gtag('config','{SITE['ga']}');</script>\n") if SITE["ga"] else ""
    ads = (f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={SITE["adsense"]}" crossorigin="anonymous"></script>\n'
           if SITE["adsense"] else "")
    ver = f'<meta name="google-site-verification" content="{esc(SITE["site_verification"])}">\n' if SITE["site_verification"] else ""
    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(full)}</title>
<meta name="description" content="{esc(d)}">
{ver}<link rel="canonical" href="{esc(url)}">
<meta property="og:title" content="{esc(full)}">
<meta property="og:description" content="{esc(d)}">
<meta property="og:type" content="{og_type}">
<meta property="og:url" content="{esc(url)}">
<meta property="og:site_name" content="{SITE['name']}">
{img}<meta name="twitter:card" content="{'summary_large_image' if image else 'summary'}">
<meta name="theme-color" content="#0E0F12">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="{SITE['name']}" href="/feed.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Archivo:wght@800;900&family=JetBrains+Mono:wght@500&family=Noto+Sans+JP:wght@900&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link href="https://fonts.googleapis.com/css2?family=Archivo:wght@800;900&family=JetBrains+Mono:wght@500&family=Noto+Sans+JP:wght@900&display=swap" rel="stylesheet"></noscript>
<link rel="stylesheet" href="/assets/style.css?v={CSS_V}">
<link rel="stylesheet" href="/assets/ui.css?v={ui.UI_V}">
<script>document.documentElement.classList.add("jsok")</script>
{ga}{ads}{extra_head}</head>
<body>
{header()}
<main id="main">
{body}
</main>
{footer()}
{"" if path.startswith("/app/") and path != "/app/" else SITE_FX}
{ui.scripts()}
</body>
</html>
"""


def out_path(path):
    return os.path.join(ROOT, path.strip("/"), "index.html") if path.strip("/") else os.path.join(ROOT, "index.html")


def write(path, text):
    full = out_path(path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf-8").write(text)


# ---------- 各ページ ----------
def sec_head(kicker, title, more="", badge=""):
    m = f'<a class="more" href="{more[0]}">{more[1]} →</a>' if more else ""
    return f'<div class="sec-h">{badge}<div><p class="kick">{kicker}</p><h2><span class="ln"><span>{title}</span></span></h2></div>{m}</div>'


SITE_FX = """<script>
/* 数字を数え上げる・フッターの大きな文字を下からせり上げる */
(function(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('fx');
  var io=new IntersectionObserver(function(es){es.forEach(function(x){ if(!x.isIntersecting) return; io.unobserve(x.target); var el=x.target;
    if(el.classList.contains('f-mark')){ el.classList.add('on'); return; }
    var n=parseInt(el.textContent,10); if(!(n>1)) return; var t0=performance.now();
    (function f(t){ var k=Math.min(1,(t-t0)/900); el.textContent=Math.round(n*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(f); })(t0);
  })},{rootMargin:'0px 0px -6% 0px'});
  document.querySelectorAll('.f-mark').forEach(function(e){io.observe(e)});
})();
</script>"""


HOME_JS = """<script>
(function(){
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');
  /* スクロールで、カードや見出しをふわっと出す(最初の画面に入っているものは、すぐ表示) */
  var els=document.querySelectorAll('main .sec-h, main .card, main .crow, main .partner, main .tf, main .guide, main .tb-txt, main .tb-shot');
  els.forEach(function(e){ e.classList.add('rv'); if(e.getBoundingClientRect().top<innerHeight) e.classList.add('shown','now'); });
  if('IntersectionObserver' in window && !reduce){
    var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add('shown');io.unobserve(x.target);}})},{rootMargin:'0px 0px 12% 0px'});
    els.forEach(function(e){ if(!e.classList.contains('shown')) io.observe(e); });
  } else els.forEach(function(e){e.classList.add('shown')});
  /* 無料ツールのカード: マウスの位置に光を寄せる */
  document.querySelectorAll('.tf').forEach(function(c){c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')})});
  /* 目玉ツールのカードで、その場で試せる小さな計器(マウスで見ているときだけ) */
  if(matchMedia('(hover:hover) and (pointer:fine)').matches) document.querySelectorAll('.tf-demo').forEach(function(box){
    var cv=box.querySelector('canvas'), cx=cv.getContext('2d'), v=box.querySelector('.tf-hud-v'), sub=box.querySelector('.tf-hud-s'), kind=box.dataset.demo, W=0, H=0, dpr=1, raf=0;
    box.parentNode.classList.add('live');
    function size(){ var r=box.getBoundingClientRect(); dpr=Math.min(2,devicePixelRatio||1); W=r.width; H=r.height; cv.width=W*dpr; cv.height=H*dpr; cx.setTransform(dpr,0,0,dpr,0,0); draw(performance.now()); }
    var pts=[], stamps=[], tg={x:.6,y:.45,t:performance.now()}, hits=0, sum=0, miss=0;
    function spawn(){ tg={x:.15+Math.random()*.7, y:.2+Math.random()*.6, t:performance.now()}; }
    function draw(now){
      cx.clearRect(0,0,W,H);
      cx.strokeStyle='rgba(255,255,255,.06)'; cx.lineWidth=1;
      for(var gx=W%24/2; gx<W; gx+=24){ cx.beginPath(); cx.moveTo(gx,0); cx.lineTo(gx,H); cx.stroke(); }
      for(var gy=H%24/2; gy<H; gy+=24){ cx.beginPath(); cx.moveTo(0,gy); cx.lineTo(W,gy); cx.stroke(); }
      if(kind==='mouse'){
        pts=pts.filter(function(p){return now-p.t<700});
        for(var i=1;i<pts.length;i++){ var a=1-(now-pts[i].t)/700; cx.strokeStyle='rgba(255,90,31,'+(a*.55)+')'; cx.lineWidth=1.5; cx.beginPath(); cx.moveTo(pts[i-1].x,pts[i-1].y); cx.lineTo(pts[i].x,pts[i].y); cx.stroke();
          cx.fillStyle='rgba(255,255,255,'+a+')'; cx.fillRect(pts[i].x-1.5,pts[i].y-1.5,3,3); }
        stamps=stamps.filter(function(t){return now-t<1000}); v.textContent=stamps.length;
        return pts.length>1||stamps.length>0;
      } else {
        var px=tg.x*W, py=tg.y*H, age=(now-tg.t)/1000, R=Math.min(W,H)*.085*(1+.06*Math.sin(age*6));
        cx.strokeStyle='#FF5A1F'; cx.lineWidth=1.5; [1,.62].forEach(function(k){ cx.beginPath(); cx.arc(px,py,R*k,0,7); cx.stroke(); });
        cx.fillStyle='#FF5A1F'; cx.beginPath(); cx.arc(px,py,R*.22,0,7); cx.fill();
        cx.strokeStyle='rgba(255,255,255,.5)'; cx.beginPath(); cx.moveTo(px-R*1.5,py); cx.lineTo(px-R*1.15,py); cx.moveTo(px+R*1.15,py); cx.lineTo(px+R*1.5,py); cx.moveTo(px,py-R*1.5); cx.lineTo(px,py-R*1.15); cx.moveTo(px,py+R*1.15); cx.lineTo(px,py+R*1.5); cx.stroke();
        return true;
      }
    }
    function loop(t){ raf=draw(t)?requestAnimationFrame(loop):0; }
    function kick(){ if(!raf) raf=requestAnimationFrame(loop); }
    new ResizeObserver(size).observe(box);
    var vis=false; new IntersectionObserver(function(e){ vis=e[0].isIntersecting; if(vis&&kind==='aim') kick(); else if(!vis&&raf){ cancelAnimationFrame(raf); raf=0; } }).observe(box);
    if(kind==='mouse') box.addEventListener('pointermove',function(e){ var r=box.getBoundingClientRect(), list=e.getCoalescedEvents?e.getCoalescedEvents():[e]; if(!list.length) list=[e];
      list.forEach(function(q){ pts.push({x:q.clientX-r.left,y:q.clientY-r.top,t:performance.now()}); stamps.push(performance.now()); }); sub.textContent='1秒あたりの入力'; kick(); });
    else {
      box.addEventListener('pointerdown',function(e){ var r=box.getBoundingClientRect(), dx=e.clientX-r.left-tg.x*W, dy=e.clientY-r.top-tg.y*H, R=Math.min(W,H)*.1;
        if(dx*dx+dy*dy<=R*R){ hits++; sum+=performance.now()-tg.t; v.textContent=hits; sub.textContent='平均 '+Math.round(sum/hits)+'ms'+(miss?' · MISS '+miss:''); spawn(); }
        else { miss++; sub.textContent=(hits?'平均 '+Math.round(sum/hits)+'ms · ':'')+'MISS '+miss; } kick(); });
    }
    box.addEventListener('click',function(e){ e.preventDefault(); e.stopPropagation(); });
  });
})();
</script>"""

def home(posts):
    act = [(k, v) for k, v in SECTIONS.items() if k in ACTIVE]
    cnt = {k: sum(1 for p in posts if p["section"] == k) for k, _ in act}
    hero = f"""<section class="hx" aria-labelledby="hx-h"><div class="hx-grid" aria-hidden="true"></div><div class="hx-glow" aria-hidden="true"></div>
<div class="in hx-in">
  <div class="hx-hd"><h1 class="hx-t" id="hx-h"><span>撃ち勝つ環境は、</span><span><em>設定</em>で作る。</span></h1><p class="hx-d">FPSのための、PC設定・回線・デバイスの教科書。<br>記事{len(posts)}本と、無料ツール{len(TOOLS)}個。</p></div>
  <button class="big-find" type="button" data-find>{ui.ic("search")}<span>言葉で探す<small>例: Ping、hidusbf、Viper V3 Pro</small></span><kbd aria-hidden="true">/</kbd></button>
  <nav class="fyl" id="foryou" aria-label="前回の続き" hidden></nav>
  {ui.lanes(posts)}
</div></section>"""
    feat = [t for t in TOOLS if t["key"] in TOOL_FEATURED]
    tools = (f'<section class="band band-paper" id="tools"><div class="in">{sec_head("FREE TOOLS", "ブラウザで測る・計算する", ("/app/", f"無料ツール{len(TOOLS)}個の一覧"))}'
             '<p class="sec-d">登録もインストールもいりません。故障か設定ミスかを、いま使っている機械で確かめられます。</p>'
             f'<div class="tf-row">{"".join(tool_feature(t) for t in feat)}</div><div class="tg-l tg-home">{ui.test_tiles(TOOL_FEATURED, True)}</div></div></section>')
    latest = (f'<section class="in sec" id="latest">{sec_head("LATEST", "新着記事", ("/archives/", f"すべての記事 {len(posts)}本"))}'
              f'<div class="lt">{card(posts[0], big=True)}<div class="lt-list">{"".join(card_row(q) for q in posts[1:5])}</div></div></section>')
    sx = "".join(f'<a class="s4" href="/{k}/" data-sec="{k}"><b>{v[1]}<small>{cnt[k]}本</small></b><span>{esc(v[2])}</span><i aria-hidden="true">→</i></a>' for k, v in act)
    secs = (f'<section class="in sec" id="sections">{sec_head("SECTIONS", "分野から読む", ("/topics/", "話題の索引"))}<div class="s4s">{sx}</div>'
            f'<a class="s4g" href="/aim/"><span class="s4g-a">{illus.guide_art()}</span><span class="s4g-b"><b>PC設定大全</b><span>63種類の設定を、効果の大きさ・難しさ・安全さで選べる図鑑。まず何から変えるか迷ったらここから。</span></span><i aria-hidden="true">→</i></a></section>')
    shot = "/wp-content/uploads/2026/12/aim-tuner-diagnose.png"
    tunersec = (f'<section class="band band-dark" id="tuner"><div class="in tb"><div class="tb-txt">'
                '<p class="tb-k">AIM TUNER <span>/ AIM UNIVERSITY のソフト</span></p>'
                '<h2>ゲームの前に、<br>PC の設定を<br>まとめて診断。</h2>'
                '<p class="tb-d">リフレッシュレート・メモリ速度・電源プラン・マウス加速など、ゲームに関わる Windows の設定を20項目まとめて診断。回線の遅延・揺れ・パケットロスも測れます。</p>'
                '<ul class="tb-pts"><li>ゲームに関わる Windows の設定を20項目</li><li>回線の遅延・揺れ・パケットロス</li><li>診断と回線テストは無料</li><li>変えた設定はいつでも元に戻せる</li></ul>'
                f'<div class="tb-btns">{tuner_dl()}<a class="tb-more" href="{TUNER["article"]}">AIM TUNER の詳しい説明</a></div></div>'
                f'<figure class="tb-shot"><div class="tb-win"><div class="tb-bar" aria-hidden="true"><i></i><i></i><i></i></div>'
                f'<img src="{webp(shot)}" alt="AIM TUNER の診断画面" width="1120" height="720" loading="lazy" decoding="async"></div>'
                '<figcaption>AIM TUNER — 診断の画面</figcaption></figure></div></section>')
    lagsec = (f'<section class="in sec" id="lag">{sec_head("LAG SOLUTION / PR", "ラグを減らすなら、経路を変える", ("/lag/", "2つの違いと選び方"))}'
              '<p class="sec-d">回線の速度は出ているのに Ping が高い・時間帯でラグが出るなら、ゲームサーバーまでの「通り道」を選び直すツールが効くことがあります。どちらも無料体験で、自分の回線で数字を比べられます。</p>'
              f'<div class="partners">{"".join(partner_card(pt) for pt in PARTNERS)}</div></section>')
    body = hero + latest + tools + secs + tunersec + lagsec
    ld = {"@context": "https://schema.org", "@type": "WebSite", "name": SITE["name"], "alternateName": ["aim.u-aim.com"], "url": SITE["url"] + "/"}
    html_ = page(SITE["name"], body, path="/", extra_head=f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>\n')
    write("/", html_.replace("</body>", HOME_JS + "\n</body>"))


# 図解(スマホのみ)。字が読める大きさのまま横に動かして読む。ボタンで全体を1画面に縮める
FIG_JS = """<script>document.querySelectorAll(".fig-b").forEach(function(b){b.addEventListener("click",function(){var f=b.closest(".fig"),o=f.classList.toggle("fit");b.setAttribute("aria-pressed",o);b.textContent=o?"字を大きく見る":"全体を1画面で見る"})});</script>"""


TOC_JS = """<script>
(function(){ /* サイドバーの目次で、いま読んでいる見出しに色を付ける */
  var links=[].slice.call(document.querySelectorAll('.sb-toc a')); if(!links.length) return;
  var hs=links.map(function(a){ return document.getElementById(a.getAttribute('href').slice(1)); }), now=-2, k=0;
  /* 小見出しは、いま読んでいる章のぶんだけ開く(目次が枠に収まるように) */
  var li=links.map(function(a){ return a.parentNode; }), ch=0, own=li.map(function(l){ if(l.className==='toc-2') ch++; return ch; });
  function f(){ k=0; var c=-1; hs.forEach(function(h,i){ if(h&&h.getBoundingClientRect().top<innerHeight*.3) c=i; }); if(c===now) return;
    if(links[now]) links[now].classList.remove('on'); now=c; var o=c<0?1:own[c]; li.forEach(function(l,i){ l.classList.toggle('fold',l.className.indexOf('toc-3')>=0&&own[i]!==o); }); var a=links[c]; if(!a) return; a.classList.add('on');
    var b=a.closest('.sb-toc'), r=a.getBoundingClientRect(), q=b.getBoundingClientRect(); if(r.bottom>q.bottom-34||r.top<q.top+40) b.scrollTop+=r.top-q.top-b.clientHeight/2; }
  addEventListener('scroll',function(){ if(!k){ k=1; requestAnimationFrame(f); } },{passive:true}); f();
})();
</script>"""


def sidebar(posts, p=None, toc_html="", hide_lag=False):
    """記事ページの右のサイドバー(PC): 目次を上に固定し、その下に AIM TUNER とラグ対策(PR)を小さく置く。
    関連記事・ツール・セクションは本文の下とナビにあるので、ここでは重ねて出さない。"""
    rel = 'rel="sponsored nofollow noopener" target="_blank"'
    d_tun = " dup" if p and p["section"] in ("pc", "fps", "device") else ""   # 本文の下にも同じ案内がある記事では、スマホで重ねて出さない
    d_lag = " dup" if p else ""
    tun = (f'<div class="sb sb-tuner{d_tun}"><p class="sb-h">AIM TUNER <span class="sb-own">自社ソフト</span></p>'
           '<p class="sb-lead">ゲームに関わる Windows の設定を、無料でまとめて診断</p>'
           f'{tuner_dl("btn sb-btn")}<a class="sb-more" href="{TUNER["article"]}">AIM TUNER とは</a></div>')
    lag = (f'<div class="sb sb-lag{d_lag}"><p class="sb-h">ラグ対策ツール <span class="sb-pr">PR</span></p>'
           + "".join(f'<a class="sb-partner" href="{esc(pt["url"])}" {rel}><b>{esc(pt["name"])}</b><span>{esc(pt["catch"])}</span><em>無料体験を試す →</em></a>' for pt in PARTNERS)
           + '<a class="sb-more" href="/lag/">2つの違いと選び方</a></div>')
    toc_s = toc_html.replace('<details class="toc" open>', '<details class="toc sb-toc" id="sbtoc" tabindex="-1" open>') if toc_html else ""
    show_tun = not (p and p["id"] == TUNER["id"])
    show_lag = not hide_lag and not (p and p["id"] in PARTNER_ARTICLES)
    return (f'<aside class="side" aria-label="サイドバー"><div class="sb-run"><div class="sb-sticky{" has-toc" if toc_s else ""}">{toc_s}'
            f'{tun if show_tun else ""}{lag if (show_lag and not (toc_s and show_tun)) else ""}</div></div>'
            f'{lag if (show_lag and toc_s and show_tun) else ""}</aside>')


PUBLISHER = {"@type": "Organization", "name": SITE["name"], "url": SITE["url"] + "/",
             "logo": {"@type": "ImageObject", "url": SITE["url"] + "/apple-touch-icon.png"}}


def ld_tag(ld):
    return f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>\n'


def crumb_ld(items):
    """パンくずの構造化データ。items は (名前, パス) の並び。"""
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE["url"] + quote(u)} for i, (n, u) in enumerate(items)]}


def plain(t):
    """Markdown や HTML の質問・答えを、構造化データ用の平文にする。"""
    t = re.sub(r"\{\{[^}]*\}\}", "", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"[*`#>]", "", t)
    t = re.sub(r"^\s*(?:[-+]|\d+\.)\s+", "", t, flags=re.M)
    return html.unescape(re.sub(r"\s+", " ", t)).strip()


def faq_ld(pairs):
    """よくある質問(:::question / :::answer)の構造化データ。2問以上あるときだけ作る。"""
    qa = [(plain(q), plain(a)) for q, a in pairs]
    qa = [(q, a) for q, a in qa if q and a]
    if len(qa) < 2:
        return None
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qa]}


TUNER_TOPICS = {"fps", "delay", "windows", "gpu", "parts"}   # AIM TUNER を記事の終わりで案内する話題(用語や選び方の記事には出さない)


def post_page(p, posts, by_id):
    h = render_body(p["_md"], p, by_id, posts)
    lag = sum(p["_md"].count(w) for w in LAG_WORDS)
    promo = p["id"] in PARTNER_OF   # まとめの前に、もう案内を入れたか(1つまでにする)
    if "{{partners}}" in p["_md"]:
        if p["section"] != "network" and not {"ping", "line"} & set(p["_topics"]):
            h = h.replace(partners_box(), partners_line())
        end_partner = ""   # 本文に案内があるので、重ねて出さない
        promo = True
    elif p["id"] not in PARTNER_ARTICLES and (p["section"] == "network" or lag >= 4):
        # 回線・ラグの記事では、まとめの前にラグ対策ツールを案内する
        idx = h.rfind("<h2")
        box = partners_box() if p["section"] == "network" or {"ping", "line"} & set(p["_topics"]) else partners_line()
        h = h[:idx] + box + h[idx:] if idx > 0 else h + box
        end_partner = ""
        promo = True
    elif p["id"] not in PARTNER_ARTICLES and "ping" in p["_topics"]:
        end_partner = partners_box("ラグ対策のおすすめツール")
    else:
        end_partner = ""
    offer_end = ""
    sticky = ""
    if p["id"] in PARTNER_OF:
        key = PARTNER_OF[p["id"]]
        i1 = h.find("<h2")
        h = h[:i1] + offer_card(key) + h[i1:] if i1 > 0 else offer_card(key) + h
        offer_end = offer_card(key, "end")
        pt = next(x for x in PARTNERS if x["key"] == key)
        sticky = (f'<div class="sticky-cta" id="stickyCta"><span class="partner-pr">PR</span><span class="sc-t">{esc(pt["name"])}<small>{esc(pt["catch"])}</small></span>'
                  f'<a class="btn" href="{esc(pt["url"])}" rel="sponsored nofollow noopener" target="_blank">無料で試す →</a><button type="button" class="sc-x" aria-label="この案内を閉じる">×</button></div>'
                  '<script>(function(){var s=document.getElementById("stickyCta");if(!s)return;var x=0;try{x=sessionStorage.getItem("uaim.sc")}catch(e){}s.querySelector(".sc-x").onclick=function(){x=1;s.classList.remove("on");try{sessionStorage.setItem("uaim.sc",1)}catch(e){}};addEventListener("scroll",function(){s.classList.toggle("on",!x&&scrollY>700&&scrollY<document.body.scrollHeight-innerHeight-500)},{passive:true})})();</script>')
    inline_key = None
    fit = ui.tools_for(p)
    if fit and not promo and not any(f'{ui.tool(k)["url"]}' in p["_md"] for k in fit):   # 関係の深い記事では、まとめの前にも1つ案内する(本文でもう触れていれば出さない)
        inline_key = fit[0]
        idx = h.rfind("<h2")
        inline = f'<div class="tool-inline">{ui.tile(ui.tool(inline_key))}</div>'
        h = h[:idx] + inline + h[idx:] if idx > 0 else h + inline
    sec = SECTIONS[p["section"]]
    cats = "".join(f'<a href="/archives/category/{esc(c)}/">{esc(CAT_NAMES.get(c, c))}</a>' for c in p["categories"])
    same_ = {ui.TOPIC[k]["name"] for k in p["_topics"]} | {ui.GAME[k]["name"] for k in p["_game_main"]}   # 話題と同じ名前のタグは重ねて出さない
    tags = "".join(f'<a href="/archives/tag/{esc(tag_slug(t))}/">#{esc(t)}</a>' for t in p["tags"] if t not in same_)
    cats = "".join(f'<a href="/archives/category/{esc(c)}/">{esc(CAT_NAMES.get(c, c))}</a>' for c in p["categories"] if CAT_NAMES.get(c, c) not in p["tags"] and CAT_NAMES.get(c, c) not in same_)
    cats = "".join(f'<a href="{ui.hub(k)}">{esc(ui.GAME[k]["name"])}</a>' for k in p["_game_main"]) + "".join(f'<a href="/archives/?t={k}">{esc(ui.TOPIC[k]["name"])}</a>' for k in p["_topics"]) + cats
    srcs = ""
    if p["sources"]:
        srcs = '<section class="sources"><h2>参考にした情報</h2><ul>' + "".join(
            f'<li><a href="{esc(s["url"])}" rel="noopener" target="_blank">{esc(s.get("title") or s["url"])}</a></li>' for s in p["sources"]) + "</ul></section>"
    hero_img = ""
    if p.get("image"):
        isrc = thumb_src(p, 1000)
        wh = img_size(isrc)
        hero_img = (f'<figure class="p-eye"><img src="{esc(webp(isrc))}" alt=""' + (f' width="{wh[0]}" height="{wh[1]}"' if wh else "")
                    + ' fetchpriority="high" decoding="async"></figure>')
    chars = len(re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", h)))
    rt = f'<span class="rt">約{max(1, round(chars / 500))}分で読めます</span>'
    upd = f'<span class="d1">更新 <time datetime="{p["updated"]}">{fmt_date(p["updated"])}</time></span>' if p["updated"] != p["date"] else ""
    has_aff = p["products"] or "amzn" in p["_md"] or "{{partners}}" in p["_md"] or "gearupglobal" in p["_md"] or "exitlag.com" in p["_md"] or p["id"] in PARTNER_OF
    pr = '<p class="pr-note">この記事には広告(アフィリエイトリンク)が含まれます。</p>' if has_aff else ""
    h = inline_figs(h, p["id"])
    ans, h = ui.answer(p, h)
    tc = toc(h)
    if tc:   # 本文前の目次は、結論(導入の段落)のあと、最初の見出しの前に置く。PC では右のサイドバーの目次を使う
        i2 = h.find("<h2")
        if i2 > 0:
            h = h[:i2] + tc.replace(" open>", ">", 1).replace("<summary>目次</summary>", f'<summary>目次<small>{h.count("<h2 ")}章</small></summary>') + h[i2:]
    gch = "".join(f'<a class="gch" href="{ui.hub(k)}" style="--gc:{ui.deep(ui.GAME[k]["color"])}">{esc(ui.GAME[k]["name"])}</a>' for k in p["_game_main"][:3])
    body = f"""<div class="in p-layout"><article class="post p-col">
<div class="p-head">
  {'<a class="skip-l sk-toc" href="#sbtoc">目次へ移動</a>' if tc else ""}<nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><a href="/archives/">記事</a><span>›</span><a href="/{p['section']}/">{sec[1]}</a></nav>
  <h1>{title_html(p['title'])}</h1>
  <div class="p-meta">{gch}<span class="d0">公開 <time datetime="{p['date']}">{fmt_date(p['date'])}</time></span>{upd}{rt}<button class="sv-b" type="button" data-save="{p['id']}" aria-pressed="false" hidden>{ui.ic("save")}<span>あとで読む</span></button></div>
</div>
<div class="p-wrap"><div class="p-main">
{ans}{pr}
<div class="prose">
{h}
</div>
{offer_end}
{ui.finish(p, posts, by_id, inline_key, p["id"] not in PARTNER_OF)}
{tuner_box() if p["id"] != TUNER["id"] and p["_kind"] in ("fix", "set") and set(p["_topics"]) & TUNER_TOPICS and p["section"] != "network" else ""}
{end_partner}
{srcs}
<div class="p-terms">{cats}{tags}</div>
</div></div>
</article>{sidebar(posts, p, tc, promo or bool(end_partner))}</div>{sticky}"""
    ld = {"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["title"], "description": p["description"],
          "datePublished": p["date"], "dateModified": p["updated"], "inLanguage": "ja",
          "author": {"@type": "Organization", "name": SITE["author"], "url": SITE["url"] + "/"},
          "publisher": PUBLISHER, "mainEntityOfPage": SITE["url"] + p["path"]}
    if p.get("image"):
        ld["image"] = SITE["url"] + p["image"]
    extra = ld_tag(ld) + ld_tag(crumb_ld([("トップ", "/"), (sec[1], f"/{p['section']}/"), (p["title"], p["path"])]))
    faq = faq_ld(re.findall(r"(?ms)^:::question[ \t]*\n(.*?)^:::[ \t]*$\s*^:::answer[ \t]*\n(.*?)^:::[ \t]*$", p["_md"]))
    if faq:
        extra += ld_tag(faq)
    if "twitter-tweet" in h:
        extra += '<script async src="https://platform.twitter.com/widgets.js"></script>\n'
    write(p["path"], page(p["title"], body, p["description"], p["path"], "article", p.get("image"), extra, sec=p["section"]).replace("</body>", TOC_JS + ("\n" + FIG_JS if 'class="fig"' in h else "") + "\n</body>"))


SEC_N = {}   # セクションごとの記事数(build で決まる)


SEC_NOTE = {"/pc/": ' 設定を効果と難しさで選ぶなら<a href="/aim/">PC設定大全</a>へ。'}


def list_head(kicker, title, lead, n, path="", sec=None, pg=0):
    """一覧ページの頭: 暗い帯に大きな見出しと記事数、下にセクションの切り替え。"""
    chips = [("/archives/", "すべての記事", sum(SEC_N.values()))] + [(f"/{k}/", v[1], SEC_N.get(k, 0)) for k, v in SECTIONS.items() if k in ACTIVE]
    nav = "".join(f'<a href="{h}"{" aria-current=page" if h == path else ""}>{esc(t)}<span>{c}</span></a>' for h, t, c in chips)
    page_no = f'<span class="lh-pg">{pg}ページ目</span>' if pg > 1 else ""
    here = '<nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><span>記事</span></nav>' if path == "/archives/" else (f'<nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><a href="/archives/">記事</a><span>›</span><span>{esc(title)}</span></nav>')
    return (f'<section class="lh"{f" data-sec={chr(34)}{sec}{chr(34)}" if sec else ""}><div class="in lh-in"><div>{here}<h1>{esc(title)}{page_no}</h1>'
            + (f'<p class="sec-d">{esc(lead)}{SEC_NOTE.get(path, "")}</p>' if lead else "") + f'</div><p class="lh-n"><b class="num">{n}</b>本の記事</p></div>'
            f'<nav class="lh-nav" aria-label="記事の分野"><div class="in">{nav}</div></nav></section>')


def list_page(title, kicker, lead, posts, path, desc="", sec=None, scope=None):
    n = SITE["per_page"]
    pages = max(1, -(-len(posts) // n))
    for i in range(pages):
        chunk = posts[i * n:(i + 1) * n]
        pth = path if i == 0 else f"{path}page/{i + 1}/"
        nav = ""
        if pages > 1:
            url = lambda j: path if j == 0 else f"{path}page/{j + 1}/"
            nav = ('<nav class="pager" aria-label="ページ">' + (f'<a class="pg-w" rel="prev" href="{url(i - 1)}">← 前へ</a>' if i else "") + "".join(
                f'<a href="{url(j)}"{" aria-current=page" if j == i else ""} aria-label="{j + 1}ページ目">{j + 1}</a>' for j in range(pages))
                + (f'<a class="pg-w" rel="next" href="{url(i + 1)}">次へ →</a>' if i < pages - 1 else "") + "</nav>")
        body = list_head(kicker, title, lead, len(posts), path, sec, i + 1 if pages > 1 else 0) + f'<section class="in list-body"><a class="skip-l" href="#list">絞り込みを飛ばして記事の一覧へ</a>{ui.finder(posts, scope)}<div class="list-r" id="list" tabindex="-1">{grid(chunk)}{nav}</div></section>'
        write(pth, page(title if i == 0 else f"{title}({i + 1}ページ目)", body, desc or lead, pth, sec=sec))


MICE_N = {}
# ProSettings の全タイトル集計(2026年12月、2,450人)。更新するときは mc.js の PROS と mouse-compare.html の人数・年月も直す
MICE_PRO = {"logitech-g-pro-x-superlight-2": [1, 292], "razer-viper-v4-pro": [2, 253], "razer-viper-v3-pro": [3, 246], "logitech-g-pro-x-superlight": [4, 204],
            "logitech-g-pro-x2-superstrike": [5, 180], "razer-deathadder-v4-pro": [6, 159], "razer-deathadder-v3-pro": [7, 68], "logitech-g-pro-x3-superstrike": [8, 56],
            "lamzu-maya-x": [9, 39], "logitech-g-pro-wireless": [10, 37], "razer-viper-v2-pro": [11, 34], "zowie-ec2-cw": [12, 33], "zowie-ec2-dw": [13, 33], "logitech-g-pro-x-superlight-2-dex": [14, 27]}


def build_mice():
    if not os.path.exists(os.path.join(ROOT, "data", "mice", "READY")):
        return 0
    """data/mice/*.json(公式仕様)をまとめて、マウス比較ツールが読む JS にする。長さ・幅・高さがそろわない機種は出さない。"""
    out, seen = [], set()
    for f in sorted(glob.glob(os.path.join(ROOT, "data", "mice", "*.json"))):
        for m in json.load(open(f, encoding="utf-8")):
            if all(m.get(k) for k in ("id", "name", "brand", "length", "width", "height")) and m["id"] not in seen:
                if m["name"].lower().startswith(m["brand"].lower() + " "):
                    m["name"] = m["name"][len(m["brand"]) + 1:]
                m["pro"] = MICE_PRO.get(m["id"])
                seen.add(m["id"]); out.append(m)
    keep = ["id", "name", "brand", "q", "length", "width", "height", "grip_w", "dims_ja", "weight", "shape", "hand", "hump", "hump_ja", "hump_src", "waist", "grip", "grip_src", "hand_ja",
            "buttons", "sensor", "dpi_max", "ips_max", "accel_g", "polling_max", "polling_note", "switch", "encoder", "connection", "battery_h", "battery_note", "charge_ja",
            "release", "status", "status_ja", "successor", "jp", "price", "note_ja", "basis", "pro", "url"]
    js = "window.MiceData=" + json.dumps([{k: m[k] for k in keep if m.get(k) is not None} for m in out], ensure_ascii=False, separators=(",", ":")) + ";\n"
    MICE_N["n"] = len(out)
    os.makedirs(os.path.join(ROOT, "app", "mouse-compare", "js"), exist_ok=True)
    open(os.path.join(ROOT, "app", "mouse-compare", "js", "mice.js"), "w", encoding="utf-8").write(js)
    return len(out)


PAD_N = {}


def build_pads():
    """data/pads/*.json(公式仕様)をまとめて、マウスパッド比較ツールが読む JS にする。"""
    src = os.environ.get("PREVIEW_PADS") or os.path.join(ROOT, "data", "pads")  # 確認用: 別の場所のデータで試せる
    if not os.path.exists(os.path.join(src, "READY")):
        return 0
    out, seen = [], set()
    for f in sorted(glob.glob(os.path.join(src, "*.json"))):
        for p in json.load(open(f, encoding="utf-8")):
            if p.get("id") and p.get("name") and p.get("sizes") and p["id"] not in seen:
                if p["name"].lower().startswith(p["brand"].lower() + " "):
                    p["name"] = p["name"][len(p["brand"]) + 1:]
                seen.add(p["id"]); out.append(p)
    keep = ["id", "family", "name", "brand", "q", "step", "basis_ja", "surface", "surface_ja", "base_ja", "hardness", "hardness_note", "sizes",
            "speed_rating", "rating_note", "humidity_ja", "care_ja", "edge_ja", "sole_ja", "release", "status", "status_ja", "successor", "jp", "jp_ja",
            "price", "pro", "unsure_ja", "url"]
    js = "window.PadData=" + json.dumps([{k: p[k] for k in keep if p.get(k) is not None} for p in out], ensure_ascii=False, separators=(",", ":")) + ";\n"
    PAD_N.update(n=len(out), fam=len({p["family"] for p in out}))
    os.makedirs(os.path.join(ROOT, "app", "pad", "js"), exist_ok=True)
    open(os.path.join(ROOT, "app", "pad", "js", "pads.js"), "w", encoding="utf-8").write(js)
    return len(out)


MIX_N = {}


def build_mixamp():
    """data/mixamp/*.json(公式仕様)をまとめて、ミックスアンプ比較が読む JS にする。決まりは data/mixamp/SCHEMA.md。"""
    base = os.path.join(ROOT, "data", "mixamp")
    if not os.path.exists(os.path.join(base, "READY")):
        return 0
    out = [m for f in sorted(glob.glob(os.path.join(base, "*.json"))) for m in json.load(open(f, encoding="utf-8"))]
    if len({m["id"] for m in out}) != len(out):
        raise SystemExit("data/mixamp: id が重なっています")
    js = "window.MixData=" + json.dumps([{k: v for k, v in m.items() if v not in (None, "", [], {})} for m in out], ensure_ascii=False, separators=(",", ":")) + ";\n"
    MIX_N["n"] = len(out)
    for t in TOOLS:
        if t["key"] == "mix":
            for k in ("lead", "desc"):
                t[k] = t[k].replace("@N@", str(len(out)))
    os.makedirs(os.path.join(ROOT, "app", "mixamp-compare", "js"), exist_ok=True)
    open(os.path.join(ROOT, "app", "mixamp-compare", "js", "data.js"), "w", encoding="utf-8").write(js)
    return len(out)


HS_N = {}
# ProSettings の全タイトル集計(2026年12月。上位15機種の人数だけ読めた)。機種 id: 人数
HS_PRO = {"razer-blackshark-v3-pro": 427, "razer-blackshark-v2-pro-2023": 296, "hyperx-cloud-ii": 268, "logitech-g-pro-x-2-lightspeed": 179, "logitech-g-pro-x": 128, "hyperx-cloud-iii": 72, "hyperx-cloud-iii-wireless": 50, "logitech-g-pro-x-wireless": 47, "asus-rog-delta-ii": 43, "hyperx-cloud-alpha": 41, "hyperx-cloud-ii-wireless": 37, "razer-blackshark-v2": 29, "logitech-g-pro-x3-lightspeed": 25}


def build_headsets():
    """data/headsets/*.json(公式仕様)をまとめて、ヘッドセット比較が読む JS にする。決まりは data/headsets/SCHEMA.md。"""
    base = os.path.join(ROOT, "data", "headsets")
    if not os.path.exists(os.path.join(base, "READY")):
        return 0
    out = [m for f in sorted(glob.glob(os.path.join(base, "*.json"))) for m in json.load(open(f, encoding="utf-8"))]
    if len({m["id"] for m in out}) != len(out):
        raise SystemExit("data/headsets: id が重なっています")
    rows = []
    for m in out:
        r = {k: v for k, v in m.items() if v not in (None, "", {}) and k not in ("sources", "simul", "plat")}
        r["simul"], r["plat"], r["src"] = m["simul"], m["plat"], (m["sources"] or [])[:4]
        if m["id"] in HS_PRO:
            r["pro"] = HS_PRO[m["id"]]
        rows.append(r)
    HS_N["n"] = len(rows)
    for t in TOOLS:
        if t["key"] == "hs":
            for k in ("lead", "desc"):
                t[k] = t[k].replace("@N@", str(len(rows)))
    os.makedirs(os.path.join(ROOT, "app", "headset-compare", "js"), exist_ok=True)
    open(os.path.join(ROOT, "app", "headset-compare", "js", "data.js"), "w", encoding="utf-8").write(
        "window.HeadsetData=" + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ";\n")
    return len(rows)


MON_N = {}


def build_monitors():
    """data/monitors/*.json(公式仕様)をまとめて、モニター比較が読む JS にする。決まりは data/monitors/SCHEMA.md。"""
    base = os.path.join(ROOT, "data", "monitors")
    if not os.path.exists(os.path.join(base, "READY")):
        return 0
    out = [m for f in sorted(glob.glob(os.path.join(base, "[a-z]*.json"))) for m in json.load(open(f, encoding="utf-8"))]
    if len({m["id"] for m in out}) != len(out):
        raise SystemExit("data/monitors: id が重なっています")
    pro = json.load(open(os.path.join(base, "_pro.json"), encoding="utf-8"))
    keep = [{k: v for k, v in {**m, "pro": pro["use"].get(m["id"])}.items() if v not in (None, "", [], {}) and k not in ("sources", "ratio")} for m in out]
    os.makedirs(os.path.join(ROOT, "app", "monitor-compare", "js"), exist_ok=True)
    open(os.path.join(ROOT, "app", "monitor-compare", "js", "monitors.js"), "w", encoding="utf-8").write(
        "window.MonData=" + json.dumps(keep, ensure_ascii=False, separators=(",", ":")) + ";\n")
    MON_N["n"] = len(out)
    for t in TOOLS:
        if t["key"] == "mcmp":
            for k in ("lead", "desc"):
                t[k] = t[k].replace("@N@", str(len(out) // 10 * 10))
    return len(out)


KB_N = {}
# ProSettings の全タイトル集計(2026年12月、2,450人)。更新するときは kc.js の PROS と keyboard-compare.html の人数・年月も直す
KB_PRO = {"wooting-80he-plus": [1, 414, "集計の表記は 80HE+。初代 80HE も含むとみられる"], "wooting-80he": [1, 414, "集計の表記は 80HE+。初代 80HE も含むとみられる"], "razer-huntsman-v3-pro-tenkeyless": [2, 337], "wooting-60he-plus": [3, 221],
          "wooting-60he-v2": [4, 187], "razer-huntsman-v3-pro-mini": [5, 81], "logicool-pro-x-tkl-rapid": [7, 63], "asus-rog-falchion-ace-75-he": [9, 51], "logicool-pro-x-tkl-lightspeed": [10, 49],
          "razer-huntsman-v3-pro": [11, 38], "steelseries-apex-pro-tkl-gen-3": [13, 32], "logicool-pro-x2-rapid": [14, 30], "logicool-pro-keyboard": [15, 27]}


def build_keyboards():
    """data/keyboards/*.json(公式仕様)をまとめて、キーボード比較が読む JS にする。決まりは data/keyboards/SCHEMA.md。"""
    base = os.path.join(ROOT, "data", "keyboards")
    if not os.path.exists(os.path.join(base, "READY")):
        return 0
    out = [m for f in sorted(glob.glob(os.path.join(base, "*.json"))) for m in json.load(open(f, encoding="utf-8")) if m.get("width")]
    if len({m["id"] for m in out}) != len(out):
        raise SystemExit("data/keyboards: id が重なっています")
    for m in out:
        m["pro"] = KB_PRO.get(m["id"])
    js = "window.KbData=" + json.dumps([{k: v for k, v in m.items() if v not in (None, "", [], {}) and k not in ("sources",)} for m in out], ensure_ascii=False, separators=(",", ":")) + ";\n"
    rt = [m for m in out if m.get("rt") and not m.get("rt_part") and m["status"] != "ended" and m.get("jp") in ("official", "retail") and m["size"] != "pad"]
    KB_N.update(n=len(out), jis=sum("jis" in m["layouts"] for m in rt), ansi=sum("ansi" in m["layouts"] for m in rt))
    for t in TOOLS:
        if t["key"] == "kc":
            for k in ("title", "lead", "desc"):
                t[k] = t[k].replace("@N@", str(len(out)))
    open(os.path.join(ROOT, "app", "keyboard-compare", "js", "data.js"), "w", encoding="utf-8").write(js)
    return len(out)


# PC で使うツールを、スマホやタブレットで開いたときだけ出す
PC_NOTE = ('<div class="pcx google-anno-skip"><p><b>PC で使うツールです。</b>マウスやキーボードをつないだ PC で開くと、正しく測れます。</p>'
           '<button type="button" data-url>このページのリンクをコピー</button></div>\n')


def app_page(t, posts):
    """ツールのページ(/app/<name>/)。中身は content/apps/<name>.html、動きは app/<name>/js/ の JavaScript。"""
    inner = open(os.path.join(ROOT, "content", "apps", t["page"] + ".html"), encoding="utf-8").read()
    if t["key"] == "pad":  # 枚数と、JS・CSS の版(中身が変わったときだけ変わる)を入れる
        base = os.path.join(ROOT, "app", "pad")
        ver = hashlib.md5(b"".join(open(os.path.join(base, x), "rb").read() for x in ("pad.css", "js/pads.js", "js/pad.js"))).hexdigest()[:8]
        inner = inner.replace("@V@", ver).replace("@N@", str(PAD_N["n"])).replace("@FAM@", str(PAD_N["fam"]))
    if t["key"] == "mouse":
        base = os.path.join(ROOT, "app", "mouse")
        inner = inner.replace("@V@", hashlib.md5(b"".join(open(os.path.join(base, x), "rb").read() for x in ("mouse.css", "js/core.js", "js/page.js"))).hexdigest()[:8])
    if t["key"] == "mc":
        base = os.path.join(ROOT, "app", "mouse-compare")
        ver = hashlib.md5(b"".join(open(os.path.join(base, x), "rb").read() for x in ("mc.css", "js/mice.js", "js/shape.js", "js/mc.js"))).hexdigest()[:8]
        inner = inner.replace("@V@", ver).replace("@N@", str(MICE_N["n"]))
    if t["key"] == "hs":
        base = os.path.join(ROOT, "app", "headset-compare")
        ver = hashlib.md5(b"".join(open(os.path.join(base, x), "rb").read() for x in ("hs.css", "js/data.js", "js/draw.js", "js/hs.js"))).hexdigest()[:8]
        inner = inner.replace("@V@", ver).replace("@N@", str(HS_N["n"]))
    if t["key"] == "kc":
        base = os.path.join(ROOT, "app", "keyboard-compare")
        ver = hashlib.md5(b"".join(open(os.path.join(base, x), "rb").read() for x in ("kc.css", "js/data.js", "js/board.js", "js/travel.js", "js/kc.js"))).hexdigest()[:8]
        sib = [o for o in TOOLS if o["page"] in ("monitor-compare", "headset-compare", "mixamp-compare")]  # 公開済みの仲間のページだけにリンクする
        inner = inner.replace("@V@", ver).replace("@N@", str(KB_N["n"])).replace("@JIS@", str(KB_N["jis"])).replace("@ANSI@", str(KB_N["ansi"]))
        inner = inner.replace("@SIB@", "ほかに、" + "、".join(f'<a href="{o["url"]}">{esc(o["name"].split("(")[0])}</a>' for o in sib) + "もあります。" if sib else "")
    if t["key"] == "mix":
        base = os.path.join(ROOT, "app", "mixamp-compare")
        ver = hashlib.md5(b"".join(open(os.path.join(base, x), "rb").read() for x in ("ma.css", "js/data.js", "js/wire.js", "js/ma.js", "js/knob.js"))).hexdigest()[:8]
        inner = inner.replace("@V@", ver).replace("@N@", str(MIX_N["n"]))
    if t["key"] == "mcmp":
        base = os.path.join(ROOT, "app", "monitor-compare")
        ver = hashlib.md5(b"".join(open(os.path.join(base, x), "rb").read() for x in ("mn.css", "js/monitors.js", "js/see.js", "js/mn.js"))).hexdigest()[:8]
        inner = inner.replace("@V@", ver).replace("@N@", str(MON_N["n"]))
    # ツールに合う記事: そのツールが話題に合う記事を先に、本文の言葉の多い順で
    pick_ = [p for i in (ui.G.get("tool_posts") or {}).get(t["key"], []) for p in posts if p["id"] == i]
    rel = pick_[:4] if len(pick_) >= 3 else sorted(posts, key=lambda p: (-(3 - ui.tools_for(p).index(t["key"]) if t["key"] in ui.tools_for(p) else 0), -tool_scores(p["_md"])[t["key"]]))[:4]
    grp = next((g for g in ui.G["tool_groups"] if t["key"] in g["tools"]), None)
    same = [ui.tool(k) for k in grp["tools"] if ui.tool(k) and k != t["key"]] if grp else []
    same += [ui.tool(k) for k in ("mc", "pad", "mouse", "turn") if len(same) < 3 and k != t["key"] and ui.tool(k) and ui.tool(k) not in same][:3 - len(same)] if len(same) < 3 else []
    # ページの中の案内(data/guide.yml の jump)。見出しに id を付けて、頭に並べる
    jm = ""
    for n, (head_, label) in enumerate((t.get("jump") or {}).items(), 1):
        m = re.search(r'<h2([^>]*)>' + re.escape(head_), inner)
        if not m:
            raise SystemExit(f'{t["page"]}: jump の見出し「{head_}」がありません')
        k = re.search(r'id="([^"]+)"', m.group(1))
        k = k.group(1) if k else f"j{n}"
        if "id=" not in m.group(1):
            inner = inner[:m.start()] + f'<h2 id="{k}"{m.group(1)}>' + inner[m.start() + len(m.group(0)) - len(head_):]
        jm += f'<a href="#{k}">{esc(label)}</a>'
    if jm:
        inner = f'<nav class="app-jump google-anno-skip" aria-label="このページの中">{jm}</nav>\n' + inner
    if t.get("tabs"):
        lab = {"find": "探す", "vs": "比べる", "list": "一覧", "read": "選び方"}
        nav = ""
        for i, (k, ids) in enumerate(t["tabs"].items()):
            on = " tab-on" if i == 0 else ""
            for x in ids:
                inner, n = re.subn(rf'<section class="([^"]*)" id="{x}"', rf'<section data-tab="{k}" class="\1{on}" id="{x}"', inner)
                if n != 1:
                    raise SystemExit(f'{t["page"]}: tabs の id「{x}」がありません')
            if k == "read":
                inner, n = re.subn(r'<section class="about prose"( id="[^"]*")?>', '<section data-tab="read" class="about prose" id="readSec">', inner)
                ids = ["readSec"]
            nav += f'<a role="tab" href="#{ids[0]}" data-t="{k}" aria-selected="{"true" if i == 0 else "false"}">{lab[k]}</a>'
        inner = f'<nav class="at google-anno-skip" role="tablist" aria-label="このツールの画面"><div class="at-in">{nav}</div></nav>\n' + inner
    if t.get("next"):   # 結果が出たあとの、次の一手
        nx = "".join(f'<a href="{ui.tool(k)["url"]}"><span>{esc(v)}</span><b>{esc(ui.tool(k)["short"])} →</b></a>' for k, v in t["next"].items() if ui.tool(k))
        nx = f'<section class="tnx google-anno-skip"><h2>このあとは</h2><div>{nx}</div></section>\n'
        i = inner.find('<section class="about prose')
        inner = inner + nx if t.get("tabs") or i < 0 else inner[:i] + nx + inner[i:]
    one = TOOL_ONE.get(t["key"], "")
    body = f"""<section class="app-head"><div class="in app-head-in">
  <div><nav class="crumb"><a href="/">トップ</a><span>›</span><a href="/app/">無料ツール</a><span>›</span><span>{esc(t["short"])}</span></nav>
  <h1>{esc(t["short"])}</h1><p class="app-lead">{esc(t["lead"].split("。")[0] + "。")}</p></div>
  <div class="app-art">{illus.tool_art(t["obj"])}</div>
</div></section>
{PC_NOTE if t["key"] == "at" else ""}<div class="in app{" has-tabs" if t.get("tabs") else ""}">
{inner}
</div>
<section class="in sec">{sec_head("RELATED", "一緒に読みたい記事")}{grid(rel)}</section>
<section class="in sec app-more">{sec_head("MORE TOOLS", "ほかの無料ツール", ("/app/", "ツール一覧"))}<div class="tl-list tl-3">{"".join(ui.tile(o) for o in same)}</div></section>"""
    path = t["url"]
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": t["name"], "description": t["desc"],
          "url": SITE["url"] + path, "applicationCategory": "UtilitiesApplication", "operatingSystem": "Any (Web browser)",
          "browserRequirements": "JavaScript", "inLanguage": "ja", "isAccessibleForFree": True,
          "offers": {"@type": "Offer", "price": "0", "priceCurrency": "JPY"}, "publisher": PUBLISHER}
    extra = ld_tag(ld) + ld_tag(crumb_ld([("トップ", "/"), ("無料ツール", "/app/"), (t["short"], path)]))
    faq = faq_ld(re.findall(r'(?s)<h3 class="faq-q">(.*?)</h3>\s*<div class="faq-a">(.*?)</div>', inner))
    if faq:
        extra += ld_tag(faq)
    return page(t["title"], body, t["desc"], path, extra_head=extra)


def static_page(pg, posts, by_id):
    h = render_body(pg["_md"], pg, by_id, posts)
    tc = toc(h)
    body = (f'<div class="in p-layout"><article class="post p-col"><div class="p-head"><nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><span>{esc(pg["title"].split("｜")[0])}</span></nav><h1>{esc(pg["title"])}</h1></div>'
            f'<div class="p-wrap"><div class="p-main">{tc}<div class="prose">{no_self(h, pg["path"])}</div>{no_self(lag_series(by_id), "/lag/") if pg["path"] == "/lag/" else ""}</div></div></article>{sidebar(posts, None, tc, pg["path"] == "/lag/")}</div>')
    return page(pg["title"], body, pg.get("description", ""), pg["path"])


def filter_bar(kind, rows, n, unit, ph):
    """図鑑の絞り込み。PC では上に固定、スマホでは「絞り込み」ボタンにたたむ。選んだ条件はアドレスに残る(動きは site.js)。"""
    h = "".join(f'<div class="xf-r" role="group" aria-label="{esc(k)}">{b}</div>' for k, b in rows)
    return (f'<form class="xf google-anno-skip" data-list="{kind}" role="search"><div class="xf-top"><label class="fd-q">{ui.ic("search")}<input type="search" name="q" placeholder="{esc(ph)}" aria-label="{esc(ph)}" autocomplete="off" enterkeyhint="search"></label>'
            f'<button type="button" class="xf-t" aria-expanded="false" aria-controls="xf-p">{ui.ic("tune")}絞り込み<b hidden></b></button>'
            f'<p class="xf-n" role="status" aria-live="polite"><b>{n}</b><span>{unit}</span></p></div><div class="xf-p" id="xf-p">{h}<button type="button" class="fd-x" hidden>条件をすべて外す</button><button type="button" class="pn-go"><b>{n}</b>{unit}を見る</button></div></form>'
            '<p class="xf-0" hidden>この条件に合うものはありません。<button type="button" class="fd-x">条件をすべて外す</button><button type="button" data-find>サイト全体で探す</button></p>')


def zukan_page(posts, by_id):
    """PC設定大全(/aim/)を図鑑にする。中身は data/zukan.yml。"""
    import yaml as _y
    z = _y.safe_load(open(os.path.join(ROOT, "data", "zukan.yml"), encoding="utf-8"))
    pg = next((x for x in load_pages() if x["path"] == "/aim/"), {"title": "勝ちに直結するPC設定大全", "description": ""})
    LV = {1: "やさしい", 2: "ふつう", 3: "上級"}
    RK = {0: ("安全", "ok"), 1: ("注意して", "warn"), 2: ("上級者向け", "adv")}
    no = 0
    chapters, starters = "", []
    for ch in z["chapters"]:
        cards = ""
        for it in ch["items"]:
            if "id" in it and it["id"] not in by_id:
                continue
            no += 1
            p = by_id.get(it.get("id"))
            href = p["path"] if p else it["url"]
            pic = thumb(p, "zk-pic", 480) if p else illus.tool_art(it.get("obj", ch["obj"]))
            dots = lambda n: "".join(f'<i class="{"on" if i < n else ""}"></i>' for i in range(3))
            rk = RK[it["risk"]]
            kind = "記事" if p else "無料ツール"
            card = (f'<a class="zk-card" href="{href}" data-ch="{ch["key"]}" data-eff="{it["eff"]}" data-lvl="{it["lvl"]}" data-risk="{it["risk"]}">'
                    f'<span class="zk-no">No.{no:03d}</span><span class="zk-kind">{kind}</span>'
                    f'<span class="zk-img">{pic}</span><span class="zk-name">{esc(it["name"])}</span><span class="zk-one">{esc(it["one"])}</span>'
                    f'<span class="zk-stats"><span><em>効果</em><b class="zk-dots">{dots(it["eff"])}</b></span>'
                    f'<span><em>難しさ</em><b>{LV[it["lvl"]]}</b></span>'
                    f'<span><em>安全</em><b class="zk-rk zk-{rk[1]}">{rk[0]}</b></span></span></a>')
            cards += card
            if it["eff"] == 3 and it["lvl"] == 1 and it["risk"] == 0:
                starters.append((no, it, href))
        chapters += (f'<section class="zk-ch" id="ch-{ch["key"]}"><div class="zk-ch-h"><span class="zk-ch-ico">{illus.tool_art(ch["obj"])}</span>'
                     f'<div><h2>{esc(ch["name"])}</h2><p>{esc(ch["lead"])}</p></div></div>'
                     f'<div class="zk-grid">{cards}</div></section>')
    start = "".join(f'<a href="{h}"><b>{esc(it["name"])}</b></a>' for n, it, h in starters)
    b_ = lambda k, v, t: f'<button type="button" data-k="{k}" data-v="{v}" aria-pressed="{"true" if v == "" else "false"}">{esc(t)}</button>'
    f1 = b_("ch", "", "すべて") + "".join(b_("ch", c["key"], c["name"]) for c in z["chapters"])
    f2 = b_("f", "", "条件なし") + b_("f", "big", "効果が大きい") + b_("f", "easy", "やさしい") + b_("f", "safe", "安全なものだけ")
    body = (f'<section class="zk-hero"><div class="in"><nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><span>PC設定大全</span></nav><h1>{esc(pg["title"])}<span>図鑑</span></h1>'
            f'<p class="zk-lead">{no} 種類の設定を、「効果」「難しさ」「安全」つきで並べました。印は編集部の目安です。</p>'
            f'<div class="zk-start"><p>まずはここから <small>効果が大きく、やさしくて安全</small></p><div>{start}</div></div></div></section>'
            f'<div class="in zk-body">{filter_bar("zk", [("章", f1), ("条件", f2)], no, "種類", "設定の名前")}'
            '<dl class="zk-leg" aria-label="安全の見かた"><div><dt class="zk-rk zk-ok">安全</dt><dd>元に戻すのが簡単</dd></div><div><dt class="zk-rk zk-warn">注意して</dt><dd>変える前に元の値を控える</dd></div><div><dt class="zk-rk zk-adv">上級者向け</dt><dd>復元ポイントを作ってから</dd></div></dl>'
            f'{chapters}</div>')
    html_ = page(pg["title"], body, pg.get("description", ""), "/aim/")
    write("/aim/", html_.replace("</body>", "</body>"))


GENRES = {"tactical": ("タクティカル", "#1F6FEB"), "br": ("バトルロイヤル", "#FF5A1F"), "hero": ("ヒーローシューター", "#8B5CF6"),
          "arena": ("アリーナ", "#0E9F6E"), "extraction": ("脱出系", "#8A5A2B"), "large": ("大規模戦", "#4D7C0F"),
          "milsim": ("ミリタリー", "#475569"), "arcade": ("カジュアル", "#DB2777")}
PLAT = {"pc": "PC", "ps5": "PS5", "ps4": "PS4", "xbox": "Xbox", "switch": "Switch", "switch2": "Switch 2", "ios": "iOS", "android": "Android"}
def load_games():
    """data/games/*.json を読んで、図鑑の並び順にする。"""
    gdir = os.environ.get("PREVIEW_GAMES") or os.path.join(ROOT, "data", "games")
    if not os.path.exists(os.path.join(gdir, "READY")):
        return []
    games, seen = [], set()
    for f in sorted(glob.glob(os.path.join(gdir, "*.json"))):
        for g in json.load(open(f, encoding="utf-8")):
            if g.get("id") and g.get("name") and g["id"] not in seen and g.get("genre") in GENRES:
                seen.add(g["id"]); games.append(g)
    order = {"live": 0, "beta": 1, "upcoming": 2, "ended": 3}
    games.sort(key=lambda g: (order.get(g.get("status"), 9), 0 if "pc" in (g.get("platforms") or []) else 1, g.get("release") or "9999"))
    return games


def games_page(posts):
    """FPSゲーム図鑑(/games/)。data/games/*.json(公式で確かめた情報)から作る。data/games/READY があるときだけ出す。"""
    gdir = os.environ.get("PREVIEW_GAMES") or os.path.join(ROOT, "data", "games")   # 確認用に別の場所のデータでも試せる
    if not os.path.exists(os.path.join(gdir, "READY")):
        return False
    games = load_games()
    pub = [p for p in posts]
    cards = ""
    # このサイトに記事があるゲームを先に出す
    has_ = {g["id"]: len(ui.tagged(posts, next((x["key"] for x in ui.G["games"] if x.get("id") == g["id"]), "-"))) for g in games}
    games = sorted(games, key=lambda g: (g.get("status") == "ended", -has_[g["id"]]))
    for i, g in enumerate(games, 1):
        gl, gc = GENRES[g["genre"]]
        keys = [k for k in (g.get("short"), g.get("name"), g.get("name_en")) if k and len(k) >= 3]
        gk = next((x["key"] for x in ui.G["games"] if x.get("id") == g["id"]), None)
        rel = ui.own(pub, gk) if gk else [p for p in pub if ( any(k.lower() in p["title"].lower() for k in keys))]
        nrel = len(rel)
        rel = sorted(rel, key=lambda p: gk not in p["_game_main"])[:3]
        plats = g.get("platforms") or []
        mobile = any(x in plats for x in ("ios", "android"))
        mobile_only = mobile and not any(x in plats for x in ("pc", "ps5", "ps4", "xbox", "switch", "switch2"))
        obj = "phone" if mobile_only else ("crosshair" if g["genre"] in ("tactical", "arena", "milsim") else "monitor")
        badge = {"ended": "サービス終了", "beta": "ベータ", "upcoming": "配信予定"}.get(g.get("status"), "")
        price = {"free": "基本無料", "paid": "買い切り", "sub": "サブスク"}.get(g.get("price"), "")
        view = {"fps": "FPS", "tps": "TPS", "both": "FPS/TPS"}.get(g.get("view"), "")
        initials = (g.get("short") or g.get("name_en") or g["name"])[:10]
        team_h = f'<b>{esc(g["team"])}</b>' if g.get("team") else ""
        devpub = " / ".join(dict.fromkeys(x for x in (g.get("dev"), g.get("pub")) if x))
        det = "".join(f'<div><dt>{k}</dt><dd>{esc(v)}</dd></div>' for k, v in [
            ("開発・運営", devpub),
            ("リリース", (g.get("release") or "").replace("-", "年") + ("月" if g.get("release") else "")),
            ("試合の形式", g.get("team") or ""), ("クロスプレイ", g.get("crossplay") or ""), ("アンチチート", g.get("anticheat") or ""),
            ("日本では", g.get("jp") or ""), ("補足", g.get("note") or "")] if v)
        relh = "".join(f'<a href="{q["path"]}">{esc(q["title"])}</a>' for q in rel)
        cards += (f'<article class="gm-card" id="g-{g["id"]}" data-has="{1 if nrel else ""}" data-name="{esc(" ".join(x for x in (g.get("name"), g.get("name_en"), g.get("short")) if x))}" data-plat="{" ".join(plats)}" data-genre="{g["genre"]}" data-price="{g.get("price") or ""}" data-view="{g.get("view") or ""}" data-status="{g.get("status") or ""}" style="--gc:{ui.deep(gc)}"'
                  + (' hidden' if g.get("status") == "ended" else "") + '>'
                  f'<div class="gm-cover"><span class="gm-no">No.{i:03d}</span>{f"<span class=gm-badge>{badge}</span>" if badge else ""}'
                  f'<span class="gm-ini">{esc(initials)}</span><span class="gm-art">{illus.tool_art(obj)}</span><span class="gm-genre">{gl}</span></div>'
                  f'<div class="gm-b"><h3>{esc(g["name"])}</h3><p class="gm-en">{esc(g.get("name_en") or "")}</p>'
                  f'<p class="gm-chips">{"".join(f"<span>{PLAT[x]}</span>" for x in plats if x in PLAT)}</p>'
                  f'<p class="gm-meta">{f"<b>{price}</b>" if price else ""}{f"<b>{view}</b>" if view else ""}{team_h}</p>'
                  f'<p class="gm-one">{esc(g.get("one") or "")}</p><p class="gm-for"><em>向いている人</em>{esc(g.get("for_who") or "")}</p>'
                  + (f'<a class="gm-go" href="{ui.hub(gk) if gk else rel[0]["path"]}">{f"まとめを見る(記事{nrel}本)" if gk else "このゲームの記事を読む"} →</a>' if nrel else "") +
                  f'<details><summary>くわしく</summary><dl>{det}</dl>'
                  + (f'<p class="gm-rel"><em>AIM UNIVERSITY の関連記事</em>{relh}</p>' if relh else "")
                  + (f'<a class="gm-off" href="{esc(g["url"])}" rel="noopener" target="_blank">公式サイト →</a>' if g.get("url") else "")
                  + '</details></div></article>')
    live = sum(1 for g in games if g.get("status") != "ended")
    b_ = lambda k, v, t, on=False, st="": f'<button type="button" data-k="{k}" data-v="{v}" aria-pressed="{"true" if on else "false"}"{st}>{esc(t)}</button>'
    f1 = b_("plat", "", "すべての機種", True) + "".join(b_("plat", k, v) for k, v in [("pc", "PC"), ("console", "家庭用ゲーム機"), ("mobile", "スマホ")])
    f2 = b_("genre", "", "全ジャンル", True) + "".join(b_("genre", k, v[0], False, f' style="--gc:{ui.deep(v[1])}"') for k, v in GENRES.items() if any(g["genre"] == k for g in games))
    f3 = b_("has", "1", "記事があるゲーム") + b_("price", "free", "基本無料だけ") + b_("view", "fps", "FPS 視点") + b_("view", "tps", "TPS 視点") + b_("ended", "1", "サービス終了も表示")
    body = (f'<section class="zk-hero gm-hero"><div class="in"><nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><span>ゲーム別</span></nav><h1>ゲーム別に探す</h1>'
            '<p class="zk-lead">設定・Ping・感度の記事を、遊んでいるゲームごとにまとめています。</p>'
            f'<div class="gls gls-d">{ui.game_links(posts, False)}</div></div></section>'
            f'<div class="in zk-body"><div class="gm-h"><h2>FPSゲーム図鑑 <small>{live}タイトル</small></h2><p>ジャンル・遊べる機種・基本無料かどうかで、遊ぶゲームを探せます。公式サイトと公式ストアで確かめた情報です(2026年12月)。</p></div>{filter_bar("gm", [("機種", f1), ("ジャンル", f2), ("そのほか", f3)], live, "タイトル", "ゲームの名前")}'
            f'<div class="gm-grid">{cards}</div>'
            '<p class="zk-note">ゲームの名前は各社の商標です。このページは各ゲームの公式情報をもとに AIM UNIVERSITY がまとめたもので、各社とは関係ありません。料金や対応機種は変わることがあるので、遊ぶ前に公式サイトで確かめてください。</p></div>')
    html_ = page("FPSゲーム図鑑｜PC・家庭用・スマホのシューターをジャンル別に", body,
                 "VALORANT・Apex・R6S・フォートナイトから CoD モバイル・荒野行動まで。PC・家庭用ゲーム機・スマホの FPS / TPS を、ジャンル・機種・基本無料かどうかで探せる図鑑です。", "/games/")
    write("/games/", html_.replace("</body>", "</body>"))
    return True


def contact_page():
    if SITE["contact"]:
        inner = f'<p>お問い合わせは、下のフォームからお送りください。</p><p class="btn-wrap"><a class="btn" href="{esc(SITE["contact"])}" rel="noopener" target="_blank">お問い合わせフォーム<span>→</span></a></p>'
    else:
        inner = ('<p>お問い合わせフォームは現在準備中です。使えるようになったら、このページに載せます。</p>'
                 '<p>設定や回線のことでお困りなら、次のページで答えが見つかるかもしれません。</p>'
                 '<ul><li><a href="/trouble/">困りごとから探す</a>(症状から、読む記事とツールへ)</li><li><a href="/app/">無料ツール一覧</a>(故障か設定かを、ブラウザで調べる)</li>'
                 '<li><a href="/archives/2776/">AIM TUNER の使い方と注意点</a></li></ul>')
    body = f'<article class="post"><div class="in p-head"><nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><span>お問い合わせ</span></nav><h1>お問い合わせ</h1></div><div class="in p-wrap"><div class="p-main"><div class="prose">{inner}</div></div></div></article>'
    return page("お問い合わせ", body, "AIM UNIVERSITY へのお問い合わせ", "/contact/")


def redirect_page(to):
    """旧 URL に置く転送ページ(GitHub Pages はサーバー側の転送ができないため)。"""
    u = esc(to)
    return (f'<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>移動しました</title>'
            f'<link rel="canonical" href="{esc(SITE["url"] + quote(to))}"><meta name="robots" content="noindex">'
            '<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/img/favicon.svg" type="image/svg+xml">'
            f'<meta http-equiv="refresh" content="0; url={u}"></head><body><p><a href="{u}">こちらへ移動しました</a></p></body></html>')


def feed(posts):
    items = ""
    for p in posts[:30]:
        dt = datetime.strptime(p["date"], "%Y-%m-%d").replace(hour=7, tzinfo=JST)
        items += (f"<item><title>{esc(p['title'])}</title><link>{SITE['url']}{p['path']}</link><guid>{SITE['url']}{p['path']}</guid>"
                  f"<pubDate>{format_datetime(dt)}</pubDate><description>{esc(p['description'])}</description></item>\n")
    open(os.path.join(ROOT, "feed.xml"), "w", encoding="utf-8").write(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>{SITE["name"]}</title><link>{SITE["url"]}/</link>'
        f'<description>{esc(SITE["tagline"])}</description><language>ja</language>\n{items}</channel></rss>\n')


def sitemap(urls):
    body = "".join(f"<url><loc>{esc(SITE['url'] + quote(u))}</loc>" + (f"<lastmod>{d}</lastmod>" if d else "") + "</url>\n" for u, d in urls)
    open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}</urlset>\n')


GENERATED = ["trouble", "topics", "saved", "index.html", "archives", "pc", "fps", "network", "device", "journal", "aim", "privacy", "contact",
             "プライバシーポリシー", "お問い合わせ", "404.html"]


def build():
    posts = load_posts()
    build_headsets()
    build_monitors()   # 同じく、機種数をツールの紹介文に入れる
    build_keyboards()
    build_mixamp()   # 台数をツールの紹介文に入れるので、最初に呼ぶ
    build_mice()
    build_pads()
    ui.init(sys.modules[__name__])
    ui.classify(posts)
    ui.write_index(posts, load_games())
    by_id = {p["id"]: p for p in posts}
    ACTIVE.clear()
    ACTIVE.update(p["section"] for p in posts)
    SEC_N.clear()
    SEC_N.update({k: sum(1 for p in posts if p["section"] == k) for k in SECTIONS})
    for g in GENERATED:   # 前回の出力を消してから作り直す(消した記事のページが残らないように)
        full = os.path.join(ROOT, g)
        if os.path.isdir(full):
            shutil.rmtree(full)
        elif os.path.exists(full):
            os.remove(full)
    urls = [("/", posts[0]["date"] if posts else None)]
    home(posts)
    for p in posts:
        post_page(p, posts, by_id)
        urls.append((p["path"], p["updated"]))
    list_page("すべての記事", "ARCHIVE", "", posts, "/archives/")
    urls.append(("/archives/", None))
    for k, v in SECTIONS.items():
        ps = [p for p in posts if p["section"] == k]
        if not ps:
            continue
        list_page(v[1], v[0], v[2], ps, f"/{k}/", sec=k, scope={"s": k})
        urls.append((f"/{k}/", None))
    # WordPress 時代のカテゴリーとタグの URL をそのまま残す
    for slug in sorted({c for p in posts for c in p["categories"]}):
        ps = [p for p in posts if slug in p["categories"]]
        list_page(CAT_NAMES.get(slug, slug), "CATEGORY", "", ps, f"/archives/category/{slug}/", scope={"i": [p["id"] for p in ps]})
    for name in sorted({t for p in posts for t in p["tags"]}):
        ps = [p for p in posts if name in p["tags"]]
        list_page(f"#{name}", "TAG", "", ps, f"/archives/tag/{tag_slug(name)}/", scope={"a": name})
    for pg in load_pages():
        write(pg["path"], static_page(pg, posts, by_id))
        urls.append((pg["path"], None))
    zukan_page(posts, by_id)   # /aim/ は図鑑で上書きする
    if games_page(posts):
        urls.append(("/games/", None))
    write("/contact/", contact_page())
    urls += [(x, None) for x in ui.trouble_page(posts, by_id)]
    urls += [(x, None) for x in ui.game_pages(posts, by_id)]
    ui.tools_page()
    ui.topics_page(posts)
    ui.saved_page()
    urls += [("/app/", None), ("/topics/", None)]
    for t in TOOLS:
        write(t["url"], app_page(t, posts))
        urls.append((t["url"], None))
    write("/お問い合わせ/", redirect_page("/contact/"))
    write("/プライバシーポリシー/", redirect_page("/privacy/"))
    nf = page("ページが見つかりません", '<section class="uh nf"><div class="in"><h1>ページが見つかりません</h1>'
              '<p class="uh-d">URL が変わったか、記事が削除された可能性があります。言葉で探すか、困りごとから選んでください。</p>'
              f'<button class="big-find" type="button" data-find>{ui.ic("search")}<span>記事・ツール・製品を探す</span></button>{ui.trouble_chips()}'
              '<p class="nf-l"><a href="/">トップ</a><a href="/archives/">すべての記事</a><a href="/app/">無料ツール一覧</a><a href="/topics/">話題・ゲームから探す</a></p></div></section>'
              f'<section class="in sec list-body">{sec_head("LATEST", "新着記事")}{grid(posts[:4])}</section>', "", "/404.html")
    open(os.path.join(ROOT, "404.html"), "w", encoding="utf-8").write(nf)
    feed(posts)
    sitemap(urls)
    print(f"{len(posts)} 本の記事からサイトを作りました")


if __name__ == "__main__":
    if "--next-id" in sys.argv:
        print(max(p["id"] for p in load_posts()) + 1)
    else:
        build()
