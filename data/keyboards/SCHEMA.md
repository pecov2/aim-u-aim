# キーボードの仕様データの決まり(data/keyboards/*.json)

各ファイルは JSON の配列(メーカーのまとまりごと)。1機種 = 1オブジェクト。`build.py` の build_keyboards() が `app/keyboard-compare/js/data.js` にまとめる。横幅のない機種は画面に出ない。
**id は共有リンク(?m=id)に使うので変えない・消さない。**販売が終わったものは消さずに status を変え、successor に後継の id を入れる。
数値は**メーカー公式**(製品ページ・公式ストア・公式サポート・国内代理店)。読めないときだけ、販売店や発表記事に載った公式値(basis に書く)。**他サイトの実測値は使わない。**確かめられない項目は null。
大きさ違いと、有線版・無線版は別オブジェクト。配列・色・軸の違いは同じオブジェクト。

| キー | 説明 |
|---|---|
| id | 英小文字とハイフン。ブランドから始める(例 razer-huntsman-v3-pro-tkl) |
| family | 大きさ違いで共通の名前(1つだけなら id と同じ) |
| name / brand | name にブランド名は入れない。ロジクールの brand は "Logicool G"。ブランドは公式の表記 |
| q | Amazon・楽天で探すときの短い言葉 |
| size | "60"(矢印キーなし。61〜64キー)/ "65"(矢印キーあり、F列なし。65〜70キー)/ "75"(F列と矢印をつめた形。80〜84キー前後)/ "tkl"(テンキーだけ省いた形。80〜92キー)/ "full"(テンキーあり。96%・1800 配列もここ)/ "pad"(左手用の小型キーパッド) |
| keys_jis / keys_ansi | 日本語配列・英語配列それぞれのキー数(整数)。公式で分からなければ null |
| layouts | 手に入る配列。"jis"(日本語)"ansi"(英語US)"iso" の配列。日本で日本語配列が売られていると確かめたときだけ "jis" を入れる |
| width / depth / height | mm。横幅・奥行き・高さ。取り外せるリストレストは含めない |
| dims_ja | 寸法の注意(例「高さは手前側の値」「リストレスト込みの奥行き 212mm」「日本語配列の値」)。なければ null |
| weight | g。ケーブルを抜いた値を優先。ケーブル込みなら weight_ja に書く |
| weight_ja | 重さの注意。なければ null |
| sw | スイッチの方式。"magnetic"(磁気・ホールエフェクト・TMR)"inductive"(誘導式)"optical-analog"(光学で深さが分かる)"optical"(光学オン/オフ)"mechanical"(メカニカル)"capacitive"(静電容量)"membrane" |
| sw_ja | 方式の補足(例「TMRセンサー」「数字列などはメカニカル」)。なければ null |
| switch | 標準で付くスイッチの公式名。選べるなら「GX 赤軸 / 茶軸」のように並べる |
| hotswap | true / false / null(スイッチを抜き差しできるか) |
| hotswap_ja | 交換できる範囲(例「磁気スイッチだけ」「3ピン・5ピンのメカニカル」)。なければ null |
| travel | キーの深さ(総ストローク)mm |
| act_min / act_max / act_step | 作動点(アクチュエーションポイント)を変えられる範囲と刻み mm。変えられない機種は act_min と act_max に同じ値(固定値)、act_step は null |
| rt | ラピッドトリガーがあるか true / false / null |
| rt_min | ラピッドトリガーの最小の感度 mm(公式が書いている最小値)|
| rt_ja | 注意(例「一部のキーだけ」「ファームウェア更新で追加」)。なければ null |
| force / force_end | 押す重さ g(作動点か初期の荷重)/ 底まで押した重さ g。公式が gf・cN・N のときは g に直す |
| socd | 同時押しの処理の公式名(例 "Snap Tap"、"SnapKey"、"SOCD")。ないと確認できたら false、分からなければ null |
| polling_max | Hz。有線・付属品だけで出せる最大値 |
| polling_note | 注意(例「無線は 1000Hz まで」)。なければ null |
| scan_ja | 公式のスキャンレートや遅延の表記(例「スキャン 32kHz」「遅延 0.125ms(公式値)」)。なければ null |
| connection | "wired" "wireless-2.4" "bluetooth" の配列 |
| battery_h / battery_note | 公式の最大時間(ライトを消した値を優先)/ 条件。無線でなければ null |
| keycap | キーキャップの素材・印字(例「PBT ダブルショット」)|
| case_ja | ケースの素材(例「アルミ」「樹脂+アルミの天板」)|
| rest | リストレストが付くか true / false / null |
| software | 設定のしかた(例「ブラウザ(Wootility)」「専用ソフト(G HUB)」「本体だけで設定可」)|
| onboard | 本体に設定を保存できるか true / false / null |
| release | 発売年(整数)。日本と海外で違えば日本 |
| status | "current"(公式で販売中・掲載中)/ "ended"(生産終了・販売終了・公式ストアから消えて後継がある)/ "unknown" |
| status_ja / successor | それを確かめた場所と時期 / 後継機の id か null |
| jp | "official"(日本の公式ストア・正規代理店)/ "retail"(国内量販店・Amazon.co.jp の公式出店)/ "import"(海外通販)/ null |
| price | {"yen": 整数, "src": "ロジクール公式ストア、2026年12月"}。**税込みの円表示を実際に読んだときだけ**。発売時の価格なら src に「発売時」を入れる。なければ null |
| usd | 円が読めず、公式ストアの米ドル価格を読んだときだけ整数か小数。なければ null |
| note_ja | 買う人が知るべき注意を1文(画面に出る)。なければ null |
| basis | "official" / "dealer" / "news" 主な数値の出どころ |
| url | 公式の製品ページ |
| sources | 実際に読んだ URL の配列 |

| rt_part | true なら、ラピッドトリガーが使えるのは付属の一部のキーだけ(候補では「なし」に近い扱い) |

- price.src に「発売時」「販売終了」「売り切れ」「在庫切れ」などを含む価格は、いまの価格として扱わない(kc.js の fresh)。ただし「2026年9〜12月」の発売時価格は新しいものとして扱うので、年が変わったら正規表現を直す。
- 画面・計算は `app/keyboard-compare/js/kc.js`、配列の図は `js/board.js`(一般的な並びを横幅・奥行きの中に置いた簡易モデル。製品の輪郭はなぞらない)、キーの深さの計算は `js/travel.js`、見た目は `kc.css`、文章は `content/apps/keyboard-compare.html`。
- プロの使用人数は build.py の KB_PRO(ProSettings の全タイトル集計)。
