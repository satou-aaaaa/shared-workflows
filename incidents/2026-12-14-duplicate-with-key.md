# 呼び出しの YAML に with: が2つ重なり、スキル採用の Design doc が12/12から毎回「ジョブなし」で赤だった

- 種類: 検査の見逃し
- 場所: スキル採用（satou-aaaaa/skill-saiyo）の `.github/workflows/design-doc.yml`。ほかのサービスの同じ呼び出しは未確認
- 気づいた人: 毎日の「有料サービスを日替わりで育てる」の回（main の Actions 一覧で）
- 影響: 本番・お客様への影響なし。main と PR への push のたびに Design doc が赤で、ADR の検査が12/12から一度も動いていなかった（PR の必須チェックではないので、マージは止まらなかった）。

## 起きたこと
- 呼び出しの `with:` に、入れはじめの `mode: warn`（dev-flow 手順34）と、自前ランナーの切り替え `runner:` を別々の時に足した結果、`with:` が同じ階層に2つになった。
- GitHub は同じキーの重なりを「workflow file issue」として扱い、ジョブを1つも作らずに失敗にする。ログも出ない。

## 原因
- 手順34とひな形のコメントが「`with: mode: warn` にしてよい」と書いていて、既にある `with:` の中へ足すのか新しく書くのかが分からない書き方だった。
- 各サービスのリポジトリには actionlint を回す検査が無く、重なったキーを見つける所がなかった（actionlint を回すのは shared-workflows の Lint だけ）。

## なぜ見つからなかったか
- ジョブが作られないため、PR の検査一覧にも失敗の理由が出ない。必須チェックでもないので、マージを止めなかった。

## 対策
- [x] 直す: `with:` を1つにまとめた（skill-saiyo #55）。
- [x] 防ぐ: skill-saiyo に `test/workflows.test.js`（AC-SKILL-WF-1）を足し、`.github/workflows/*.yml` の同じ階層の同じキーの重なりを `npm test` で見る（skill-saiyo #55）。直す前は落ち、直した後は通ることを確かめた。dev-flow 手順34の書き方を「既にある `with:` の中に足す」に直した（この PR）。
- [x] 見つける: （2026-12-15 に機械の検査 workflows.test.js へ置き換え済み）毎日の改善の回で、各サービスの `.github/workflows` に同じキーの重なりが無いかを見て、あれば直し、`test/workflows.test.js` を写す（担当: 有料サービスを日替わりで育てるルーティン、期限: 2026-12-21）。

## 再発防止の確かめ方
- skill-saiyo の `npm test`（test/workflows.test.js）。重なりを入れると落ちる。
