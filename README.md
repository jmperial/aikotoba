# AIことば

AIに合言葉を言わせて、扉を開ける謎解きパズルです。

**▶ 遊ぶ: https://jmperial.github.io/aikotoba/**

スマホでもパソコンでも、ブラウザーで開くだけで遊べます。登録もインストールもいりません。

![AIことばの表紙](img/ogp.png)

## 遊び方

- 扉は、AIが合言葉を言うと開きます。
- 手札の言葉カードをAIに読ませると、AIは「次に来る言葉」を予想して、1位の言葉を言います。
- 手札にない言葉は、先にAIに言わせて作ります。
- 扉が開くと、AIがなぜそう答えたのかが、カードごとに出ます。
- 本編は60扉。12枚開けると、無限の扉でも遊べます。

時間制限はありません。じっくり考えるパズルです。

## 中のAI

かざりではなく、本物の小さなトランスフォーマーです。

- 3層、4ヘッド、約60万個の重み。言葉は337語
- 計算はすべてブラウザーの中。サーバーも外部ライブラリも使いません
- 学習に使ったのは、このゲームのために作った「言葉のつながり」の表（2139組）と短い文の型だけです。答えはAIの思いこみで、正しい知識とは限りません
- 画面に並ぶ①②③のAIは、同じ1つのAIを何回も使っています。読んだ言葉をそのまま答えないのは、このゲームの決まりです
- 扉が開くと出る「おまけの文」も、このAIがその場で書きます。あぶない文やおかしな文は、ルールで外しています
- カードの下に出る「なぜ」の言葉（「ハト時計」など）は、このAIが言ったものではなく、ゲームを作る時に前もって用意したものです

## 動くブラウザー

動作を確かめたのは、Chrome 159、Firefox 115と162、それにSafariと同じエンジンのWebKit（Safari 15.4、16.4、26.4ごろの版）です。iPhoneの実機では、まだ確かめていません。

## 遊ぶ人のデータ

- このページは、遊ぶ人のデータをどこにも送りません。通信するのは、ゲームのファイル（約1.3MB）を読みこむ時だけです
- Cookie、アクセス解析、広告、外部のサービスは使っていません
- 遊んだ記録（開けた扉、発見した言葉、気に入った文、設定など）は、そのブラウザーの中だけに残ります。名前や日時は入っていません。「遊び方」の下の「記録を消す」で消せます（音などの設定と、消した回数の数字だけは残ります）
- ブラウザーのデータを消すと、記録も消えます。Safariでは、7日ほど遊ばないと消えることがあります
- 置き場所のGitHub Pagesは、安全のために、見に来た人のIPアドレスを記録しています（[GitHubの説明](https://docs.github.com/ja/pages/getting-started-with-github-pages/what-is-github-pages)）

## ファイル

| 場所 | 中身 |
|---|---|
| `index.html` / `css/` | 画面 |
| `js/main.js` | 進行と操作 |
| `js/nn.js` / `js/model.js` | トランスフォーマーの計算と、学習ずみの重み |
| `js/brain.js` | AIに読ませて答えをもらう部分、おまけの作文 |
| `js/quest.js` | 謎解きのルール |
| `js/stages.js` / `js/stock.js` | 本編60扉と、無限の扉の208枚 |
| `js/words.js` / `js/links.js` | 言葉と絵、言葉のつながりとその理由 |
| `js/art.js` / `js/fx.js` / `js/audio.js` | 絵、演出、音（音はすべてその場で合成） |
| `tools/publish.js` | 公開用の一式を作る（下の「直して公開する時」） |

自分のパソコンで動かす時は、このフォルダーで `python3 -m http.server` を実行して、`http://localhost:8000/` を開いてください。

## 直して公開する時

直すのは `main` ブランチのファイルです。https://jmperial.github.io/aikotoba/ に出ているのは `gh-pages` ブランチで、`tools/publish.js` が作ります。

最初の1回だけ、公開用のフォルダーを作ります。

```bash
git worktree add ../aikotoba-pages gh-pages
```

直したら、`main` に入れてから公開します。

```bash
git add -A && git commit -m "直した" && git push
node tools/publish.js ../aikotoba-pages
git -C ../aikotoba-pages add -A && git -C ../aikotoba-pages commit -m "公開" && git -C ../aikotoba-pages push
```

## 権利

- 言葉の絵（`js/words.js`）: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji)（Flat）— Copyright (c) Microsoft Corporation。[MIT License](licenses/fluent-emoji-MIT.txt)
- 書体（`fonts/`）: Dela Gothic One、Reggae One、M PLUS Rounded 1c。ゲームで使う字だけを残した改変版です。[SIL Open Font License 1.1](licenses/fonts-OFL.txt)
- それ以外（プログラム、文章、扉、AIの重み）には、再利用のためのライセンスを付けていません
