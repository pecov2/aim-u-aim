# data/mixamp の決まり

`/app/mixamp-compare/` のデータ。`build.py` の `build_mixamp()` が `app/mixamp-compare/js/data.js` にまとめる。
`READY` があるときだけページを公開の一覧に載せる。機種は `*.json` に足す(メーカーごとにファイルを分けている)。

## 大原則
- 数字と「使える/使えない」は、**公式の製品ページ・説明書・サポート**に書かれているものだけ。店や記事だけで確かめたものは、その旨を `note_ja` か `price.src` に書く。
- `true` = 公式に書いてある / `false` = 公式に「できない」とある / `null` = 書かれていない。**null を「できる」と読まない。**
- 音の良し悪しは書かない(測っていない)。

## 主なキー
| キー | 中身 |
|---|---|
| `id` `brand` `name` `short` `q` | `short` は配線図の札(短い名前)。`q` は店の検索語 |
| `kind` | `mixamp` / `inline`(スマホ通話ミキサー) / `stream`(配信ミキサー) / `dac` |
| `status` | `current` 販売中 / `last` 在庫限り / `ended` 販売終了 / `unknown` 確認できず。説明は `status_ja` に日付つきで |
| `jp` | `official` 公式が日本で販売 / `retail` 日本の店にある / `import` 海外通販 / `none` 新品が見つからない |
| `price` | `yen` `usd` `src`。`src` が「発売時」で始まると、画面に「発売時」と出る |
| `plat.<ps5,ps4,xbox,switch,switch2,pc>` | `ok` `ways` `game` `vc`(相手の声) `mic` `bal`(手元で割合) `sur` `eq` `need_ja` `note_ja` `src` |
| `plat.*.ways[]` | つなぎ方。`r` は下の記号、`ad` は HDMI→光の変換器が要る、`sub` は本体の型(fat/slim/series/one) |
| `call.ph` / `call.pc` | スマホ・PCの通話を混ぜる方法。`[端子の種類, 割合を変える場所]` |
| `sources` | 確かめたページのURL |

つなぎ方の記号: U=USB1本 / UO=USB+光 / O=光 / H=HDMIを通す / HU=HDMI+USB / A=HDMI ARC / C=コントローラーの3.5mm / D=本体のイヤホン端子 / L=ライン入力 / X=コントローラーに直付け / OC=光+コントローラー

## 直すとき
1. `data/mixamp/*.json` を直して `python3 build.py`。`data.js` は手で直さない。
2. 値段と在庫は変わりやすい。直したら `price.src` と `status_ja` の日付も直す。
