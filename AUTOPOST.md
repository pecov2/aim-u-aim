# 記事の自動投稿の手順(AIM UNIVERSITY)

このファイルは、自動実行(定期実行タスク)が読む手順書です。人が手で記事を足すときも同じ手順でできます。
仕組みは Myon ミュオン(spirit-u-aim)と同じで、`content/posts/` の Markdown から `python3 build.py` でサイトを作り、GitHub Pages で https://aim.u-aim.com/ に公開します。

## サイトの芯
- AIM UNIVERSITY は「撃ち勝つ環境は、設定で作る。」をテーマにした、FPS プレイヤーのための PC 設定・回線・デバイスの教科書。
- 読者は PC で VALORANT・Apex・CS2・OW2・フォートナイトなどを遊ぶ 10〜30代。入力遅延、フレームレート、Ping を少しでも詰めたい人。
- 雰囲気は「頼れる先輩が、理由まで教えてくれる」。結論を先に、なぜそうなるかを短く、手順は番号付きで。

## 1. ネタを決める
1. `content/posts/` の既存記事と `topics.log` を見て、最近60日のテーマと重ならないようにする。
2. WebSearch で、いま話題のテーマを探す。例: 新しいドライバー・Windows の更新、新作マウス・モニターの発売、大会で使われている設定、ゲームのパッチで変わった設定、回線トラブル。
3. セクションが偏らないよう、最近の記事のセクションを見て少ないものを優先する。
   - pc(Windows・ドライバー・NVIDIA/AMD・CPU・メモリ・トラブル) / fps(感度・トレーニング・プロの設定・ゲーム内設定) / network(Ping・パケロス・ルーター・回線) / device(マウス・キーボード・モニター・ヘッドセット・マウスパッド) / journal(ゲームの外の話。たまにでよい)
4. 既存記事を新しい情報で書き直すほうがよいテーマなら、新しい記事は作らず、その記事を更新して `updated:` を今日にする。

## 2. 記事を書く
- 設定値・数値・発売日・価格・仕様は、必ず公式サイト(メーカー、Microsoft、NVIDIA、ゲームの公式)で確かめてから書く。確かめられないことは書かない。
- レジストリの変更、BIOS、オーバークロック、ドライバーの削除など、PC を壊すおそれがある手順には、必ず「元に戻す方法」と「自己責任で、バックアップを取ってから」を添える。
- チート・不正ツール・BAN の回避・規約違反になる設定は書かない。
- 他のサイトや動画の文章を書き写さない。自分の言葉でまとめる。
- 構成: 結論(3行)→ なぜ効くのか → 手順(番号付き、画面の場所がわかるように)→ よくある失敗・元に戻す方法 → まとめ(3点の箇条書き)。
- 長さ: 本文 2,500〜5,000字。見出しは `##` と `###`。`##` が3つ以上あると、目次が自動で入る。
- タイトル: 32〜45字。検索される言葉(製品名・ゲーム名・設定名・年)を前半に。煽り文句は使わない。
- description: 80〜120字。

### 使える部品
- 商品: front matter の `products` に書き、本文の置きたい場所に `{{product 0}}`(番号は0から)。置かなかった商品は最後の見出しの前に入る。
- 関連記事のカード: `{{card 2774}}` または `{{card 2774 こちらもCHECK}}`(数字は記事の id)。
- ボタン: `{{button /aim/ PC設定大全を読む}}`
- 囲み: 次のように書く(`:::` だけの行で閉じる)
  ```
  :::attention
  注意したいことを書く
  :::
  ```
  使える種類: `box`(タイトルを続けて書ける。例 `:::box ポイント`)、`memo`、`attention`、`question` と `answer`(Q&A。続けて書く)、`talk`(ひとこと)
- 一覧: `{{list tag valorant}}` でそのタグの記事を並べる。
- 埋め込み: `{{embed https://www.youtube.com/watch?v=...}}`(YouTube は動画、X の投稿はポスト)

## 3. ファイルを作る
1. `python3 build.py --next-id` で、新しい記事の id を確かめる(URL は `/archives/<id>/` になる)。
2. `content/posts/YYYY-MM-DD-<id>.md` を作る(日付は日本時間の今日)。

```
---
id: 2775
title: タイトル
date: YYYY-MM-DD
description: 要約
section: pc
categories: [pc設定]        # 旧カテゴリーの slug(content/terms.yml)。合うものがなければ省略してよい
tags: [VALORANT, 感度]       # 2〜4個。既存のタグ(content/terms.yml の tags)をなるべく再利用
image: /img/posts/xxx.jpg    # 任意。アイキャッチ画像。なければセクションのアイコンが出る
products:
  - name: 商品の一般名
    keyword: ショップで検索する言葉
    note: この記事の流れで、なぜ役立つかを1文
sources:
  - title: 参考にした公式ページ
    url: https://...
---

本文(Markdown)
```

## 4. ビルドと確認
1. `python3 build.py` を実行(エラーが出たら直す。markdown / pyyaml / pillow が無ければ `pip install markdown pyyaml pillow --break-system-packages`)。重い JPG/PNG は、ビルドが自動で WebP 版(`.webp`)を作って使う。
2. `archives/<id>/index.html` ができていて、タイトル・本文・商品ボックスが出ているか確認する。本文に `{{` や `:::` が残っていないか `grep` で確かめる。
3. `topics.log` の末尾に `YYYY-MM-DD<TAB><id><TAB>テーマ` を1行追加する。

## 5. 公開
```
git add -A
git commit -m "記事: <タイトル>"
git push origin main
```
GitHub Pages が数分で https://aim.u-aim.com/ に反映する。push に失敗したら、`git pull --rebase` してからもう一度 push する。
