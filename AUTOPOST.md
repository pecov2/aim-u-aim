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
文体・構成・事実確認・安全の決まりは、既存記事のリライトに使った **[tools/REWRITE_GUIDE.md](tools/REWRITE_GUIDE.md) と同じ**。書く前に必ず読む(「作業の範囲」の節は、リライト用なので新しい記事には当てはまらない)。要点:
- 「です・ます」調。結論を先に、理由を短く。効果を盛らない(「劇的に」「最強」「必須」「神設定」は使わない)。
- 設定項目の名前・場所、ソフトや製品の今の状況は、WebSearch / WebFetch で公式の情報を確かめてから書く。確かめたページを `sources` に入れる。確かめられないことは書かない。
- PC を壊すおそれがある手順には、復元ポイントと元に戻す方法を `:::attention` で必ず書く。セキュリティを弱める設定、チート・規約違反は書かない。
- 構成: 導入(結論)→ なぜ効くのか → 手順 → 効果の確かめ方 → うまくいかないとき・元に戻す方法 → まとめ(3点)。本文 2,500〜5,000字。
- タイトル 28〜45字、description 80〜120字、tags 2〜4個(content/terms.yml の既存タグを優先)。
- LINE やサービスの宣伝、`<mark>` は入れない。

### 話題・ゲームの分類(自動)
- 検索、絞り込み、「同じ話題の記事」、合うツールは、題名から自動で決まる(決まりは `data/guide.yml` の topics / games)。題名には、話題の言葉(Ping、カクつき、ポーリングレートなど)やゲームの名前を必ず入れる。
- 題名だけで合わないときは、front matter に `topics: [ping, fps]` や `games: [valorant]` と書くと、そちらが使われる(名前は `data/guide.yml` の key)。
- 記事を足したら `python3 build.py` で `assets/search.json`(検索の索引)も新しくなる。いっしょにコミットする。

### ツールへの案内(自動)
- 記事の終わりに、話題に合う無料ツールが自動で3つまで並ぶ。まとめの前にも、合うツールが1つ入る(ラグ対策の案内が入る記事には入らない。本文でもう触れていれば出ない)。本文に同じ案内の枠を書かない。
- 本文の流れで「振り向きは[振り向き計算](/app/aim-turn/)で計算できます」のように自然に1回リンクするのはよい。
- 自社ソフト AIM TUNER の案内は、PC の設定・fps・遅延・グラボ・部品の話題の記事だけに入る。用語や選び方の記事には入らない。

### ラグ対策ツールの案内(自動)
- サイトとして GearUP Booster と ExitLag を推している。回線セクションの記事や、Ping・ラグ・回線の話が多い記事では、まとめの前に2つのツールの案内(PR)が自動で入る。それ以外の記事では、話題が「Ping・ラグ」のときだけ最後に入る(関係のない記事には出さない)。
- 回線・ラグがテーマの記事では、本文の流れで「経路が原因なら [GearUP Booster](/archives/1474/) や [ExitLag](/archives/155/) を無料体験で比べる」と自然に1回触れてよい。比較は [/lag/](/lag/) に案内する。効果を言い切らず、「環境しだい。無料体験で使う前と後の Ping を比べる」という書き方を守る。
- 本文に `{{partners}}` と書くと、その場所に2つのツールの案内を置ける。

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
image: /img/posts/xxx.jpg    # 任意。SNS で共有したときの画像(og:image)にだけ使う。サイト内の表紙は文字で自動で作る
cover: 短い言葉             # 任意。表紙に大きく出す言葉(2〜12字ほど)。なければタイトルから自動で取る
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
2. `python3 tools/check_post.py content/posts/<ファイル>` で OK になるか確かめる。`archives/<id>/index.html` ができていて、タイトル・本文・商品ボックスが出ているか確認する。本文に `{{` や `:::` が残っていないか `grep` で確かめる。
3. `topics.log` の末尾に `YYYY-MM-DD<TAB><id><TAB>テーマ` を1行追加する。

## 5. 公開
```
git add -A
git commit -m "記事: <タイトル>"
git push origin main
```
GitHub Pages が数分で https://aim.u-aim.com/ に反映する。push に失敗したら、`git pull --rebase` してからもう一度 push する。
