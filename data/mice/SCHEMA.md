# マウスの仕様データの決まり(data/mice/*.json)

各ファイルは JSON の配列。1機種 = 1オブジェクト。**メーカー公式の製品ページ・仕様表で確かめた値だけ**を入れる。確かめられない項目は null(推測で埋めない)。

```json
{
  "id": "logitech-g-pro-x-superlight-2",      // 英小文字とハイフン
  "name": "G PRO X SUPERLIGHT 2",
  "brand": "Logitech G",
  "length": 125.0,          // mm(全長)
  "width": 63.5,            // mm(最大幅)
  "height": 40.0,           // mm(最大高)
  "weight": 60,             // g(ケーブルなし・公式値。複数あるなら標準色)
  "shape": "sym",           // "sym" = 左右対称 / "ergo" = 右手用エルゴノミクス。公式の記載か、公式写真で明らかな場合のみ
  "hand": "right",          // "both"(左右対称で両側にサイドボタン等) / "right"
  "buttons": 5,
  "sensor": "HERO 2",       // 公式表記
  "dpi_max": 44000,
  "ips_max": 888,
  "accel_g": null,
  "polling_max": 8000,      // Hz。標準付属品で出せる最大値
  "polling_note": "8000Hz はワイヤレス時",  // 別売りドングルが必要などの注記(日本語)。なければ null
  "switch": "LIGHTFORCE ハイブリッド(光学+メカ)",  // 公式表記。型番が公表されていれば型番も
  "switch_type": "hybrid",  // "optical" / "mechanical" / "hybrid" / null
  "encoder": null,          // ホイールのエンコーダーの型番が公式に出ていれば
  "connection": ["wireless-2.4", "wired"],   // "wireless-2.4" / "bluetooth" / "wired"
  "battery_h": 95,          // 公式の最大駆動時間(時間)。有線のみなら null
  "release": 2023,          // 発売年(わかれば)
  "url": "https://...",     // 公式製品ページ
  "sources": ["https://..."],  // 確かめたページ(公式を優先)
  "note": null              // 気をつけること(日本語、1文)
}
```

- 数値は単位なしの数字。範囲の表記(「約」「~」)は代表値にし、note に書く。
- サイズ違い(例: Medium / Small)が別製品として売られている場合は、別のオブジェクトにする。
- 他のマウス比較サイトの実測値やデータは使わない(公式の仕様表だけ)。
