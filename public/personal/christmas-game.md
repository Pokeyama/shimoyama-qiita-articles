---
title: CodexのGPT-6.3 Astraにクリスマスゲームを作ってもらった
tags:
  - codex
  - three.js
  - ゲーム制作
private: true
updated_at: '2026-12-19T00:07:25+09:00'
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

# 完成したゲーム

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

開始後に自分がチャットでやりとりしたのは、公開先とGitHubの認証の2件です。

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

# 時間とトークン数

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

# まとめ

サンタがプレゼントを投げるゲームを頼んだら、ソリが見切れたところの調整や、3分待って花火が上がるところの確認までやってくれました。
ゲームづくりに半日使っていいとは言いましたが、自分がやったのは案を選ぶところと公開まわりだけでした。
