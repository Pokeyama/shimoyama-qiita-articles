---
title: クリスマスなのでクリスマスゲームをAstraに作らせました
tags:
  - codex
  - three.js
private: true
updated_at: '2026-12-20T00:47:05+09:00'
id: cf795f67d7d4879bbf72
organization_url_name: null
slide: false
ignorePublish: false
posting_campaign_uuid: null
agreed_posting_campaign_term: false
---
# はじめに

クリスマスなのでクリスマスゲームをAstra6.3で作ってみました！

アドバンスト・ネットのAdvent Calendar 2026、25日目の記事です。

https://qiita.com/advent-calendar/2026/advancednet

# プロンプト

> アドカレに載せるAstraのすごさが出るゲームを作って
> 基本私は放置にしたい　半日くらいかけていいよ　自分は完成品を見るだけなら　私が細かい調整するのはなしで

# 1回目にできたゲーム
半日使っていいと言ったのに10分でこんなのをポン出ししてきました。
3Dでサンタのソリで雪の街を飛び回るブラウザゲームです。
3分で何軒にプレゼントを配れるかというスコアアタックで、GitHub Pagesで遊べるようにしてくれました。

https://pokeyama.github.io/shimoyama-qiita-articles/christmas-game/

![Santa’s Last Flightのタイトル画面](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/final-desktop-cover.png)

はえ〜...すっごい...。
Three.jsってAISlopの典型的な技術スタックだと思ってたんですが、10分でこんなのができならアリなのかなと思いました。

![最初の紫のリングを通過して一斉配達](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/round-magic.png)

ゲームしとても成立していて、ちょっと遊ぶだけなら普通に楽しかったです。

ソースは以下のレポジトリに置いてあります。

https://github.com/Pokeyama/shimoyama-qiita-articles/tree/main/christmas-game

# Astraのお仕事
これだけだとポン出しでゲームを作りましたというSlop記事なのでAstraが何をしていたかとか、かかったコストを書いていこうと思います。
推論設定は`high`にしました。
どのサブエージェントに何をやらせるかもAstraに任せました。

実際に誰がどれくらい動いていたのか、Codexのログから図にしてもらったのが以下です。

![親と各サブエージェントの稼働時間](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/metrics/timeline.png)

AstraがThree.jsとTypeScriptでゲーム本体を書いている間に、Solを3つ立ち上げて街とソリと音をそれぞれ作らせていました。

例えば音担当のSolが書いたソースを見てみると、BGMの他にソリで飛んでるときの風の音まで作ってます。
Web Audio APIで2秒分のノイズを作ってループ再生してました。

で、一番下にちょろっといるTerraは何をしていたのかというとコードレビューです。

時計塔に近づくとぶつからないようにソリが勝手に上昇します。
これが見た目だけ上昇していて、リングをくぐったかどうかの判定には上昇前の座標を使っていたみたいです。
Terraが動いてたのは18秒ほどですが、その間にこれを指摘してました。
Astraがソリの座標を計算するところで高さを補正するように修正しています。

## 動作確認
最初にAstraが撮ったスクショがこちら。

![調整前のタイトル画面。画面右でソリが切れている](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/01-desktop-cover.png)

ソリが見切れてるとAstraが判断して冒頭のスクショのように勝手に収めていました。
自分はソリが見切れてるなんて一言も言ってないです。
AstraがPlaywrightでChromeを立ち上げて、自分でスクショを撮って勝手に直してくれてました。

### デバッグ
進行中スクショを取ってくれていたのですが、律儀に3分間ゲームをプレイしてくれていました。
これはもうAGIでは。。。

![配達終了後の花火](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/round-fireworks.png)

44軒に配って7,600点でした。

FPSも計測してもらったんですが、手元のMac（Apple M5）でヘッドレスのChromeを使って、1440×900で平均59.96FPSでした。
スマホでもサクサク動いててすごい。。。

## コスト
冒頭で10分と書きましたが、後からスクショの時刻を確認したら開始から7分弱でもう街を飛んでました。
諸々修正して3分間の動作確認が終わるまで含めると18分6秒でした。

トークン数も気になったので、こちらもCodexのログから集計してもらいました。
Astraは作業前後の累積値の差分、サブエージェントはそれぞれ最後の累積値を使っています。
測定範囲はセッションを開始してからゲームの完成までです。

| モデル | 入力 | うちキャッシュ入力 | 出力 | 推定クレジット |
| --- | ---: | ---: | ---: | ---: |
| GPT-6.3 Astra | 10,201,384 | 10,106,407 | 35,342 | 155.40 |
| GPT-6.2 Sol（3体合計） | 2,586,106 | 2,476,611 | 60,864 | 26.88 |
| GPT-6.1 Terra | 105,569 | 98,049 | 603 | 0.39 |
| 合計 | 12,893,059 | 12,681,067 | 96,809 | 182.67 |

合計で約1,300万トークンでした。

と言っても入力の98.36%がキャッシュにヒットしていたので、週間制限でいうと3%ほどしか使っていませんでした。（Businessプランのプレミアムシート）
以下のStandardの単価でキャッシュにヒットした入力、それ以外の入力、出力を分けて計算したのが一番右の列です。

https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business

Solが3つ合わせて26.88クレジットで、親のAstraだけで155.40クレジット。
ちなみにTerraのコードレビューは0.39クレジットでした。

codexが集計していた結果は以下。

https://github.com/Pokeyama/shimoyama-qiita-articles/blob/main/assets/christmas-game/metrics/report.json

# 2回目
ゲームとしては普通に遊べるんですが、モデルが図形の組み合わせ感があったのでブラッシュアップを頼んでみました。

> ローカルのblender使っていいからここからモデルとか街とかグラフィックのブラッシュアップして
> 今はたしかに２０分そこらでできたのは驚異的な出来だけどクオリティが全く伴ってない
> astraがどれだけblenderとかでできるのかを見たい

## サンタとトナカイ
左が1回目、右が2回目です。
比較しやすいように両方のゲームからモデルを持ってきて、カメラと照明を揃えて撮ってもらいました。

![上からサンタ、トナカイ、ソリ全体。左が1回目、右がBlenderを使った2回目](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/article/sleigh-v1-v2.png)

すげー。
AISlop感が増した気がしますが、ブラッシュアップされてるのはわかります。

左のサンタの顔を作っている部分のソースを一部抜粋するとこんな感じです。

```ts
face.oval([0, 0.09, 0.015], [0.244, 0.251, 0.226], 0xf2b18c)
face.oval([0, 0.05, 0.115], [0.247, 0.213, 0.145], ivory)
face.oval([0, -0.098, -0.151], [0.207, 0.241, 0.147], ivory, [-0.21, 0, 0])
```

`oval`の中でThree.jsの`SphereGeometry`を引き伸ばしたり回転させたりしています。
これをひたすら配置して顔を作ってました。

2回目はPythonのスクリプトを書いてローカルのBlenderで実行して、出来上がった`hero.glb`をThree.jsで読み込んでいました。
ちなみにトナカイは1頭しか作ってなくて、Three.js側でもう1頭コピーして片方だけ鼻を赤く光らせてます。

1回目にサンタを作っていたのはSolですが、2回目はサブエージェントも全部Astraです。
Blenderを使っていいよと言ったらAIのモデルも変わってたので、どこまでがBlenderのおかげかはよくわかりません。

## 街
ちょうど同じところを飛んでるスクショがあったのでこちらも貼っておきます。

1回目

![1回目の残り2分51秒。線路の向こうに雪山が見える](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/round-village.png)

2回目

![2回目の残り2分51秒。同じ線路の向こうに雪をかぶった木が並んでいる](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/polish/screenshots/round-village.png)

で、2回目のソースを見てみると煙突の位置を決める直前にこんな処理が入ってました。

```ts
for (let i = 0; i < (detail ? 18 : 12); i++) random()
```

乱数を12回もしくは18回生成して捨ててます。

1回目は家の壁や屋根の色、木の枠の有無、窓の色をランダムで決めて、そのあとに煙突の位置を決めていました。

家をBlenderで作ったモデルに差し替えたので、壁や窓の色を決めていた処理がごっそりなくなっています。
そうするといくらシード値が同じでも煙突の位置を決めるときに取れる値が変わっちゃいますよね。
なので元々呼んでいた回数分`random()`だけ呼んでました。

## 背景の船とお城
あと個人的にすごいなと思ったのが背景の船とお城です。
こっちは皮肉なしにすごい。
鑑賞モードまでついてたのでそっちで撮ったスクショを貼っておきます。

空飛ぶ郵便船

![雪山の上を飛んでいるクジラの形をした郵便船](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/dcecbc231d717ebb6864c386b40b6e28f04d0848/assets/christmas-game/polish/screenshots/final-gallery4.jpg)

星を抱く城

![オーロラを背景に、てっぺんの星と窓が光っているお城](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/dcecbc231d717ebb6864c386b40b6e28f04d0848/assets/christmas-game/polish/screenshots/final-gallery3.jpg)

# 3回目
2回目が思いのほかよかったのでもうちょっと欲を出してみます。

驚き屋さんが言うにはBlenderと組み合わせると流行りのオープンワールドゲームのようなモデルも作れるみたいなのでさらにブラッシュアップを頼んでみました。

> 目標はオープンワードゲームのようなイケメンキャラと美少女キャラでのキャラ選択できるようにして
> トナカイもそれにあわせてブラッシュアップ
> 朝までかかってもいいから遠慮なくやって

![3回目のタイトル画面。ルミアとカイルの2人から選べる](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/finale/screenshots/final-pc-cover.jpg)

あらら。。。ｗ
ルミアとカイルというらしいです。

今回もサブエージェントはAstraが3つです。
イケメン担当、美少女担当、トナカイ担当かと思いきや、顔と髪担当、体と衣装担当、トナカイ担当に分かれてました。

最後にBlenderで集合写真も撮ってくれました。

![Blenderで撮ったルミア、カイルとトナカイの集合写真](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/finale/screenshots/company.png)

まあ、うん。人型の3Dモデルはまだ人間には勝てませんね。
Astraのポン出しの現実ということでそのまま載せておきます。

# 結局どれくらい使ったのか
かかった時間とトークン数を3回分まとめてみました。
トークン数は入力と出力の合計です。
2回目と3回目は比較画像や動画を作っていた時間も含んでいます。

| 作ったもの | 時間 | トークン数 | 推定クレジット |
| --- | ---: | ---: | ---: |
| 1回目のゲーム | 18分6.3秒 | 12,989,868 | 182.67 |
| 2回目のサンタと街 | 25分33.3秒 | 29,953,962 | 525.36 |
| 3回目のキャラ選択とトナカイ | 21分46.1秒 | 34,842,706 | 557.25 |
| 合計 | 1時間5分25.7秒 | 77,786,536 | 1,265.28 |

朝までかけていいと言った3回目は22分弱で終わってました。
で、あの集合写真が出てきた3回目が一番トークンを使ってました。

3回分の集計結果と比較画像の撮り方は以下に置いておきます。

https://github.com/Pokeyama/shimoyama-qiita-articles/blob/main/assets/christmas-game/article/SOURCES.md

# まとめ
10分そこらでこんなの作れてしまうことに今更恐怖しています。
3Dゲームですら簡単なモックなら作れるようになってしまいました。
プログラマーの明日はどこに...。
