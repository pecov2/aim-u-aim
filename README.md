# AIM UNIVERSITY

https://aim.u-aim.com/ の中身です。WordPress(u-aim.com)から移行しました。

- 記事は `content/posts/` の Markdown から `python3 build.py` で生成します(Myon ミュオンと同じ仕組み)。
- 記事の URL は WordPress 時代と同じ `/archives/<ID>/`、カテゴリーとタグも `/archives/category/…/` `/archives/tag/…/` のままです。
- 画像は `wp-content/uploads/` に、元と同じパスで入っています。
- 記事を足す手順は [AUTOPOST.md](AUTOPOST.md) を参照。
- `tools/convert.py` は WordPress の書き出し XML から記事を変換したときのスクリプトです(移行用。ふだんは使いません)。

## 探す・行き来する部分

- `data/guide.yml`: 話題とゲームの分類、困りごと(症状・先に使うツール・読む順番)、ツールの分類、検索で同じ意味に扱う言葉。中身を変えるときはまずここ。
- `data/yomi.yml`: 製品名の英語の読み(「バイパー」で Viper が見つかるように)。比較ツールに製品を足したら、カタカナで呼ばれる名前をここにも足す。
- `data/quick.json`: 記事の頭に置く早見表と、本文の症状の表から章への近道。
- `data/figs.json`: 図の余白と、スマホで縦に積む分け方。`sw` は、縦に積むと「左・右」がずれる言葉のスマホ用の言いかえ。スマホ用の縦長版 `fig-…-m.svg` があれば、そちらが出る。どちらも無い図は、横に動かして読む形になる。
- `data/next.json`: 記事の終わりの「次に読む」。`記事のid: [[行き先のid, どんな人が次に読むか], …]`。もう読んだ記事は、見る人の画面で2番目以下に下がる。
- `data/guide.yml` の `tool_posts`: ツールのページの終わりに出す記事。
- `uiparts.py`: 上のデータからメニュー、困りごと(/trouble/ と /trouble/<key>/)、ゲーム別のまとめ(/games/<ゲーム>/)、記事の頭の結論カード、話題の索引(/topics/)、ツール一覧(/app/)、あとで読む(/saved/)、検索の索引を作る。`build.py` から呼ばれる。
- `assets/site.js`: サイト内検索(「/」キー)、一覧の絞り込み、目次の帯、あとで読む・続きから・読んだ印、コードのコピー。記録は見ている人のブラウザ(localStorage の `uaim.site.v1`)だけに残る。
- `assets/ui.css`: 上の部品の見た目と、`style.css` への上書き。
- `assets/search.json` と `assets/products.json` は `build.py` が作るので、手で直さない。
