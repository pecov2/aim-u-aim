# FPSゲーム図鑑のデータ(data/games/*.json)

各ファイルは JSON 配列。1 タイトル = 1 オブジェクト。今日は 2026年12月9日。
値は公式(開発・販売元のサイト、公式ストアページ、公式 X、公式パッチノート/ニュース)で確かめたものだけ。確かめられない項目は null。
ウィキや攻略サイトの数字は使わない。ほかのサイトの文章を書き写さない。

| キー | 型 | 説明 |
|---|---|---|
| id | string | 英小文字とハイフン(例 `rainbow-six-siege-x`) |
| name | string | 日本での正式な表記(公式の日本語表記があればそれ。例「レインボーシックス シージ エックス」) |
| name_en | string | 英語の正式名 |
| short | string | よく使われる略称(例 R6S、APEX、ヴァロ) |
| dev | string | 開発元 |
| pub | string | 販売・運営元 |
| release | string | 正式リリース年月 `YYYY-MM`(地域で違えば最初の正式リリース) |
| status | "live" / "beta" / "ended" / "upcoming" | 2026年12月時点の状態。サービス終了なら ended と終了年月を note に |
| platforms | string[] | `pc` `ps5` `ps4` `xbox` `switch` `switch2` `ios` `android` から。公式で確かめたものだけ |
| price | "free" / "paid" / "sub" | 基本無料 / 買い切り / サブスク(Game Pass などに入っているだけなら paid) |
| genre | string | `tactical`(タクティカル・爆破) `br`(バトロワ) `hero`(ヒーローシューター) `arena`(アリーナ・TDM中心) `extraction`(脱出系) `large`(大規模戦) `milsim`(ミリタリー・リアル系) `arcade`(カジュアル・その他) から1つ |
| view | "fps" / "tps" / "both" | 視点 |
| team | string | 基本の試合形式(例「5v5」「最大100人・3人チーム」) |
| crossplay | string / null | クロスプレイの公式説明を短く(例「PC とコンシューマー間は可(設定で切替)」) |
| anticheat | string / null | 公式が名前を出しているアンチチート(例「Vanguard」「BattlEye」「Easy Anti-Cheat」「RICOCHET」) |
| jp | string / null | 日本語対応や国内サーバーについて、公式で確かめられた事実だけ短く |
| one | string | どんなゲームか、日本語で 40 字前後。宣伝文の書き写しは禁止。自分の言葉で |
| for_who | string | どんな人に向くか、日本語で 30 字前後 |
| url | string | 公式サイト URL |
| sources | string[] | 確かめた URL |
| note | string | 補足(名称変更、旧作との関係、地域限定など) |
