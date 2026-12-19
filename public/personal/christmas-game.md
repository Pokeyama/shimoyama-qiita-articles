---
title: CodexのGPT-6.3 Astraにクリスマスゲームを作ってもらった
tags:
  - codex
  - three.js
  - ゲーム制作
private: true
updated_at: '2026-12-20T00:36:19+09:00'
id: cf795f67d7d4879bbf72
organization_url_name: null
slide: false
ignorePublish: false
posting_campaign_uuid: null
agreed_posting_campaign_term: false
---
# はじめに

会社でCodexを契約してもらえたので、GPT-6.3 Astraでクリスマスゲームを作ってみました。

ゲームづくりに時間を掛けたくないので、半日くらい掛けていいから作っておいてと頼みました。

矛盾してますね。
掛けたくないのは**自分の時間**です。

アドバンスト・ネットのAdvent Calendar 2026、25日目の記事です。

https://qiita.com/advent-calendar/2026/advancednet

# 1回目にできたゲーム

Santa’s Last Flightという、サンタのソリで雪の街を飛び回るブラウザゲームです。
3分で何軒にプレゼントを配れるか、というスコアアタックで、GitHub Pagesで遊べます。

https://pokeyama.github.io/shimoyama-qiita-articles/christmas-game/

![Santa’s Last Flightのタイトル画面](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/final-desktop-cover.png)

煙突の上に金色の目印が出るので、近づいてマークが緑になったらプレゼントを落としましょう。
PCなら矢印キーでソリを操作し、スペースで投下できます（長押しすると投下できるタイミングで落としてくれます）。
スマホでは画面左下のスティックと右下のボタンで操作します。

紫のリングをくぐると、一度の投下で近くの家にもまとめて配れます。

![最初の紫のリングを通過して一斉配達](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/round-magic.png)

配達に成功すると窓が明るくなるので、次はまだ配っていない家を探します。

ソースは以下のレポジトリに置いてあります。

https://github.com/Pokeyama/shimoyama-qiita-articles/tree/main/christmas-game

# どこまで任せたか

最初はAstraとゲームの案を相談しました。
ブラウザで遊べることと、見栄えするものがいいという話をして、雪の街をソリで飛ぶ案にしました。

作り始める前に言ったのは、細かい調整は自分でやらないことと、時間や使用量を後から確認できるように記録しておくことです。
どのモデルをどのサブエージェントに使うかもAstraに任せました。

1回目の開発中に自分がチャットでやりとりしたのは、公開先とGitHubの認証の2件です。

# 作業の分担

親エージェントにはGPT-6.3 Astraを使い、推論設定は`high`です。
AstraはThree.jsとTypeScriptでゲーム本体を書きながら、街、ソリ、音をGPT-6.2 Solに並行で実装させていました。

実際にどのタイミングでサブエージェントを起動していたか、ログから図にしてみると以下のようになりました。

![親と各サブエージェントの稼働時間](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/metrics/timeline.png)

街の担当には、建物を描画するほかに、プレゼントを落とせる煙突の座標も返してもらいます。
ゲーム本体がその座標を使って着弾先を決めるので、街を作る側で家の配置を変えても追従できます。

街の屋根や窓は、形と材質ごとに`InstancedMesh`でまとめて描画しています。
配達済みの家は、家ごとに取っておいた窓のインデックスを使って、その窓の色だけ明るくしてあげます。

ソリの担当は、トナカイの脚や手綱も動くようにモデルを作っています。

音の担当はWeb Audio APIでベルや風の音を鳴らしています。
風の音はノイズから作っていて、ブーストするとフィルターの設定が変わるようになっていました。

途中でGPT-6.1 Terraがコードをレビューし、背の高い建物の近くでプレイヤーの高さの扱いが揃っていないことを指摘しました。
Astraが飛行中の座標を計算する側で高さを補正し、カメラやリングの判定も同じ座標を使うように直しています。

# タイトル画面のソリが切れていた

最初に撮ったPC版のスクショです。

![調整前のタイトル画面。画面右でソリが切れている](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/01-desktop-cover.png)

ソリが画面から出てる。
AstraがPlaywrightでChromeを起動してスクショを撮り、画像を見てソリの位置を調整していました。

PlaywrightではPC相当の横長画面とスマホ相当の縦長画面で、タイトルから飛行を始めて投下、一時停止、再開をしています。

3分間ゲームを遊ばせるテストもあるのですが、1回目は225秒待ってタイムアウトしていました。
3分のゲームなのに。

ログを見ると以下のように出ています。

```text
15 × locator resolved to hidden <body data-state="finish">…</body>
```

**ゲームは終わってました。**

Playwrightの`waitForSelector`で終了状態の`body`が表示されるのを待っていましたが、画面を固定配置にしているので`body`自体には高さがありません。
そこで以下のように要素がDOMにあるかどうかを見るように変更しています。

```js
await page.waitForSelector('body[data-state=finish]', {state: 'attached', timeout: 5000})
```

修正後は花火のあとに結果が出て、もう一度飛んだときにスコアが0に戻るところまで確認できました。
この回はスペースを押しっぱなしにして、途中で左旋回やブーストも入れて44軒、7,600点です。

![配達終了後の花火](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/round-fireworks.png)

# 1回目の時間とトークン数

Apple M5のMacでヘッドレスのChromeを使い、1440×900でプレイ中の`requestAnimationFrame`の回数を数えると、179.99秒で10,793回（平均59.96FPS）でした。
スマホの確認はChromeで画面サイズとタッチ操作をエミュレートしたところまでです。

開発開始からこのテストが終わるまで**18分6秒**でした。
並行で動いたサブエージェントの作業時間は足していません。

Codexのローカルログからモデル別にトークンを集計すると、以下のようになりました。
親は開始前後の累積値の差分、サブエージェントはそれぞれの最後の累積値を使っています。
ゲームを作り始める前の相談と、並行してこの記事を書いたサブエージェントは集計の外です。
親が計測や公開の準備をしていた分は入っています。

| モデル | 入力 | うちキャッシュ入力 | 出力 | 推定クレジット |
| --- | ---: | ---: | ---: | ---: |
| GPT-6.3 Astra | 10,201,384 | 10,106,407 | 35,342 | 155.40 |
| GPT-6.2 Sol（3体合計） | 2,586,106 | 2,476,611 | 60,864 | 26.88 |
| GPT-6.1 Terra | 105,569 | 98,049 | 603 | 0.39 |
| 合計 | 12,893,059 | 12,681,067 | 96,809 | 182.67 |

入力と出力を合わせて12,989,868トークン。
入力の98.36%はキャッシュに当たっています。
表のクレジットは、キャッシュに当たった入力、残りの入力、出力にそれぞれStandardの単価を掛けて出しました。
出力トークンには思考分が含まれているので、思考分を足し直す必要はありません。

https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business

3人並列で動かしたSolの合計が26.88で、親のAstraだけで155.40。
親の方が随分使ってますね。

これは手元のログからの換算値なので、会社の契約で実際に消費した枠や請求額まではわかりません。
計算に使ったトークン数はモデルごとに集計して置いておきます。

https://github.com/Pokeyama/shimoyama-qiita-articles/blob/main/assets/christmas-game/metrics/report.json

# 2回目はローカルのBlenderを使ってもらう

20分そこらでここまでできたのはすごいんですが、肝心のグラフィックが。。。

自分のMacにBlenderが入っているので、以下のようにお願いしてみました（抜粋）。

> ローカルのblender使っていいからここからモデルとか街とかグラフィックのブラッシュアップできる？
>
> 目標は原神のグラフィックレベル

## サンタとトナカイの比較

サンタとトナカイを並べてみましょう。
左が1回目で、右がBlenderを使った2回目です。
比較用にそれぞれのゲームからソリを読み込んで、カメラと照明を揃えて撮ってもらいました。

![上からサンタ、トナカイ、ソリ全体。左が1回目、右がBlenderを使った2回目](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/article/sleigh-v1-v2.png)

めっちゃ変わってる。

1回目のサンタの顔の一部を抜粋するとこんな感じです。

```ts
face.oval([0, 0.09, 0.015], [0.244, 0.251, 0.226], 0xf2b18c)
face.oval([0, 0.05, 0.115], [0.247, 0.213, 0.145], ivory)
face.oval([0, -0.098, -0.151], [0.207, 0.241, 0.147], ivory, [-0.21, 0, 0])
```

`oval`の中でThree.jsの`SphereGeometry`を引き伸ばしたり回転させたりしています。

2回目はAstraがPythonでスクリプトを書いて、ローカルのBlenderで実行していました。
サンタとソリとトナカイをまとめて`hero.glb`に出力して、Three.js側で読み込んでいます。

ちなみにこのファイルに入っているトナカイは1頭です。
ゲーム側でもう1頭分コピーして、片方だけ鼻を赤く光らせていました。

今回はサブエージェントにもAstraを3体使って、サンタ一式、家と木、城や山をそれぞれ担当しています。
1回目にサンタを作ったのはSolなので、どこまでがBlenderのおかげかはわかりません。

## 街の比較

どちらも残り2分51秒で同じ線路の上を飛んでいるスクショがあったので貼っておきます。

1回目

![1回目の残り2分51秒。線路の向こうに雪山が見える](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/e79d2a79fca40d49d9a126c0fb9d7c0f10a3acf5/assets/christmas-game/screenshots/round-village.png)

2回目

![2回目の残り2分51秒。同じ線路の向こうに雪をかぶった木が並んでいる](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/polish/screenshots/round-village.png)

家の形も変わってますが、配達先200軒の煙突の座標はそのままです。

どうやって位置を合わせているのか見てみたら、煙突の位置を決める直前に以下の処理が入っていました。

```ts
for (let i = 0; i < (detail ? 18 : 12); i++) random()
```

乱数を12回か18回生成して捨ててる。

1回目は壁や屋根の色、窓の色、木の枠の有無をランダムで決めています。
そのあと同じ乱数生成器で煙突の位置を決めていました。
乱数のシード値は両方とも`67435`で固定です。

家のモデルを差し替える際に色を決める処理を消すと、同じシード値でも煙突の位置を決めるときに取れる乱数が変わってしまいます。
なので元々呼んでいた分だけ先に`random()`を呼んでいるみたいです。

## 背景の船とお城

あと個人的にすごいなと思ったのが、背景にある船とお城です。
2回目のゲームには鑑賞モードまでついていたので、そちらで撮ったスクショを貼っておきます。

空飛ぶ郵便船

![雪山の上を飛んでいるクジラの形をした郵便船](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/dcecbc231d717ebb6864c386b40b6e28f04d0848/assets/christmas-game/polish/screenshots/final-gallery4.jpg)

星を抱く城

![オーロラを背景に、てっぺんの星と窓が光っているお城](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/dcecbc231d717ebb6864c386b40b6e28f04d0848/assets/christmas-game/polish/screenshots/final-gallery3.jpg)

# 3回目はキャラ選択

ここまでできるならもうちょっと欲張ってみます。
2回目の状態を保存してもらって、以下のお願いをしました。

> 目標は原神のようなイケメンキャラと美少女キャラでのキャラ選択できるようにして
> トナカイもそれにあわせてブラッシュアップ
> 朝までかかってもいいから遠慮なくやって

今回もサブエージェントはAstraが3体です。
1体がトナカイを作っている間に、残りの2体でキャラを作っていきます。
顔と髪を作る担当と、体と衣装を作る担当に分かれていました。

できたゲームのタイトル画面です。

![3回目のタイトル画面。ルミアとカイルの2人から選べる](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/finale/screenshots/final-pc-cover.jpg)

ソリやトナカイの装飾もルミアを選ぶと赤、カイルを選ぶと青になります。

最後にAstraがBlenderで集合写真も撮ってくれました。

![Blenderで撮ったルミア、カイルとトナカイの集合写真](https://raw.githubusercontent.com/Pokeyama/shimoyama-qiita-articles/a3dfffdc3d903d01729075d345892dc63656a58c/assets/christmas-game/finale/screenshots/company.png)

**最後のはひどいですねｗ**

まあこれもAstraのポン出しの現実ということでそのまま載せておきます。
ポン出しと言っても、Astra自身はスクショを撮って何度も修正しています。
2回目も3回目も自分が最初にお願いしてから、完成するまでに追加で指示した回数は0回です。

# 3回分でどれくらい使ったか

2回目と3回目も同じようにログを取ってもらっていたので集計してみました。
時間は各回の経過時間で、2回目と3回目は比較用の画像や動画を作っていた時間も含みます。

| 作ったもの | 時間 | トークン数（入力＋出力） | 推定クレジット |
| --- | ---: | ---: | ---: |
| 1回目のゲーム | 18分6.3秒 | 12,989,868 | 182.67 |
| 2回目のサンタと街 | 25分33.3秒 | 29,953,962 | 525.36 |
| 3回目のキャラ選択とトナカイ | 21分46.1秒 | 34,842,706 | 557.25 |
| 合計 | 1時間5分25.7秒 | 77,786,536 | 1,265.28 |

3回目だけで1回目の倍以上トークンを使ってました。
3回分の集計元と比較画像の撮影方法は以下に置いておきます。

https://github.com/Pokeyama/shimoyama-qiita-articles/blob/main/assets/christmas-game/article/SOURCES.md

# まとめ

20分そこらでゲームができたのもすごいんですが、個人的には1回目と2回目のサンタの違いにびっくりしました。
で、もうちょっと欲を出してイケメンと美少女を作ってもらった結果、サンタがいなくなりました。
