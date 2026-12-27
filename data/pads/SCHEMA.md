# マウスパッドデータ(data/pads/*.json)

各ファイルは JSON 配列。1 製品 = 1 オブジェクト(硬さ違いは別オブジェクト、色や柄の違いはまとめる)。値はメーカー公式(製品ページ・公式ストア・国内代理店・公式発表)で確かめたものだけ。確かめられない項目は null。レビューサイトや他人の測定値は使わない。
`build.py` の build_pads() が `app/pad/js/pads.js` にまとめる。**id は共有リンク(?p=id)に使うので変えない・消さない。**販売が終わったものは消さずに status を変える。

| キー | 説明 |
|---|---|
| id / family | id は英小文字とハイフン。family は同じ表面の硬さ違いで共通(1枚だけなら id と同じ) |
| name / brand | name にブランド名は含めない。硬さ違いは末尾に `(SOFT)` のように付ける |
| q | Amazon・楽天で探すときの短い言葉 |
| step | 1〜5。1=止め重視 2=止め寄り 3=中間 4=滑り寄り 5=滑り重視。**メーカー自身の説明・区分・段階表示**から決める。同じメーカーの中の順番が崩れないように置く。説明がなければ null |
| basis / basis_ja | step の根拠になったメーカーの言葉(原文)と、その短い日本語 |
| speed_rating / stop_rating / rating_note | メーカーが段階を公表しているときだけ(0〜10 に換算)と、元の表記 |
| surface / surface_ja | "cloth" / "hybrid"(コーティング布)/ "glass" / "plastic" と、公式の説明 |
| base_ja / edge_ja | 裏面 / ふち |
| hardness / hardness_note | "xsoft" / "soft" / "mid" / "hard" / null と、公式の表記。ARTISAN の MID は公式が「硬い」なので hard |
| sizes | `{"label","w","d","t"}`(mm。w=横、d=奥行き、t=厚み。w >= d)。1つもなければ載せない |
| humidity_ja / care_ja / sole_ja | 汗・湿気 / 手入れ / 使えるソールの公式説明 |
| status / status_ja / successor | "current" / "ended" / "unknown" と、それを確かめた場所。後継の id |
| jp / jp_ja | "official"(日本の公式・代理店)/ "retail"(国内量販店のみ)/ "import"(海外)|
| price | `{"yen","size","src"}`。円の表示があるときだけ。src に年月がなければ 2026年12月に見た値 |
| pro | `[順位, 人数]`。ProSettings の VALORANT 集計(2026年12月、708人)。更新するときは pad.html と pad.js の人数・年月も直す |
| unsure_ja | 公式だけで確かめきれなかった点。画面の「注意」に出る |
| url / sources / note | 公式ページ / 読んだ URL / 作業メモ(画面には出ない) |
