# @atsugihoumon Instagram 投稿

精神科訪問看護師が発信する、こころの健康についての毎日の投稿（フィード＋ストーリーズ）。

- `content/` 投稿の原稿（JSON）
- `templates/` 画像のデザイン
- `scripts/generate.js` 原稿から画像とキャプションを作る：`node scripts/generate.js content/week1.json`
- `scripts/post.py` Instagramに投稿する：`python3 scripts/post.py 1`
- `output/dayNN/` できあがった画像（feed.png / story.png）とキャプション

⚠️ 公開リポジトリです。利用者さんの情報など、個人情報は入れないでください。

## うまく投稿できないとき
| エラー | 原因 | 対応 |
|---|---|---|
| `API access blocked`（code 200 / subcode 5258005） | Meta側でアプリへのアクセスが止まっている。2026/11/30に発生 | https://developers.facebook.com/apps/ にパソコンでログインし直す（再ログインを求められたら応じる）。それだけで解除された |
| `Invalid OAuth access token`（code 190） | トークンの期限切れ、または無効 | Metaの「API setup with Unified login」でトークンを作り直し、クラウド環境の graph.facebook.com 用シークレットを入れ替える |
