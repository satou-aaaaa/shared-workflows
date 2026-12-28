# 会社のサイトで、本文の最後の行に「す。」「い。」だけが落ちていた

- 種類: 表示
- 場所: 会社のサイト（coedoworks-site）の全ページ。同じ作り（共通の見た目 ui/base.css）の有料サービスにも起こりうる
- 気づいた人: satou さん（「文字がちょっとずれているところがある」）
- 影響: トップ・サービスの紹介・特商法など全ページの本文で、段落の最後の行に1〜2文字だけが落ち、表の見出し（販売事業者など）が1字ずつ折れていた。スマホ幅で約45か所、PC 幅で約10か所。

## 起きたこと
- 12/10 satou さんの指摘で、スマホ幅と PC 幅の画面を撮って見た。見出しは文節で折れていたが、本文（p・li・表のセル）は1文字ずつの折り返しだった。

## 原因
- 共通の見た目（coedo-kit の ui/base.css）の `word-break: auto-phrase`（日本語を文節で折る）が h1〜h3 だけで、本文の p・li・td に付いていなかった。`text-wrap: pretty`（最後の行を1〜2字にしない）も無かった。

## なぜ見つからなかったか
- ui-check は「はみ出し・コントラスト・押す所の大きさ・h1」を測るが、折り返しの形は測っていなかった。1〜2字の行はどの既存の検査にも引っかからない（はみ出さず、色も足りている）。

## 対策
- [x] 直す: 会社のサイトの public/style.css に、p・li・td・th などへ `word-break: auto-phrase; text-wrap: pretty` を足した（coedoworks-site の PR）。直す前後で、最後の行が1〜2字の文を測ると 約55か所→0 か所。
- [x] 防ぐ: `scripts/ui-check.mjs` に設定 `"orphans": true`（U15）を足した。画面に出た文の最後の行が1〜2字なら落とす。会社のサイトの qa/ui-check.json で有効（この PR）。
- [ ] 防ぐ: 有料サービスの各 repo（roumu・skill-saiyo・teigaku-flow・teigaku-hyoka・yosoku・zairyu）の qa/ui-check.json にも `"orphans": true` を足し、落ちたら共通の見た目（coedo-kit の ui/base.css）の本文にも同じ2行を足して `sync.mjs --css` で配る（担当: 有料サービスのデザイン担当スレッド、期限: 2027-01-09）。（12/28 に延ばした。対象は非公開の有料サービス repo で、この見回りの読める範囲の外。サービスを育てる回（`routines/service-improve.md`）で1つずつ足す）
