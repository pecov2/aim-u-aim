# data/monitors の決まり

`/app/monitor-compare/` のデータ。`build.py` の `build_monitors()` が `app/monitor-compare/js/monitors.js` にまとめる。1機種 = 1オブジェクト、メーカーごとにファイルを分ける。`READY` があるときだけページを出す。
**id は共有リンク(?m=id)に使うので変えない・消さない。**販売が終わったものは消さずに status を変え、successor に後継の id を入れる。
数値は**メーカー公式**(製品ページ・仕様書・公式ストア・公式サポート・国内代理店)。読めないときだけ、販売店や発表記事に載った公式値(basis に書く)。**ほかのサイトの実測値は使わない。**確かめられない項目は null(画面では「—」)。

| キー | 説明 |
|---|---|
| id / name / brand / q | 英小文字とハイフン / ブランド名は入れない / / Amazon・楽天で探す言葉 |
| size / ratio / res / curve | インチ / "16:9" など / [横,縦] / 曲率(平面は 0) |
| hz / hz_note / dual | ふつうの解像度での最大 Hz(OC 込み)/ 注意 / 解像度を下げて Hz を上げるモード {res,hz,ja} |
| panel / panel_ja / miniled | "TN" "IPS" "VA" "OLED" / 公式の呼び名 / ミニ LED の分割数(数の公表なしは 1) |
| resp | 公式の応答速度 [{ms, t:"GtG"・"MPRT"・"?", ja}]。"?" は測り方の記載なし |
| blur | 残像を減らす機能 {name, ja(条件)} |
| ports | [{t:"DP"・"HDMI"・"USB-C", v, n, hz, res, ja}]。hz はその端子での最大 |
| vrr / ps5 | 公式表記の配列 / 公式が書いているときだけ {"1080","1440","2160","vrr","ja"} |
| hdr / nit / gamut / coat | 公式表記 / {sdr,hdr,ja} cd/m2 / / "matte" "glossy" "semi" |
| body / base_d_ja / kg / adj / vesa | スタンド込み mm {w,h:[最低,最高],d} / / / {h,pivot,swivel,tilt} / |
| sp / usb_ja / extra / power_w / warr_ja | スピーカー / USB・KVM / FPS 向けの付属・機能 / W / 日本での保証(OLED は焼き付きの扱いも) |
| release / status / status_ja / successor / jp | 年 / "current" "ended" "unknown" / 確かめた場所 / / "official" "retail" "import" null |
| price | {yen, src}。src に「発売時・予想・想定・完売・最終・在庫切れ・売り切れ」を含む価格は、いまの価格として使わない |
| note_ja / basis / url / sources | 画面に出る注意 / "official" "dealer" "news" / 公式ページ / 読んだ URL |

- `_pro.json` はプロの使用人数(ProSettings の全タイトル集計)。更新したら `content/apps/monitor-compare.html` の人数・年月も直す。
- 計算と図は `app/monitor-compare/js/see.js`(見える大きさ・ぼけ・机)、画面は `js/mn.js`、見た目は `mn.css`、文章は `content/apps/monitor-compare.html`。
- 機種を足したら `python3 -I check.py`(プロジェクトの tools/monitor-compare/research/)で値の範囲を確かめ、`python3 build.py`。
