# 新しい Cloudflare Worker の初回の Deploy が、workers.dev を有効にする所で落ちた（code 10007）

- 種類: 公開・CI
- 場所: 非公開の商用アプリ（Cloudflare Workers）の Actions「Deploy」
- 気づいた人: AI（マージ後に Deploy の結果を見ていた）
- 影響: 初回の公開が数分遅れた。お客さんはまだいなかった。

## 起きたこと
- 12/8 1:52 JST、鍵を入れて最初の Deploy が動いた。DB の形を進めるのと、ファイルと Worker のアップロードは通った。
- 直後の workers.dev を有効にする呼び出しが `This Worker does not exist on your account [code: 10007]` で落ちた。
- 失敗したジョブを1回やり直すと、同じ中身で通り、公開ページが開けた。

## 原因
- 新しい Worker は、アップロードの直後にはまだ API から見えないことがある（同じ中身のやり直しで通ったことからの見立て。Cloudflare の文書には書かれていない）。Deploy の手順は、最初の1回が失敗したら終わる形で、やり直しの仕組みが無かった。

## なぜ見つからなかったか
- dry-run（Check）はアップロードしないので、Cloudflare 側の初回だけ起きる遅れは CI では起きない。初回の本番 Deploy は一度しか無く、前もって試す場が無かった。

## 対策
- [x] 直す: 失敗したジョブを1回やり直し、公開ページが開けることをブラウザで確かめた。
- [x] 防ぐ: Deploy の「出す」を、失敗したら30秒おいて1回だけやり直す形にした（同じ中身を出し直すのは安全）。その非公開リポジトリの PR #5。
- [x] 見つける: 出したあとに `/api/health` を確かめる手順と、1日1回の Watch がすでにある（その非公開リポジトリの `.github/workflows/deploy.yml`・`watch.yml`）。
