# @atsugihoumon Instagram 投稿

精神科訪問看護師が発信する、こころの健康についての毎日の投稿（フィード＋ストーリーズ）。

- `content/` 投稿の原稿（JSON）
- `templates/` 画像のデザイン
- `scripts/generate.js` 原稿から画像とキャプションを作る：`node scripts/generate.js content/week1.json`
- `scripts/post.py` Instagramに投稿する：`python3 scripts/post.py 1`
- `output/dayNN/` できあがった画像（feed.png / story.png）とキャプション

⚠️ 公開リポジトリです。利用者さんの情報など、個人情報は入れないでください。
