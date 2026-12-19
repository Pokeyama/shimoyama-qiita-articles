# クリスマスゲームの比較画像

- `sleigh-v1-v2.png`は記事用に撮影した比較画像。左は初版（e79d2a7）の`christmas-game/src/sleigh.ts`、右はサンタ版（blender-v2.tar.gz）の同じファイルと`public/models/hero.glb`を使用した。サンタ版のGLBは[モデル一覧](../polish/metrics/models.json)のheroに対応する。
- 両方の`makeSleigh()`が作ったモデルを読み込み、`update(0.34, 0, 0)`を実行した。各段で左右のカメラの位置、注視点、画角、ライト、背景を揃え、材質やシェーダーは各版のものを使用。Three.jsで描画し、Chromeで撮影した。ゲーム画面にある街やUIは表示していない。
- 街の2枚は初版とサンタ版の`screenshots/round-village.png`。両方ともテスト中の残り2分51秒、2,075点の画面。厳密に同一フレームを指定したものではない。
- [空飛ぶ郵便船](../polish/screenshots/final-gallery4.jpg)と[星を抱く城](../polish/screenshots/final-gallery3.jpg)は2回目のゲームの鑑賞モードで撮影した。どちらもゲーム画面のスクリーンショット。
- キャラ選択版は`finale/screenshots/final-pc-cover.jpg`が実際のタイトル画面。`finale/screenshots/company.png`はBlenderの集合写真。
- 時間、トークン、クレジットの集計元は[初版](../metrics/report.json)、[サンタ版](../polish/metrics/report.json)、[キャラ選択版](../finale/metrics/report.json)。各回で計測した区間のみを合算した。この記事用に撮影した作業は含まない。
