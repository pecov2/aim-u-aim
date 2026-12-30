"""AIM UNIVERSITY: 探す・行き来するための部品(検索の索引、話題とゲームの分類、困りごとから探す、ツール一覧、一覧の絞り込み、履歴)。

build.py から使う。中身の設定は data/guide.yml、動きは assets/site.js、見た目は assets/ui.css。
"""
import hashlib, html, json, math, os, re
from collections import Counter

import yaml

esc = lambda s: html.escape(str(s), quote=True)
B = None        # build.py のモジュール(init で入る)
G = {}          # data/guide.yml
TOPIC, GAME = {}, {}
IDF = {}
JS_V = UI_V = IX_V = PR_V = ""


def deep(color, want=4.7):
    """白い字を載せても読めるように、同じ色あいのまま暗くする"""
    h = color.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    rgb = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    lum = lambda c: sum(k * (v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), [x / 255 for x in c]))
    while 1.05 / (lum(rgb) + .05) < want:
        rgb = [x * .97 for x in rgb]
    return "#%02X%02X%02X" % tuple(round(x) for x in rgb)


def init(b):
    global B, JS_V, UI_V
    B = b
    G.clear()
    G.update(yaml.safe_load(open(os.path.join(b.ROOT, "data", "guide.yml"), encoding="utf-8")))
    TOPIC.clear(); TOPIC.update({t["key"]: t for t in G["topics"]})
    GAME.clear(); GAME.update({g["key"]: g for g in G["games"]})
    ver = lambda n: hashlib.md5(open(os.path.join(b.ROOT, "assets", n), "rb").read()).hexdigest()[:8]
    JS_V, UI_V = ver("site.js"), ver("ui.css")
    for t in b.TOOLS:
        m = G["tools"].get(t["key"]) or {}
        t["short"] = m.get("short") or t["name"].split("(")[0]
        t["can"] = m.get("can") or []
        t["find"] = m.get("find") or []
        t["jump"], t["tabs"], t["need"], t["ask"], t["next"], t["from"] = m.get("jump"), m.get("tabs"), m.get("need"), m.get("ask"), m.get("next"), m.get("from")


def tool(key):
    return next((t for t in B.TOOLS if t["key"] == key), None)


# ---------- 分類 ----------
def classify(posts):
    """記事に話題とゲームをつける。front matter の topics / games があればそちらを使う。"""
    for p in posts:
        title, tags = p["title"], " ".join(p["tags"])
        hit = [t["key"] for t in G["topics"] if re.search(t["match"], title)]
        # タイトルの前の方に出てくる話題ほど、その記事の中心とみなす
        hit.sort(key=lambda k: re.search(TOPIC[k]["match"], title).start())
        p["_topics"] = [k for k in (p.get("topics") or hit) if k in TOPIC]
        p["_games"] = [k for k in (p.get("games") or [g["key"] for g in G["games"] if re.search(g["match"], title + " " + tags)]) if k in GAME]
        p["_game_main"] = [k for k in p["_games"] if re.search(GAME[k]["match"], title)]
    load_zukan()
    for p in posts:
        p["_kind"] = kind(p)
    n = len(posts)
    c = Counter(x for p in posts for x in feats(p))
    IDF.clear(); IDF.update({k: math.log(n / v) for k, v in c.items()})


def feats(p):
    f = {"t:" + k for k in p["_topics"]} | {"g:" + k for k in p["_game_main"]} | {"#" + t for t in p["tags"]}
    for w in re.findall(r"[A-Za-z][A-Za-z0-9.+\-]{2,}|[ァ-ヴー]{4,}", p["title"]):
        f.add("w:" + w.lower())
    return f - {"w:fps", "w:ゲーム", "w:windows", "w:プレイヤー"}


def related(p, posts, n=6):
    """関係の深い順。話題・ゲーム・タグ・題名の言葉の重なりを、珍しいものほど重く数える。本文でもう案内した記事は出さない。"""
    a = feats(p)
    linked = {int(x) for x in re.findall(r"/archives/(\d+)/|\{\{card (\d+)", p["_md"]) for x in x if x}
    out = []
    for q in posts:
        if q is p or q["id"] in linked:
            continue
        same = set(p["_topics"]) & set(q["_topics"])
        s = sum(IDF.get(k, 0) * (1.5 if k[:2] == "t:" else (1.1 if same else .3) if k[:2] == "g:" else .8 if k[0] == "#" else 1.2 if same or not p["_topics"] else .3) for k in a & feats(q))
        s += 5 if p["_topics"] and q["_topics"] and p["_topics"][0] == q["_topics"][0] else 1.2 if p["_topics"] and p["_topics"][0] in q["_topics"] else 0   # いちばんの話題が同じ記事を先に
        s -= 12 if q["_game_main"] and not set(q["_game_main"]) & set(p["_games"]) else 0   # 遊んでいない、ほかのゲームの記事は後ろに
        s += .6 if q["section"] == p["section"] else 0
        s += 2.5 if q["_kind"] == p["_kind"] else -3 if {q["_kind"], p["_kind"]} == {"fix", "pick"} else 0
        s += .5 if q["date"] >= "2026" else 0
        out.append((s, q["date"], q["id"], q))
    out.sort(key=lambda x: x[:3], reverse=True)
    return [x[3] for x in out[:n]]


def tools_for(p):
    """記事の話題に合うツールだけを、中心の話題から順に。合うものがなければ空。"""
    out = []
    for k in p["_topics"]:
        for t in TOPIC[k].get("tools") or []:
            if t not in out and tool(t):
                out.append(t)
    # 題名と小見出しに出てくる言葉が多いツールを前へ
    head = p["title"] * 3 + " ".join(re.findall(r"^#{2,3} .*$", p["_md"], re.M))
    sc = {k: sum(head.count(w) for w in tool(k)["words"] if w not in ("Hz", "fps", "240", "144", "360")) for k in out}
    rank = {k: i for i, k in enumerate(out)}
    if p["_kind"] in ("fix", "know"):   # 症状や言葉から来た人には、題名か見出しに出てくるものだけ
        out = [k for k in out if sc[k]]
    return sorted(out, key=lambda k: rank[k] * 1.5 - min(6, sc[k]))[:3]


# 記事の種類。題名から決める(front matter の kind で直せる)
KINDS = {"fix": "直す", "pick": "選ぶ", "set": "設定する", "know": "知る"}
KIND_RE = [("know", r"の意味とは|用語の意味|の意味と|危険？|は安全？"), ("fix", r"直し方|対処|失敗|認識しない|映らない|固まる|フリーズ|が高い|カクつ|うるさい|聞き取りにくい|つながらない|上がらない|入れ替わった|の原因|重い(とき|？|\?)"),
           ("pick", r"選び方|おすすめ|どっち|どちら|必要[?？]|買い時|違い|比較"),
           ("set", r"設定|使い方|方法|手順|入れ方|消し方|やり方|変え方|決め方|編集|始めるには|効果|見方|調べ方")]
ZK = {}   # PC設定大全の「効果・難しさ・安全」を、記事の頭でも使う


def kind(p):
    if p.get("kind") in KINDS:
        return p["kind"]
    return next((k for k, r in KIND_RE if re.search(r, p["title"])), "know")


def hub(k):
    """ゲームのまとめのページ"""
    return f'/games/{GAME[k].get("id") or k}/'


def load_zukan():
    z = yaml.safe_load(open(os.path.join(B.ROOT, "data", "zukan.yml"), encoding="utf-8"))
    ZK.clear()
    ZK.update({it["id"]: it for ch in z["chapters"] for it in ch["items"] if "id" in it})


def one_line(p, n=62):
    """一覧やまとめに添える、何が分かるかの1行"""
    ss = [x for x in re.split(r"(?<=。)", p["description"]) if x]
    t = ss[0]
    if len(ss) > 1 and len(t) < 34:   # 「〜を解説。」だけの1文目には、2文目も足す
        t = ss[1] if re.search(r"(解説|説明|紹介|案内)(します)?。$", t) else t + ss[1]
    if len(t) <= n:
        return t
    c = max(t.rfind("、", 0, n), t.rfind("・", 0, n))
    return (t[:c] if c > n * .55 else t[:n - 1]) + "…"


# ---------- 索引(検索・一覧の絞り込み・履歴で使う) ----------
def cover_bits(p):
    h = B.cover(p)
    m = re.search(r'class="thumb cov (cv\d) (cp\d)".*?style="([^"]*)"', h)
    t = re.search(r'<span class="cov-t" lang="ja">(.*?)</span></span></div>$', h).group(1)
    mi = (int(hashlib.md5(str(p["id"]).encode()).hexdigest()[:8], 16) // 3) % 3
    return [m.group(1) + " " + m.group(2), m.group(3), mi, t]


def body_words(p):
    """本文にだけ出てくる固有の言葉(英数字とカタカナ)。検索で本文の言葉にも当たるようにする。"""
    t = re.sub(r"https?://\S+|\{\{[^}]*\}\}|/[\w\-/%.]+", " ", p["_md"])
    ws = Counter(w for w in re.findall(r"[A-Za-z][A-Za-z0-9.+\-]{2,24}|[ァ-ヴー]{3,}|0x[0-9A-Fa-f]+", t))
    head = p["title"] + p["description"]
    return " ".join(w for w, _ in ws.most_common(90) if w not in head)


def full_name(brand, name):
    """メーカー名 + 製品名。「Logicool G」と「G PRO X」のように重なる言葉は1つにする。"""
    b, n = brand.split(), name.split()
    if name.lower().startswith(brand.lower()):
        return name
    if b[-1].lower() == n[0].lower():
        return " ".join(b[:-1] + n)
    return f"{brand} {name}"


PROD = {}


def tagged(posts, k):
    """そのゲームの記事ぜんぶ(題名が専用のものと、本文でふれているもの)。本数はどの画面でもこの数を出す。"""
    return [p for p in posts if k in p["_games"]]


def own(posts, k):
    """そのゲームが題名に入っている記事(無ければ、タグなどで結びつく記事)。件数はどこでもこれで数える"""
    return [p for p in posts if k in p["_game_main"]] or [p for p in posts if k in p["_games"]]



def _pn(s):
    return re.sub(r"\(.*?\)|[^0-9a-zぁ-んァ-ヶー一-龥]", "", html.unescape(re.sub(r"<[^>]+>", "", s)).lower().replace("logitech", "logicool"))


def write_index(posts, games):
    global IX_V, PR_V
    rows = []
    for p in posts:
        hs = [re.sub(r"[*`]|\{[^}]*\}", "", x).strip() for x in re.findall(r"^#{2,3} (.+)$", p["_md"], re.M)]
        rows.append({"i": p["id"], "t": p["title"], "s": p["section"], "d": p["date"], "u": p["updated"], "x": p["description"][:90],
                     "k": p["_topics"], "g": p["_games"], "a": p["tags"], "h": hs, "w": body_words(p), "c": cover_bits(p), "o": one_line(p), "z": p["_kind"]})
    pages = [("困りごとから探す", "/trouble/", "Pingが高い、カクつく、故障かもなど、症状から記事とツールへ", "トラブル 症状"),
             ("勝ちに直結するPC設定大全", "/aim/", "効果・難しさ・安全つきで、設定を63種類の図鑑に", "おすすめ設定 最適化 まとめ 図鑑"),
             ("ゲーム別に探す", "/games/", "ゲームごとのまとめと、FPSゲーム図鑑", "シューター 一覧 無料ゲーム 図鑑"),
             ("ラグ対策ツールの選び方", "/lag/", "GearUP Booster と ExitLag の違い(PR)", "GPN 経路 ping"),
             ("話題・ゲームから探す", "/topics/", "記事を話題とゲームごとに並べた一覧", "タグ カテゴリー 索引"),
             ("あとで読む・履歴", "/saved/", "あとで読むに入れた記事と、最近読んだ記事", "しおり ブックマーク 保存 続き"),
             ("お問い合わせ", "/contact/", "使い方や困りごとの調べかたの案内" if not B.SITE["contact"] else "フォームから送れます", "問い合わせ 連絡 連絡先 メール 質問 要望 間違い")]
    ix = {"v": 1, "sec": {k: v[1] for k, v in B.SECTIONS.items()}, "seck": {k: v[0] for k, v in B.SECTIONS.items()}, "motif": B.COVER_MOTIF,
          "topic": {t["key"]: t["name"] for t in G["topics"]}, "game": {g["key"]: g["name"] for g in G["games"]},
          "posts": rows,
          "tools": [{"k": t["key"], "t": t["short"], "u": t["url"], "x": B.TOOL_ONE.get(t["key"], ""), "w": " ".join(t["can"] + t["words"] + [t["name"]] + (t.get("find") or [])), "o": t["obj"] or "x"} for t in B.TOOLS]
          + [{"k": "tuner", "t": "AIM TUNER(Windows用ソフト)", "u": B.TUNER["article"], "x": "PC の設定と回線をまとめて診断", "w": "診断 最適化 ソフト ダウンロード 回線テスト 回線速度", "o": "monitor"}],
          "trouble": [{"t": t["name"], "u": f'/trouble/{t["key"]}/', "x": t["lead"], "w": t.get("words") or "", "r": list(t["read"])[:3]} for t in G["troubles"]],
          "pages": [{"t": a, "u": b, "x": c, "w": d} for a, b, c, d in pages],
          "kind": KINDS, "hub": {k: hub(k) for k in GAME}, "hn": {k: len(tagged(posts, k)) for k in GAME}, "ho": {k: len(own(posts, k)) for k in GAME},
          "games": [{"t": g["name"], "u": f'/games/#g-{g["id"]}', "x": g.get("one") or "", "w": " ".join(x for x in (g.get("name_en"), g.get("short")) if x),
                     "k": next((x["key"] for x in G["games"] if x.get("id") == g["id"]), None)} for g in games],
          "alias": G["aliases"]}
    js = json.dumps(ix, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(B.ROOT, "assets", "search.json"), "w", encoding="utf-8").write(js)
    IX_V = hashlib.md5(js.encode()).hexdigest()[:8]
    Y = B.yaml.safe_load(open(os.path.join(B.ROOT, "data", "yomi.yml"), encoding="utf-8"))
    yo = lambda n: " ".join(dict.fromkeys(str(Y[w]) for w in re.findall(r"[a-z0-9][a-z0-9'\-]*", n.lower()) if w in Y))
    # 比較ツールに入っている製品の名前(検索から、その製品のくわしい情報を開く)
    out = []
    for key, d, url in (("mc", "mouse-compare/js/mice.js", "/app/mouse-compare/"), ("kc", "keyboard-compare/js/data.js", "/app/keyboard-compare/"),
                        ("mcmp", "monitor-compare/js/monitors.js", "/app/monitor-compare/"), ("hs", "headset-compare/js/data.js", "/app/headset-compare/"),
                        ("pad", "pad/js/pads.js", "/app/pad/"), ("mix", "mixamp-compare/js/data.js", "/app/mixamp-compare/")):
        f = os.path.join(B.ROOT, "app", d)
        if not tool(key) or not os.path.exists(f):
            continue
        s = open(f, encoding="utf-8").read()
        data = json.loads(s[s.index("=") + 1:].rstrip().rstrip(";"))
        for m in data:   # 記事の表に出てくる製品名から、比較ツールのその機種へつなぐ
            for n in {_pn(m["name"]), _pn(full_name(m["brand"], m["name"])), _pn(m["brand"] + m["name"])}:
                if len(n) >= 5:
                    PROD.setdefault(n, []).append((key, url, m["id"]))
        out.append({"k": key, "t": tool(key)["short"].replace("比較", ""), "u": url, "p": [[m["id"], n, yo(n)] for m in data for n in [full_name(m["brand"], m["name"])]]})
    if tool("pc"):   # グラボと CPU の型番。性能と相性のツールを、その型番を選んだ状態で開く
        s = open(os.path.join(B.ROOT, "app", "pc", "js", "data.js"), encoding="utf-8").read()
        nm = re.findall(r"(?m)^    \['([^']+)', '(?:NVIDIA|AMD|Intel)'", s)
        for a, t, w in (("gpu", "グラボ", r"GeForce|Radeon|Arc"), ("cpu", "CPU", r"Ryzen|Core")):
            out.append({"k": a, "t": t, "u": "/app/pc/", "q": a, "p": [[n, n, "グラボ" if a == "gpu" else ""] for n in nm if re.match(w, n)]})
    js = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(B.ROOT, "assets", "products.json"), "w", encoding="utf-8").write(js)
    PR_V = hashlib.md5(js.encode()).hexdigest()[:8]


# ---------- 小さな部品 ----------
I = {
    "search": '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    "save": '<path d="M6.5 4h11v16l-5.5-4-5.5 4z"/>',
    "x": '<path d="M5 5l14 14M19 5L5 19"/>',
    "list": '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    "chev": '<path d="M6 9l6 6 6-6"/>',
    "tune": '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
}


def ic(k, cls="ic"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{I[k]}</svg>'


def tile(t, extra="", cls=""):
    """ツール1つの行。分かることを言葉で添える。"""
    can = (f'<i class="nd">{esc(t["need"])}</i>' if t.get("need") else "") + "".join(f"<i>{esc(c)}</i>" for c in t["can"])
    ask = f'<span class="tl-ask">{esc(t["ask"])}</span>' if extra == "ask" and t.get("ask") else ""
    return (f'<a class="tl{" " + cls if cls else ""}" href="{t["url"]}" data-tool="{t["key"]}"><span class="tl-ico">{B.illus.tool_art(t["obj"])}</span><span class="tl-b">{ask}<b>{esc(t["short"])}</b>'
            f'<span class="tl-d">{esc(B.TOOL_ONE.get(t["key"], ""))}</span>' + (f'<span class="tl-can">{can}</span>' if can and extra != "min" else "") + '</span><span class="tl-go" aria-hidden="true">→</span></a>')


def tuner_tile():
    return (f'<a class="tl tl-own" href="{B.TUNER["article"]}"><span class="tl-ico">{B.illus.tool_art("monitor")}</span><span class="tl-b"><b>AIM TUNER</b>'
            '<span class="tl-d">PC の設定と回線をまとめて診断。無料版あり</span><span class="tl-can"><i>無料診断</i><i>元に戻せる</i></span></span><span class="tl-go" aria-hidden="true">→</span></a>')


def groups(min_=False):
    out = ""
    for i, g in enumerate(G["tool_groups"]):
        ts = [tool(k) for k in g["tools"] if tool(k)]
        body = "".join(tile(t, "min" if min_ else "ask", "on-tf" if min_ and t["key"] in ("mouse", "at") else "") for t in ts)
        out += (f'<section class="tg" id="g{i + 1}"><div class="tg-h"><h{3 if min_ else 2}>{esc(g["name"])}</h{3 if min_ else 2}><p>{esc(g["lead"])}</p></div><div class="tg-l">{body}</div></section>')
    return out + f'<section class="tg-own"><h{3 if min_ else 2}>Windows に入れて使うソフト</h{3 if min_ else 2}>{tuner_tile()}</section>'


def test_tiles(skip=(), phone=False):
    """phone: 大きな枠で出しているツールも、枠を出さないスマホのために小さく並べる。"""
    return ("".join(tile(tool(k), "min", "on-tf") for k in skip if tool(k)) if phone else "") + "".join(tile(tool(k), "min") for g in G["tool_groups"][:-1] for k in g["tools"] if tool(k) and k not in skip) + tuner_tile()


def lanes(posts):
    """トップの3つの入口: 直す・選ぶ・ゲーム別。スマホでは切り替えて使う。"""
    fix = "".join(f'<a href="/trouble/{t["key"]}/">{esc(t["name"])}</a>' for t in G["troubles"] if t["key"] not in ("buy", "start"))
    pk = "".join(f'<a href="{t["url"]}"><span class="ln-i">{B.illus.tool_art(t["obj"])}</span><b>{esc(t["short"].replace("比較", ""))}</b><small>{esc(t.get("from") or (t["can"] or [""])[0])}</small></a>' for t in (tool(k) for k in G["tool_groups"][-1]["tools"]) if t)
    x = tool("pc")
    pk += f'<a href="{x["url"]}"><span class="ln-i">{B.illus.tool_art(x["obj"])}</span><b>グラボ・CPU</b><small>出るfpsから</small></a><a class="ln-w" href="/archives/?k=pick"><b>選び方の記事</b><small>5選・比較</small></a>'
    gm = ""
    for g in G["games"]:
        n = len(tagged(posts, g["key"]))
        gm += f'<a href="{hub(g["key"])}" style="--gc:{g["color"]}">{esc(g["name"])}<small>{n}</small></a>' if n else ""
    L = [("fix", "直す", "いま困っていること", fix, '<a href="/trouble/">困りごとの一覧</a>'), ("pick", "選ぶ", "買う前に、合うものをしぼる", pk, '<a href="/trouble/buy/">迷ったら、条件から</a>'),
         ("game", "ゲーム別", "設定・Ping・感度のまとめ", gm, '<a href="/games/">ほかのゲーム</a>')]
    tabs = '<div class="ln-t" role="tablist" aria-label="探し方">' + "".join(f'<button type="button" role="tab" id="lt-{k}" aria-controls="ln-{k}" aria-selected="{"true" if i == 0 else "false"}"{"" if i == 0 else " tabindex=-1"}>{t}</button>' for i, (k, t, *_) in enumerate(L)) + "</div>"
    pan = "".join(f'<section class="ln-c{" on" if i == 0 else ""}" id="ln-{k}" aria-labelledby="lh-{k}"><h2 id="lh-{k}">{t}<small>{d}</small></h2><div class="ln-l ln-{k}">{h}</div><p class="ln-m">{m}</p></section>' for i, (k, t, d, h, m) in enumerate(L))
    return f'<div class="ln google-anno-skip">{tabs}<div class="ln-g">{pan}</div><a class="ln-s" href="/trouble/start/"><small>はじめての人へ</small><b>これからPCでFPSを始める</b><span>必要なPCから最初の感度まで、4つの記事を順番に</span><i aria-hidden="true">→</i></a></div>'


def trouble_chips(cls="tr-chips"):
    return f'<nav class="{cls}" aria-label="困りごとから探す">' + "".join(
        f'<a href="/trouble/{t["key"]}/"><span class="ch-l">{esc(t["name"])}</span><span class="ch-s">{esc(t["short"])}</span></a>' for t in G["troubles"]) + "</nav>"


# ---------- 記事の頭: 結論のカード ----------
LV = {1: "やさしい", 2: "ふつう", 3: "上級"}
RK = {0: ("ok", "元に戻しやすい"), 1: ("warn", "元の値を控えてから"), 2: ("adv", "復元ポイントを作ってから")}
EFF = {1: "小さめ", 2: "中くらい", 3: "大きい"}


QK = None
_ht = lambda s: re.sub(r"[\s`*]", "", html.unescape(re.sub(r"<[^>]+>", "", s)))


def quick(p, h):
    """早見表(data/quick.json)。quick=結論カードに置く表、links=本文にある症状の表の行から、直す章への近道。(表のHTML, 本文, 近道を付けたか)"""
    global QK
    if QK is None:
        QK = json.load(open(os.path.join(B.ROOT, "data", "quick.json"), encoding="utf-8"))
    ids = {_ht(t): i for i, t in reversed(re.findall(r'<h[23] id="([^"]+)">(.*?)</h[23]>', h, re.S))}
    q, out = QK["quick"].get(str(p["id"])), ""
    if q:
        rows_ = [(a, b, ids.get(_ht(c))) for a, b, c in q["r"]]
        for a, b, c in rows_:
            if not c:
                print(f'  注意: data/quick.json の {p["id"]}「{a}」の飛び先の見出しが、記事にありません')
        li = "".join(f'<li><a href="#{c}"><span>{esc(a)}</span><b>{esc(b)}</b><i aria-hidden="true">↓</i></a></li>' for a, b, c in rows_ if c)
        out = f'<div class="qk google-anno-skip"><p class="qk-t">{esc(q["t"])}</p><ul>{li}</ul></div>'
    did = False
    for hd, go in (QK["links"].get(str(p["id"])) or {}).items():
        i = next((m.end() for m in re.finditer(r"<h[23] id[^>]*>(.*?)</h[23]>", h, re.S) if _ht(m.group(1)) == _ht(hd)), -1)
        m = re.compile(r"<tbody>.*?</tbody>", re.S).search(h, i) if i > 0 else None
        if not m:
            continue
        it = iter(go)

        def row(x):
            c = next(it, None)
            c = c and ids.get(_ht(c))
            if not c:
                return x.group(0)
            k = x.group(0).rindex("</td>")
            return x.group(0)[:k] + f' <a class="row-go" href="#{c}">くわしい章へ ↓</a>' + x.group(0)[k:]
        h = h[:m.start()] + re.sub(r"<tr>.*?</tr>", row, m.group(0), flags=re.S) + h[m.end():]
        did = True
    return out, h, did


def answer(p, h):
    """導入の1段落目(結論)を、題名のすぐ下のカードにする。やること・確かめる・元に戻す・先に測るツールへの近道を付ける。(カード, 残りの本文) を返す"""
    qk, h, linked = quick(p, h)
    cutp = h.find("<h2")
    intro = h[:cutp] if cutp > 0 else h
    m = next((m for m in re.finditer(r"<p>(.*?)</p>", intro, re.S) if "<img" not in m.group(1) and len(re.sub(r"<[^>]+>", "", m.group(1))) > 24), None)
    if not m:
        return "", h
    txt = re.sub(r"^\s*結論から(?:言う|いう|書く)と、\s*", "", m.group(1))
    h = h[:m.start()] + h[m.end():]
    z = ZK.get(p["id"])
    facts = ""
    if z and p["_kind"] in ("fix", "set"):   # 選び方・読み物に「難しさ」は合わない
        rk = RK[z["risk"]]
        facts = (f'<dl class="ans-f"><div><dt>効果</dt><dd>{EFF[z["eff"]]}</dd></div><div><dt>難しさ</dt><dd>{LV[z["lvl"]]}</dd></div>'
                 f'<div><dt>安全さ</dt><dd class="rk-{rk[0]}">{rk[1]}</dd></div></dl>')
    hs = [(i, re.sub(r"<[^>]+>", "", t)) for i, t in re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', h, re.S)]
    use, go = set(), []

    def pick(k, pat, skip=None):
        x = next((x for x in hs if x[0] not in use and re.search(pat, x[1]) and not (skip and re.search(skip, x[1]))), None)
        if x:
            use.add(x[0])
            go.append((hs.index(x), k, f"#{x[0]}", x[1]))
    if p["_kind"] == "pick":
        pick("くらべる", r"比較|早見表|機種|おすすめ|の違い", r"^比較(する|の)前")
    pick("見分ける", r"早見表|見分け|切り分け|どれに|診断")
    if not (linked and go):   # 症状の表の行から章へ飛べる記事は、「やること」を1つに決めつけない
        pick("やること", r"^(\d+\.|手順)|の手順|入れ方|直し方|直す順番|設定方法", r"元に戻|確かめ|よくある|選び方|外し方|消し方|削除")
    if not (linked and go) and not any(x[1] == "やること" for x in go):
        pick("やること", r"手順|直し方|入れ方|設定(?:する|の|を)|変え方|使い方|下げ方|選び方|対処|方法|上げ方|直す|見直", r"元に戻|確かめ方$|よくある|とは")
    pick("確かめる", r"確かめ|確認|測")
    pick("元に戻す", r"戻す|戻し方|外し方")
    go = [x[1:] for x in sorted(go)][:3]
    if qk:
        go = []
    t = tools_for(p)
    if p["_kind"] == "pick":
        t = sorted(t, key=lambda k: k not in ("mc", "kc", "mcmp", "hs", "pad", "mix"))
    elif p["_kind"] == "know":   # 読み物は、題名と関係のあるツールだけ
        t = [k for k in t if any(w in p["title"] for w in tool(k)["words"] if len(w) > 2)]
    li = "".join(f'<li><a href="{a}"><small>{k}</small><b>{esc(html.unescape(n))}</b><i aria-hidden="true">↓</i></a></li>' for k, a, n in go)
    if t:
        x = tool(t[0])
        li += f'<li><a class="ans-t" href="{x["url"]}"><small>無料ツール</small><b>{esc(x["short"])}</b><i aria-hidden="true">→</i></a></li>'
    return (f'<section class="ans" aria-label="結論"><p class="ans-k">結論</p><p class="ans-p">{txt}</p>{facts}{qk}' + (f'<ul class="ans-l google-anno-skip">{li}</ul>' if li else "") + "</section>"), h


def tables(h):
    """表: スマホで横に動かさずに読めるように、列の数と文の長さで組み方を変える。"""
    vl = lambda x: B.vlen(html.unescape(re.sub(r"<[^>]+>", "", x)).strip())

    def one(m):
        t, hits = m.group(0), []

        def prod(c):
            v = PROD.get(_pn(c.group(2))) or []
            if len(v) != 1 or "<a " in c.group(2):
                return c.group(0)
            hits.append(v[0])
            return f'<tr>{c.group(1)}<a href="{v[0][1]}?show={v[0][2]}">{c.group(2)}</a></td>'
        t = re.sub(r"<tr>(\s*<td[^>]*>)(.*?)</td>", prod, t, flags=re.S)
        ks = [x for x in hits if x[0] == hits[0][0]]
        more = ""
        if len(ks) >= 2 and ks[0][0] in ("mc", "kc", "mcmp"):
            tl = tool(ks[0][0])
            more = f'<p class="t-cmp"><a href="{tl["url"]}?{"&amp;".join("m=" + x[2] for x in ks[:3])}#{tl["tabs"]["vs"][0]}">{esc(tl["short"])}で、上の{min(3, len(ks))}つを並べて見る →</a></p>'
        head = re.search(r"<thead>.*?</thead>", t, re.S)
        ths = re.findall(r"<th[^>]*>(.*?)</th>", head.group(0), re.S) if head else []
        rows = [re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r_, re.S) for r_ in re.findall(r"<tr>(.*?)</tr>", t[head.end():] if head else t, re.S)]
        n = max([len(r_) for r_ in rows] + [len(ths), 1])
        w = [max([vl(r_[i]) for r_ in rows if i < len(r_)] + [vl(ths[i]) if i < len(ths) else 0]) for i in range(n)]
        if n == 2 and head and w[1] > 26 and len(rows) > 2:   # 左が細く折れないように、スマホでは縦に積む
            cls = "t-card"
        elif n <= 2 or n == 3 and sum(w) <= 20:
            cls = "t-fit"
        elif n == 3 or n == 4 and max(w) > 16 or n in (4, 5) and len(rows) <= 6 and head:
            cls = "t-card"
        else:
            cls = "t-wide"
            t = re.sub(r"<td>(.*?)</td>", lambda c: f'<td class="nb">{c.group(1)}</td>' if vl(c.group(1)) <= 9 else c.group(0), t, flags=re.S)
        if cls == "t-card":
            lab = [re.sub(r"<[^>]+>", "", x) for x in ths]
            if n == 2 and len(lab) == 2 and len(lab[1]) < 5:   # 2列の表で「内容」などを毎行くり返さない
                lab[1] = ""

            def row(mm):
                k = [-1]

                def cell(c):
                    k[0] += 1
                    return f'<td data-l="{lab[k[0]] if k[0] < len(lab) else ""}"' + c.group(1)
                return "<tr>" + re.sub(r"<td([^>]*>)", cell, re.sub(r"(<td[^>]*>)(.*?)</td>", r'\1<div class="cc">\2</div></td>', mm.group(1), flags=re.S)) + "</tr>"
            t = t[:head.end()] + re.sub(r"<tr>(.*?)</tr>", row, t[head.end():], flags=re.S) if head else t
        return t.replace("<table>", f'<table class="{cls}">', 1) + more

    def hd(m):   # 見出しが製品名そのものなら、比較ツールのその機種へ
        v = PROD.get(_pn(re.sub(r"^\d+[.．、]\s*", "", m.group(2)))) or []
        return m.group(0) + (f'\n<p class="h-cmp"><a href="{v[0][1]}?show={v[0][2]}">{"つながる機械と仕様" if v[0][0] == "hs" else "大きさ・仕様・似た製品"}を見る →</a></p>' if len(v) == 1 else "")
    h = re.sub(r"<h([23])[^>]*>(.*?)</h\1>", hd, h)
    return re.sub(r"<table>.*?</table>", one, h, flags=re.S)


_NEXT = None


def finish(p, posts, by_id, inline=None, tools=True):
    """記事の終わり: 次の1本 + 分かれ道の2本 + 調べるツール + まとめへの近道。
    行き先は data/next.json に1本ずつ決めてある(理由の言葉つき)。無い記事は、関係の深い順から選ぶ。"""
    global _NEXT
    if _NEXT is None:
        f = os.path.join(B.ROOT, "data", "next.json")
        _NEXT = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
    go = [(by_id[i], w) for i, w in _NEXT.get(str(p["id"]), []) if i in by_id and i != p["id"]]
    here_ = {int(x) for x in re.findall(r"\{\{card (\d+)", p["_md"])}   # 本文の途中でカードにした記事は、終わりでくり返さない
    go = [x for x in go if x[0]["id"] not in here_] or go
    if not go:
        rel = related(p, posts, 8)
        main = p["_topics"][0] if p["_topics"] else None
        nx = next((q for q in rel if main and main in q["_topics"]), rel[0] if rel else None)
        go = [(q, "") for q in ([nx] if nx else []) + [q for q in rel if q is not nx and set(q["_topics"]) & set(p["_topics"])][:2]]
    if not go:
        return ""
    nx, why = go[0]
    li = "".join(f'<li><a href="{q["path"]}" data-post="{q["id"]}">' + (f"<small>{esc(w)}</small>" if w else "") + f'<span>{esc(q["title"])}</span></a></li>' for q, w in go[1:3])
    ways = [(hub(g), f'{GAME[g]["name"]}のまとめ') for g in p["_game_main"][:2]]
    tr = next((t for t in G["troubles"] if p["id"] in t["read"]), None) or next((t for t in G["troubles"] if p["_topics"] and t["more"][0] == p["_topics"][0]), None)
    if tr:
        ways.append((f'/trouble/{tr["key"]}/', f'困りごと「{tr["short"]}」'))
    if p["_topics"]:
        ways.append((f'/archives/?t={p["_topics"][0]}', f'{TOPIC[p["_topics"][0]]["name"]}の記事 {sum(1 for q in posts if p["_topics"][0] in q["_topics"])}本'))
    else:
        ways.append((f'/{p["section"]}/', f'{B.SECTIONS[p["section"]][1]}の記事'))
    w = "".join(f'<a href="{a}">{esc(n)}</a>' for a, n in ways)
    tl = [k for k in tools_for(p) if k != inline]   # 本文の途中で案内したツールはくり返さない
    if p["_kind"] == "know":   # 言葉の意味を調べに来た人に、関係のないツールは出さない
        tl = [k for k in tl if any(x in p["title"] for x in tool(k)["words"] if len(x) > 2)]
    tw = "".join(f'<a href="{tool(k)["url"]}">{esc(tool(k)["short"])}</a>' for k in tl[:2]) if tools else ""
    tw = f'<p class="fin-w fin-tl"><span>無料ツールで確かめる</span>{tw}</p>' if tw else ""
    return (f'<nav class="fin" aria-label="次に読む"><a class="fin-1" href="{nx["path"]}" data-post="{nx["id"]}" data-sec="{nx["section"]}"><span class="fin-k">次に読む' + (f'<em>{esc(why)}</em>' if why else "") + f'</span><b>{esc(nx["title"])}</b><span class="fin-d">{esc(one_line(nx, 70))}</span><i aria-hidden="true">→</i></a>'
            + (f'<ul>{li}</ul>' if li else "") + tw + f'<p class="fin-w"><span>まとめて見る</span>{w}</p></nav>')


# ---------- ヘッダーとメニュー ----------
def header(cur, active):
    """上の帯。入口は「困りごと・ゲーム別・選ぶ・測る・記事」の5つ。スマホでは同じ5つを、開いて使う。"""
    p, sec = cur["path"], cur["sec"]
    on = lambda c: ' aria-current="page"' if c else ""
    here = lambda c: " is-here" if c else ""
    lk = lambda href, name, sub="": f'<a href="{href}"{on(p == href)}><b>{esc(name)}</b>' + (f"<small>{esc(sub)}</small>" if sub else "") + "</a>"
    tr = "".join(lk(f'/trouble/{t["key"]}/', t["name"]) for t in G["troubles"])
    gm = "".join(f'<a href="{hub(g["key"])}"{on(p == hub(g["key"]))}><b>{esc(g["name"])}</b></a>' for g in G["games"])
    tl = lambda i: "".join(f'<a href="{t["url"]}"{on(p == t["url"])}><b>{esc(t["short"])}</b><small>{esc(B.TOOL_ONE.get(t["key"], ""))}</small></a>' for t in (tool(k) for k in i) if t)
    pick, test = G["tool_groups"][-1]["tools"], [k for g in G["tool_groups"][:-1] for k in g["tools"]]
    secs = "".join(f'<a href="/{k}/"{on(p.startswith(f"/{k}/") or sec == k)}><b>{B.SECTIONS[k][1]}</b><small>{esc(SEC_ONE[k])}</small></a>' for k in B.SECTIONS if k in active)
    ga = p.startswith("/games/") or p in {hub(k) for k in GAME}
    art = p != B.TUNER["article"] and (sec in B.SECTIONS or p.startswith(("/archives/", "/topics/", "/saved/", "/aim/")))
    urls = lambda ks: {tool(k)["url"] for k in ks if tool(k)}
    box = lambda i, name, act, cls, body, foot="": (f'<div class="nv-g{here(act)}"><button type="button" aria-expanded="false" aria-controls="nv-{i}">{name}{ic("chev", "nv-ch")}</button>'
                                                   f'<div class="nv-p {cls}" id="nv-{i}"><div class="nv-l">{body}</div>' + (f'<div class="nv-row">{foot}</div>' if foot else "") + "</div></div>")
    return f"""<a class="skip" href="#main">本文へスキップ</a><header class="site google-anno-skip"><i class="rp" aria-hidden="true"></i><div class="in">
  {B.logo()}
  <nav id="gnav" aria-label="メイン">
    {box("tr", "困りごと", p.startswith("/trouble/"), "nv-1", tr, '<a href="/trouble/">困りごとの一覧</a>')}
    {box("gm", "ゲーム別", ga, "nv-2", gm, '<a href="/games/">すべてのゲーム(図鑑)</a>')}
    {box("pk", "選ぶ", p in urls(pick), "nv-2", tl(pick) + f'<a href="{tool("pc")["url"]}"><b>グラボ・CPU</b><small>組み合わせと、出る fps の目安</small></a>', '<a href="/device/">デバイスの記事</a><a href="/app/">無料ツール一覧</a>')}
    {box("ts", "測る・計算", p in urls(test) or p == "/app/", "nv-2", tl(test), f'<a href="{B.TUNER["article"]}">AIM TUNER(Windows用ソフト)</a><a href="/app/">無料ツール一覧</a>')}
    {box("ar", "記事", art, "nv-2", secs, f'<a href="/archives/"{on(p == "/archives/")}>すべての記事</a><a href="/aim/"{on(p == "/aim/")}>PC設定大全(効果と安全さで選ぶ図鑑)</a><a href="/topics/"{on(p == "/topics/")}>話題の索引</a><a href="/saved/"{on(p == "/saved/")}>あとで読む・履歴</a>')}
    <a class="nv-x" href="{B.TUNER["article"]}"{on(p == B.TUNER["article"])}>AIM TUNER</a><a href="/lag/" class="nv-x nav-lag"{on(p == "/lag/")}>ラグ対策<small>PR</small></a>
    <a class="nv-sv" href="/saved/"{on(p == "/saved/")}>あとで読む・履歴</a>
  </nav>
  <button class="find-btn" type="button" data-find aria-label="サイトの中を探す" aria-keyshortcuts="/">{ic("search")}<span>探す</span><kbd aria-hidden="true">/</kbd></button>
  <button class="nav-btn" type="button" aria-expanded="false" aria-controls="gnav" aria-label="メニューを開く"><span></span><span></span><span></span></button>
</div></header>"""


SEC_ONE = {"pc": "Windows・グラボ・パーツ", "fps": "ゲーム別・感度・上達・用語", "network": "Ping・ラグ・Wi-Fi", "device": "マウス・モニター・音", "journal": "ゲームの外の話"}


def scripts():
    return f'<noscript><style>.fd{{display:none}}</style></noscript>\n<script>window.UAIM={{ix:"/assets/search.json?v={IX_V}",pr:"/assets/products.json?v={PR_V}"}}</script>\n<script defer src="/assets/site.js?v={JS_V}"></script>'


# ---------- 一覧の絞り込み ----------
def finder(posts, scope=None):
    """一覧の上に置く、言葉・話題・ゲーム・並べ替えの絞り込み。動きは site.js(JS が無いときは出さない)。"""
    ct, cg = Counter(k for p in posts for k in p["_topics"]), Counter(k for p in posts for k in p["_games"])
    if len(posts) < 8:
        return ""
    chip = lambda n, k, name, c: f'<button type="button" data-{n}="{k}" aria-pressed="false">{esc(name)}<span>{c}</span></button>'
    tp = "".join(chip("t", t["key"], t["name"], ct[t["key"]]) for t in sorted(G["topics"], key=lambda t: -ct[t["key"]]) if 0 < ct[t["key"]] < len(posts))
    gm = "".join(chip("g", g["key"], g["name"], cg[g["key"]]) for g in sorted(G["games"], key=lambda g: -cg[g["key"]]) if 0 < cg[g["key"]] < len(posts))
    ck = Counter(p["_kind"] for p in posts)
    kn = "".join(chip("k", k, v, ck[k]) for k, v in KINDS.items() if 0 < ck[k] < len(posts))
    row = lambda name, h: f'<div class="fd-row" data-r="{name}"><span id="fd-{name}">{name}</span><div class="fd-chips" role="group" aria-labelledby="fd-{name}">{h}</div></div>' if h else ""
    return (f'<form class="fd google-anno-skip" role="search" data-scope="{esc(json.dumps(scope or {}, ensure_ascii=False))}" >'
            f'<div class="fd-top"><label class="fd-q">{ic("search")}<input type="search" name="q" placeholder="この一覧を言葉でしぼる" aria-label="この一覧を言葉でしぼる" autocomplete="off" enterkeyhint="search"></label>'
            '<button type="button" class="fd-t" aria-expanded="false">' + ic("tune") + '<span>種類・話題・ゲーム</span>' + ic("chev") + '</button><label class="fd-s"><span>並べ替え</span><select name="s"><option value="">新しい順</option><option value="u">更新順</option><option value="o">古い順</option></select></label></div>'
            f'{row("種類", kn) if kn.count("<button") > 1 else ""}{row("話題", tp)}{row("ゲーム", gm) if gm.count("<button") > 1 else ""}'
            f'<button type="button" class="pn-go"><b>{len(posts)}</b>本を見る</button><p class="fd-n" role="status" aria-live="polite"><b>{len(posts)}本</b><span class="fd-on"></span><button type="button" class="fd-x" hidden>条件をすべて外す</button></p></form>')


# ---------- ページ ----------
def head(kicker, h1, lead, extra="", crumb=""):
    c = f'<nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><span>{esc(crumb or h1)}</span></nav>'
    return f'<section class="uh"><div class="in">{c}<h1>{esc(h1)}</h1><p class="uh-d">{esc(lead)}</p>{extra}</div></section>'


def game_links(posts, more=True):
    out = ""
    for g in G["games"]:
        ps = tagged(posts, g["key"])
        if ps:
            out += (f'<a class="gl" style="--gc:{deep(g["color"])}" href="{hub(g["key"])}"><b>{esc(g["name"])}</b><small>{esc(g.get("ja") or "")}</small><span>{len(ps)}本</span></a>')
    return out if not more else out + f'<a class="gl gl-all" href="/games/"><b>ほかのゲーム</b><small>図鑑で{len([g for g in B.load_games() if g.get("status") != "ended"])}タイトルから探す</small></a>'


def crumbs(*xs):
    n = len(xs)
    return '<nav class="crumb" aria-label="パンくず"><a href="/">トップ</a>' + "".join(f'<span>›</span><a href="{a}">{esc(t)}</a>' if i < n - 1 else f"<span>›</span><span>{esc(t)}</span>" for i, (t, a) in enumerate(xs)) + "</nav>"


def rows(ps, by=None):
    """記事の行: 種類の札・題名・何が分かるか"""
    return '<ul class="rows">' + "".join(
        f'<li><a href="{p["path"]}" data-post="{p["id"]}"><i class="kd kd-{p["_kind"]}">{KINDS[p["_kind"]]}</i><b>{esc((by or {}).get(p["id"]) or p["title"])}</b><span>{esc(p["title"] if (by or {}).get(p["id"]) else one_line(p))}</span></a></li>' for p in ps) + "</ul>"


# ゲームのまとめの中の分け方: (見出し, 話題, 困りごと)。上から順に、最初に合ったところへ入れる
HUB_G = [("ラグ・Ping", ("ping", "line"), "ping"), ("fps・カクつき・画質", ("fps", "gpu", "delay"), "fps"), ("感度・エイム・上達", ("aim", "mouse", "kb"), "aim"),
         ("音", ("sound",), "sound"), ("起動・エラー・安全", ("safe", "windows", "parts"), "crash"), ("用語・そのほか", (), None)]
TURN = {"valorant": "valorant", "apex": "apex", "cs2": "cs2", "ow": "ow2", "fortnite": "fortnite", "rivals": "marvel", "tarkov": "tarkov", "arc": "arc", "finals": "finals"}


def game_pages(posts, by_id):
    """ゲームごとのまとめ(/games/<id>/)。記事が増えると自動で増える。"""
    zk = {g["id"]: g for g in B.load_games()}
    urls = []
    for g in G["games"]:
        ps = own(posts, g["key"])
        if not ps:
            continue
        ps.sort(key=lambda p: (g["key"] not in p["_game_main"], -int(p["date"].replace("-", ""))))
        name, z = g["name"], zk.get(g.get("id")) or {}
        left, secs, toc_, seen_ = list(ps), "", [], set()
        for t, keys, tr in HUB_G:
            mine = [p for p in left if not keys or (p["_topics"] and p["_topics"][0] in keys)]
            left = [p for p in left if p not in mine]
            T = next((x for x in G["troubles"] if x["key"] == tr), None)
            also = [(i, w) for i, w in (T["read"].items() if T and tr in ("ping", "fps", "aim") else []) if i in by_id and by_id[i] not in ps and not (g["key"] in by_id[i]["_games"] and seen_.add(i))][:max(0, 3 - len(mine))]
            if not mine and not also:
                continue
            i = f"h{len(toc_) + 1}"
            toc_.append((i, t))
            secs += (f'<section class="hb-s" id="{i}"><div class="hb-h"><h2>{t}</h2>' + (f'<a href="/trouble/{tr}/">「{esc(T["short"])}」で近いものを選ぶ →</a>' if T else "") + "</div>"
                     + (rows(mine) if mine else "") + (f'<p class="hb-a">どのゲームでも同じ手順</p>{rows([by_id[i] for i, _ in also], dict(also))}' if also else "") + "</section>")
        # 題名やタグには無いが、本文で何度もふれている記事
        n_in = {p["id"]: len(re.findall(g["match"], p["_md"])) + (3 if g["key"] in p["_games"] else 0) for p in posts if p not in ps}
        touch = sorted([p for p in tagged(posts, g["key"]) if p not in ps], key=lambda p: -n_in[p["id"]])
        if touch:
            toc_.append(("touch", "ふれている記事"))
            secs += f'<section class="hb-s" id="touch"><div class="hb-h"><h2>{esc(name)} にもふれている記事</h2></div>{rows(touch)}</section>'
        act = []
        if g["key"] in TURN:
            act.append((f'/app/aim-turn/?t={TURN[g["key"]]}', "感度を合わせる", f"ほかのゲームの感度を {name} 用に直す"))
        first = next((p for p in ps if p["_topics"] and p["_topics"][0] == "ping" and g["key"] in p["_game_main"]), None)
        act.append((first["path"] if first else "/trouble/ping/", "Ping・ラグを下げる", "サーバー選びから順に" if first else "どこで遅れているかを分ける"))
        act.append(("/app/monitor/", "モニターのHzを測る", "設定どおりに動いているか"))
        act.append(("/app/aim-test/", "エイムを測る", "ゲームと同じ感度で6種目"))
        ah = "".join(f'<a href="{a}"><b>{esc(b)}</b><small>{esc(c)}</small></a>' for a, b, c in act)
        plat = "・".join(B.PLAT[x] for x in z.get("platforms") or [] if x in B.PLAT)
        price = {"free": "基本無料", "paid": "買い切り", "sub": "サブスク"}.get(z.get("price"), "")
        det = "".join(f"<div><dt>{k}</dt><dd>{esc(v)}</dd></div>" for k, v in [("機種", plat), ("料金", price), ("試合の形式", z.get("team") or ""), ("クロスプレイ", z.get("crossplay") or ""), ("アンチチート", z.get("anticheat") or ""), ("開発・運営", " / ".join(dict.fromkeys(x for x in (z.get("dev"), z.get("pub")) if x)))] if v)
        facts = (f'<section class="hb-s hb-f" id="data"><div class="hb-h"><h2>{esc(name)} の基本データ</h2>' + (f'<a href="{esc(z["url"])}" rel="noopener" target="_blank">公式サイト →</a>' if z.get("url") else "") + f'</div><p>{esc(z.get("one") or "")}</p><dl>{det}</dl></section>') if det else ""
        nav = '<nav class="tr-nav google-anno-skip" aria-label="このページの中"><div class="in">' + "".join(f'<a href="#{i}">{t}</a>' for i, t in toc_) + ('<a href="#data">基本データ</a>' if facts else "") + "</div></nav>"
        oth = "".join(f'<a href="{hub(o["key"])}">{esc(o["name"])}</a>' for o in G["games"] if o is not g and any(o["key"] in p["_games"] for p in posts))
        body = (f'<section class="uh hb" style="--gc:{deep(g["color"])}"><div class="in">{crumbs(("ゲーム別", "/games/"), (name, ""))}<h1>{esc(name)}<small>設定・Ping・感度のまとめ</small></h1>'
                f'<p class="uh-d">{esc(name)} の記事{len(ps) + len(touch)}本{f"(専用{len(ps)}本、ふれている{len(touch)}本)" if touch else ""}を、困っていることごとに並べました。</p><nav class="hb-go google-anno-skip" aria-label="よく使うもの">{ah}</nav></div></section>{nav}'
                f'<div class="in hb-b"><a class="hb-1" href="/trouble/start/"><small>始めたばかりなら</small><b>最初にする設定を、順番に4つ</b><span>必要なPC、感度、画面のHz。先にここを済ませると、下の記事が効きます</span><i aria-hidden="true">→</i></a>{secs}{facts}<nav class="hb-o" aria-label="ほかのゲーム"><p>ほかのゲーム</p><div>{oth}<a href="/games/">図鑑で探す</a></div></nav></div>')
        path = hub(g["key"])
        ld = B.ld_tag(B.crumb_ld([("トップ", "/"), ("ゲーム別", "/games/"), (name, path)]))
        B.write(path, B.page(f"{name}の設定・Ping・感度まとめ", body, f"{name} の記事{len(ps) + len(touch)}本を、ラグ・Ping、fps・カクつき、感度・エイムなど困っていることごとに整理。感度の変換やHzの確認ができる無料ツールへの近道も。", path, extra_head=ld))
        urls.append(path)
    return urls


def trouble_page(posts, by_id):
    """困りごと: 一覧(/trouble/)と、困りごとごとのページ(/trouble/<key>/)"""
    nav = lambda key: '<nav class="tr-nav tr-tabs google-anno-skip" aria-label="困りごと"><div class="in">' + "".join(
        f'<a href="/trouble/{t["key"]}/"{" aria-current=page" if t["key"] == key else ""}>{esc(t["short"])}</a>' for t in G["troubles"]) + "</div></nav>"
    cards, urls = "", ["/trouble/"]
    for t in G["troubles"]:
        path = f'/trouble/{t["key"]}/'
        ts = [tool(k) for k in t.get("test") or [] if tool(k)]
        reads = [(by_id[i], w) for i, w in t["read"].items() if i in by_id]
        m = t["more"]
        href = m[2] if len(m) > 2 else f"/archives/?t={m[0]}"
        cnt = lambda k: sum(1 for p in posts if k in p["_topics"])
        more = f'<a class="pill" href="{href}">{esc(m[1])}{"" if len(m) > 2 else f"({cnt(m[0])}本)"} →</a>'
        if t.get("more2"):
            more += f'<a class="pill" href="/archives/?t={t["more2"][0]}">{esc(t["more2"][1])}({cnt(t["more2"][0])}本) →</a>'
        gm = ""
        if t.get("games"):
            gs = [(g, next((p for p in posts if g["key"] in p["_game_main"] and "ping" in p["_topics"]), None)) for g in G["games"]]
            gm = '<section class="tp-s"><h2>ゲームが決まっているなら</h2><p class="tp-d">ゲームごとのサーバーの選び方と、数字の出し方から始められます。</p><div class="tp-g">' + "".join(f'<a href="{p["path"]}">{esc(g["name"])}</a>' for g, p in gs if p) + "</div></section>"
        meas = ""
        if t.get("measure"):
            q = t["measure"]
            meas = f'<div class="tp-m"><p><b>{esc(q["name"])}<i class="pc-t">PCで</i></b>{esc(q["how"])}</p><div class="cd"><pre><code>{esc(q["code"])}</code></pre></div><p class="tp-n">{esc(q["read"])}<a href="{by_id[q["post"]]["path"]}">くわしい見かた →</a></p></div>'
        test = ""
        if ts or meas:
            test = f'<section class="tp-s"><h2>{ {"buy": "条件からしぼりこむ", "start": "使うツール", "sound": "つながる機械から探す"}.get(t["key"], "先に測る")}</h2>{meas}<div class="tl-list">' + "".join(tile(x) for x in ts) + "</div></section>"
        steps = t.get("steps")
        lis = "".join(f'<li><a href="{p["path"]}" data-post="{p["id"]}"><b>{esc(w)}</b><span>{esc(p["title"])}</span><i aria-hidden="true">→</i></a></li>' for p, w in reads)
        read = f'<section class="tp-s"><h2>{"この順に進める" if steps else "近いものを選ぶ"}</h2><ol class="tp-r{" n" if steps else ""}" data-path="{esc(t["name"])}">{lis}</ol></section>'
        order = [read, test, gm] if t["key"] in ("start", "sound") else [test, gm, read]
        body = head("TROUBLE", t["name"], t["lead"], crumb=t["name"]).replace("<span>›</span><span>", '<span>›</span><a href="/trouble/">困りごと</a><span>›</span><span>', 1) + nav(t["key"]) + f'<div class="in tp-b">{"".join(order)}<p class="tp-more">{more}</p></div>'
        B.write(path, B.page(f'{t["name"]}ときの調べ方｜先に測るツールと読む順番' if t["key"] not in ("buy", "start", "aim") else f'{t["name"]}｜ツールと読む順番', body, t["lead"] + "、".join(w.split("。")[0] for _, w in reads[:3]) + "など、状況に合う記事を選べます。", path,
                             extra_head=B.ld_tag(B.crumb_ld([("トップ", "/"), ("困りごと", "/trouble/"), (t["name"], path)]))))
        urls.append(path)
        cards += f'<a class="tc" href="{path}"><b>{esc(t["name"])}</b><span>{esc(t["lead"])}</span><small>' + esc("ツール " + "・".join(x["short"] for x in ts[:2]) if ts else f"まず読む記事 {len(reads)}本") + '</small></a>'
    js = "<script>(function(){var h=location.hash.slice(1);if(/^(" + "|".join(t["key"] for t in G["troubles"]) + ")$/.test(h))location.replace('/trouble/'+h+'/')})()</script>"
    b = head("TROUBLE", "困りごとから探す", "いまの症状に近いものを1つ選んでください。先に測るツールと、読む記事が出ます。") + f'<div class="in"><div class="tcs">{cards}</div><p class="tc-q">近いものがないときは<button type="button" data-find>言葉で探す</button></p></div>'
    B.write("/trouble/", B.page("困りごとから探す｜Ping・カクつき・入力遅延・故障・デバイス選び", b,
                                "Pingが高い、fpsが出ない、撃ち負ける、マウスの調子が悪い、足音がわからない。FPSの困りごとから、先に測るツールと読む記事の順番を案内します。", "/trouble/", extra_head=js + "\n"))
    return urls


def tools_page():
    n = len(B.TOOLS)
    q = '<nav class="uh-j" aria-label="このページの中">' + "".join(f'<a href="#g{i + 1}">{esc(g["name"])}<small>{sum(1 for k in g["tools"] if tool(k))}個</small></a>' for i, g in enumerate(G["tool_groups"])) + "</nav>"
    b = head("FREE TOOLS", "無料ツール一覧", f"{n}個すべて無料・登録なし・インストールなし。スマホでも開けますが、マウスやキーボードを測るツールは PC で開いてください。", q) + \
        f'<div class="in tp"><div class="recent-tools" hidden></div>{groups()}</div>'
    B.write("/app/", B.page("無料ツール一覧｜マウス・キーボード・モニターの診断、感度計算、デバイス比較", b,
                            f"FPSゲーマー向けの無料ツール{n}個の一覧。マウスやモニターの故障・Hzを調べる診断、振り向き計算とエイムテスト、マウス・キーボード・モニター・ヘッドセットの比較を、目的から選べます。", "/app/"))


def topics_page(posts):
    nav = '<nav class="tr-nav google-anno-skip" aria-label="話題"><div class="in">' + "".join(f'<a href="#{t["key"]}">{esc(t["name"])}</a>' for t in G["topics"]) + "</div></nav>"
    body = ""
    for t in G["topics"]:
        ps = [p for p in posts if t["key"] in p["_topics"]]
        if not ps:
            continue
        ps.sort(key=lambda p: (p["_topics"].index(t["key"]), ), )
        li = "".join(f'<li{" class=mo" if i >= 4 else ""}><a href="{p["path"]}" data-post="{p["id"]}">{esc(p["title"])}</a></li>' for i, p in enumerate(ps))
        more = f'<button type="button" class="tx-more" hidden>残り{len(ps) - 4}本も見る</button>' if len(ps) > 4 else ""
        body += (f'<section class="tx" id="{t["key"]}"><div class="tx-h"><h2>{esc(t["name"])}</h2><a href="/archives/?t={t["key"]}">{len(ps)}本を一覧で見る →</a></div><ul>{li}</ul>{more}</section>')
    tags = Counter(t for p in posts for t in p["tags"])
    dup_ = {t["name"] for t in G["topics"]} | {g["name"] for g in G["games"]}   # 話題・ゲームと同じ名前のタグは、上にもうある
    tg = "".join(f'<a href="/archives/tag/{esc(B.tag_slug(t))}/">#{esc(t)}<span>{c}</span></a>' for t, c in tags.most_common() if t not in dup_)
    b = (head("INDEX", "話題・ゲームから探す", "記事を、ゲームと話題ごとに並べました。1本の記事が2つ以上の話題に出ることがあります。")
         + f'<section class="in tx-games" id="games"><h2 class="tx-gh">ゲーム</h2><div class="gls">{game_links(posts)}</div></section>' + nav + f'<div class="in txs">{body}</div>'
         + f'<section class="in tx-tags"><h2 class="tx-gh">すべてのタグ</h2><div class="tagcloud">{tg}</div></section>')
    B.write("/topics/", B.page("話題・ゲームから探す｜記事の索引", b, "AIM UNIVERSITY の記事を、VALORANT・Apex・CS2 などのゲームと、Ping・fps・入力遅延・マウス・モニターなどの話題ごとに並べた索引です。", "/topics/"))


def saved_page():
    b = head("LIBRARY", "あとで読む・履歴", "記録はこのブラウザの中だけに残ります。ほかの端末とは共有されません。", crumb="あとで読む・履歴") + \
        ('<div class="in sv" id="saved"><noscript><p>このページは JavaScript を使います。</p></noscript></div>')
    h = B.page("あとで読む・履歴", b, "しおりを付けた記事と、最近読んだ記事の一覧です。", "/saved/", extra_head='<meta name="robots" content="noindex">\n')
    B.write("/saved/", h)
