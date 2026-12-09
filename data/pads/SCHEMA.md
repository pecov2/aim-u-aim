# マウスパッドデータ(data/pads/*.json)

各ファイルは JSON 配列。1 製品 = 1 オブジェクト。値はメーカー公式(製品ページ・仕様表・公式ストア・プレスリリース)で確かめたものだけ。確かめられない項目は null。比較サイト・レビューサイト・他人の測定値は使わない。販売店の仕様欄を使った場合は note に「公式ページに記載なし(出典: 店名)」と書く。

| キー | 型 | 説明 |
|---|---|---|
| id | string | 英小文字とハイフン。例 `artisan-hien-fx-mid` |
| name | string | 製品名(ブランド名は含めない)。硬さ違いを別製品として売っているなら硬さごとに別エントリ |
| brand | string | ブランド名 |
| type | "speed" / "balance" / "control" | メーカーの分類・説明に従う。メーカーが明言していなければ null |
| type_basis | string | type の根拠になったメーカーの言葉を短く(例: 「公式: Control」「公式: 滑りと止めのバランス」) |
| surface | "cloth" / "hybrid" / "glass" / "plastic" | 表面素材の種類 |
| surface_note | string | 表面の公式説明を短く(織り方・コーティングなど) |
| base | string | 裏面素材(例: 「天然ゴム」「PORON」) |
| hardness | "soft" / "mid" / "hard" / null | 公式の硬さ表記。XSOFT 等は soft、MID は mid、XHARD/硬質は hard |
| hardness_note | string | 公式の硬さ表記そのまま(例: 「MID」「XSOFT」) |
| sizes | array | 売られているサイズ。`{"label": "L", "w": 490, "d": 420, "t": 4}`(mm。w=横、d=奥行き、t=厚み) |
| speed_rating | number / null | メーカーが数値・段階で公表している「滑り/速さ」(0〜10 に換算、元の表記は rating_note に) |
| stop_rating | number / null | メーカー公表の「止め/制動」(同上) |
| rating_note | string | 元の表記(例: 「公式チャート 速さ 4/5・止め 3/5」) |
| humidity | string / null | 湿気・汗への強さについての公式説明があれば短く |
| edge | string / null | ふちの処理(縫製なし/ステッチ/熱圧着 など) |
| release | number / null | 発売年(分かれば) |
| url | string | 公式製品ページ URL |
| sources | string[] | 確かめた URL |
| note | string | 補足(公式と販売店の差、同名の旧版など) |
