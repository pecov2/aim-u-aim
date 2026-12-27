# マウスの仕様データの決まり(data/mice/*.json)

各ファイルは JSON の配列(メーカーごと)。1機種 = 1オブジェクト。`build.py` の build_mice() が `app/mouse-compare/js/mice.js` にまとめる。長さ・幅・高さがそろわない機種は画面に出ない。
**id は共有リンク(?m=id)に使うので変えない・消さない。**販売が終わったものは消さずに status を変え、successor に後継の id を入れる。
数値は**メーカー公式**(製品ページ・公式ストア・仕様書・公式サポート・国内代理店)。読めないときだけ、販売店や発表記事に載った公式値(basis に書く)。**他サイトの実測値は使わない。**確かめられない項目は null。

| キー | 説明 |
|---|---|
| id / family | 英小文字とハイフン。family はサイズ違いで共通 |
| name / brand / q | name にブランド名は入れない / / Amazon・楽天で探す言葉 |
| length / width / height | mm。長さ・いちばん広い幅・いちばん高い所 |
| grip_w / dims_ja | グリップ幅(公式が出しているときだけ)/ 寸法の注意 |
| weight | g。ケーブル・ドングル抜き。色で違えば黒 |
| shape / hand | "sym" 左右対称・"ergo" 右手用 / "right"・"both"(両側にボタン) |
| hump / hump_ja / hump_src | こぶの位置 "front" "center" "rear" "flat" / 根拠の短い言葉 / "official"・"review" |
| waist | くびれ "strong" "mild" "straight" |
| grip / grip_src / hand_ja | すすめる持ち方 "palm" "claw" "tip" の配列 / 出どころ / 公式の手の大きさの案内(「手の長さ 18〜20cm」の形なら診断に使われる) |
| polling_max / polling_note | 箱に入っているもので出せる最大 Hz / 注意(「別売」を含むと候補の注意に出る) |
| connection / battery_h / battery_note / charge_ja | "wireless-2.4" "bluetooth" "wired" / 1000Hz での時間 / 条件 / 充電の特徴 |
| buttons / sensor / dpi_max / ips_max / accel_g / switch / switch_type / encoder | 公式表記 |
| release / status / status_ja / successor | 発売年 / "current" "ended" "unknown" / 確かめた場所 / 後継の id |
| jp / price | "official" "retail" "import" / `{"yen","src"}`。src に「発売時」を含む価格は、いまの価格として使わない |
| note_ja / basis / url / sources | 画面に出る注意 / 数値の出どころ "official" "dealer" "news" / 公式ページ / 読んだ URL |

- 画面・計算は `app/mouse-compare/js/mc.js`、形と手の図は `js/shape.js`(寸法と言葉からの簡易モデル。製品の輪郭はなぞらない)、見た目は `mc.css`、文章は `content/apps/mouse-compare.html`。
- プロの使用人数は build.py の MICE_PRO(ProSettings の全タイトル集計)。
