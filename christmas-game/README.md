# Santa’s Last Flight

[ブラウザで遊ぶ](https://pokeyama.github.io/shimoyama-qiita-articles/christmas-game/)

3分で何軒にプレゼントを届けられるかを競うフライトゲームです。WebGL 2を使えるブラウザで開いてください。音は最初のボタン操作で始まります。

| 操作 | キーボード | タッチ |
| --- | --- | --- |
| 旋回、上昇・下降 | 矢印またはWASD | 左スティック |
| 投下 | スペース | ギフトボタン |
| 加速 | Shift | 右の加速ボタン |
| 一時停止 | Esc、P | 右上の一時停止 |

金の印が緑に変わったら投下。長押しすると範囲に入った煙突を自動で狙います。タイミングを合わせて低空から狙うと得点が上がります。青いリングで加速、紫のリングで9秒間の一斉配達ができます。地図の金色の点が未配達の家です。街の外周では自動で引き返します。

ベストスコアとサウンド設定は端末のlocalStorageに保存します。シェアは端末の共有メニューを開くか、結果をコピーします。

## 開発

Node.js 22.18以降でこのフォルダを開き、次のコマンドを実行します。

```sh
npm ci
npm test
npm run dev
```

TypeScriptとThree.jsで街、ソリ、エフェクトを生成し、Web Audio APIで音楽と効果音を合成しています。外部の画像や音声素材は使用していません。

```sh
npm run build
npm run preview
```

ローカルにGoogle Chromeをインストールした環境では、プレビュー中に別のターミナルから以下のテストを実行できます。URLは起動したサーバーに合わせて変更してください。実測テストは記録を上書きするので、必要な画像とJSONは先に退避してください。

```sh
node checks.mjs test http://127.0.0.1:4173/
node endurance.mjs http://127.0.0.1:4173/
```

GitHub Actionsはmainブランチのゲーム関連ファイルの更新時にテストとビルドを実行し、distの中身だけをPagesのchristmas-game/に配置します。
