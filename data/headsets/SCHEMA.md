# ヘッドセットの仕様データの決まり(data/headsets/*.json)

各ファイルは JSON の配列(メーカーのまとまりごと)。1機種 = 1オブジェクト。`build.py` の build_headsets() が `app/headset-compare/js/data.js` にまとめる。
**id は共有リンク(?m=id、?cmp=id.id.id)に使うので変えない・消さない。**販売が終わったら status を変え、successor に後継の id を入れる。
数値と対応機種は**メーカー公式**から。読めないときだけ、販売店や発表記事に載った公式値(basis に書く)。**他サイトの実測値・感想・音質の評価は入れない。**確かめられない項目は null。
つながる機械が違う版(PS版・Xbox版)は別のオブジェクトにする。

| キー | 説明 |
|---|---|
| id / name / brand / q | name にブランド名は入れない / / Amazon・楽天で探す言葉 |
| type / back | "over" "on" "ear"(イヤホン型) / "closed" "open" "semi" |
| weight / weight_ja | g / 条件(イヤホン型で片耳の値なら「片耳」と書く。比べる図で2倍にする) |
| connect | "24g" 2.4GHzレシーバー・"bt"・"usb" 音も出るUSB・"35" 3.5mm・"xbw" レシーバー不要のXbox無線 |
| plat | {"pc","ps5","xbox","switch","mobile"}: 公式に使えるつなぎかたの配列。`[]` は対応していない・対応表にない、`null` は記載が見つからない(connect に "35" があれば画面では「使える見込み」になる) |
| plat_ja | 機械ごとの注意。「マイクが使えない」「必要」「別売」「不明」などの言葉があると候補の注意に出る |
| simul / simul_ja | 同時に鳴らせる組("24g+bt" など)。切り替え式は `[]`、記載なしは null |
| battery_h / battery_note / charge_ja / dongle_ja / cable_ja / dac_ja | 公式の最大時間(2.4GHz、なければ Bluetooth)/ 条件 / … |
| driver_mm / driver / ohm | / "dynamic" "planar" "ba" "hybrid" / Ω |
| mic / mic_ja / anc | "removable" "flip" "retract" "fixed" "builtin" "none" / 注意 / true・false・null |
| surround_ja / soft_ja / pads_ja / glasses_ja | メガネは公式が書いているときだけ |
| release / status / status_ja / successor / jp | "current" "ended" "unknown" / "official" "retail" "import" |
| price | {"yen","src"}。src に「発売時」「発表」を含む値は、いまの価格として使わない |
| point_ja / note_ja / basis / url / sources | 選ぶ理由になる事実(40字くらい)/ 買う前の注意 / "official" "dealer" "news" / / 読んだ URL |

- 画面と点数は `app/headset-compare/js/hs.js`、印の絵は `js/draw.js`(仕様から描く。製品の形はなぞらない)、見た目は `hs.css`、文章は `content/apps/headset-compare.html`。
- 点検: `/mnt/project-files/tools/headset-compare/research/check.py`。プロの使用人数は build.py の HS_PRO。
