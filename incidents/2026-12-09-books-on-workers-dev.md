# 自社用の帳簿の画面を workers.dev のアドレスで本番に出した

- 種類: 手順の抜け
- 場所: satou-aaaaa/coedo-kit の services/books（帳簿の画面）、scripts/setup-service.mjs
- 気づいた人: Claude（プロジェクトの取りまとめ役）
- 影響: 帳簿の画面が約10分、個人のアカウント名の入った workers.dev のアドレスで開けた。中はログインが要るので、帳簿の中身は見られていない。パスキーはまだ誰も登録していないので、作り直しは要らない。

## 起きたこと
- 12/9 17:13 JST、coedo-kit #28 で帳簿の画面 coedo-books を `coedo-books.<アカウント>.workers.dev` で出した。決まり（docs/decisions/0003・routines/common.md）は「会社のサービスは `<名前>.coedoworks.com`」。

## 原因
- 決まりの書き方が「お金をとるサービス」で、自社用の画面は当てはまらないと読んだ。
- setup-service の「workers.dev のまま」の知らせは、値段（--plan）があるときだけ出る作りだった。帳簿の画面は値段が無いので出なかった。

## なぜ見つからなかったか
- check-setup-service.mjs は値段ありの回でしか知らせを確かめていなかった。coedo-kit の test/billing.test.js も、外に開く Worker に独自ドメインを求めていなかった。

## 対策
- [x] 直す: coedo-kit の services/books を books.coedoworks.com（Custom Domains）にし、workers_dev を閉じる。
- [x] 防ぐ: `scripts/setup-service.mjs` は値段が無くても、APP_URL が workers.dev なら「✋ workers.dev のまま」を出す。`scripts/check-setup-service.mjs` に値段なしの回を足した。直しを外すと落ちる（確かめた）。coedo-kit の test/billing.test.js は、外に開く Worker（PUBLIC）に coedoworks.com の custom_domain・APP_URL のそろい・workers_dev: false を求める。
- [x] 見つける: Setup service の Summary の「✋」に出る（`scripts/setup-service.mjs` の report.manual）。
