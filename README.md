# AIM UNIVERSITY

https://aim.u-aim.com/ の中身です。WordPress(u-aim.com)から移行しました。

- 記事は `content/posts/` の Markdown から `python3 build.py` で生成します(Myon ミュオンと同じ仕組み)。
- 記事の URL は WordPress 時代と同じ `/archives/<ID>/`、カテゴリーとタグも `/archives/category/…/` `/archives/tag/…/` のままです。
- 画像は `wp-content/uploads/` に、元と同じパスで入っています。
- 記事を足す手順は [AUTOPOST.md](AUTOPOST.md) を参照。
- `tools/convert.py` は WordPress の書き出し XML から記事を変換したときのスクリプトです(移行用。ふだんは使いません)。
