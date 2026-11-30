# 歴史ならべのホームに「文字 あ あ あ」が残り、押せる部品が上限を超えていた（177本に同じ形）

- 種類: 検査の見逃し
- 場所: rekishi-narabe の `index.html`（ホーム）、`scripts/ui-check.mjs`、`template/a11y/a11y.html`（版9）
- 気づいた人: 毎日の Common check（Issue「画面の決まりの違反」#699）
- 影響: rekishi-narabe のホームで、開いてすぐ見える押せる部品が 19（上限 18。routines/ui-rules.md U3）。11/29 の game-core 版10 で Ko-fi のボタンが大きくなり、たまたま 18 に下がっていた。同じ「文字 あ あ あ」の行は、公開中のゲーム 177 本のホームにもある（2026-11-29 に全部を開いて数えた）。

## 起きたこと
- 2026-11-26 の見やすさ 版9 で「文字の大きさ（小・中・大）」を全ゲーム共通の設定にし、sync-template の migrateFs が各ゲームの fsGet を共通の設定に向けた。
- 各ゲームのホームにあった「文字 あ あ あ」のボタンは消さずに残り、フッターの「見やすさ」と同じ働きの入口が2つになった。rekishi-narabe ではそのぶん押せる部品が上限を1つ超えた。

## 原因
- 共通部品へ移したとき、ゲームの側の古い入口を片付ける手順が無かった（移す処理は値の読み書きだけを直した）。

## なぜ見つからなかったか
- ui-check の U2（同じ働きの入口が二重）は、見やすさ・引き継ぎ・共有・感想・応援の目印（data-a11y-open など）だけを数え、「文字の大きさ」の別の入口を知らなかった。
- U3（押せる部品 18 まで）は数だけを見るので、上限に届かないゲームでは何も出なかった。

## 対策
- [x] 直す: rekishi-narabe のホームの「文字 あ あ あ」を消した（19→16）。QA に「ホームに文字の大きさの2つ目の入口が無い」を足した（rekishi-narabe #29）
- [x] 見つける: `scripts/ui-check.mjs` が、フッターの「見やすさ」があるのに画面にも文字の大きさを選ぶ所があると ::warning:: を出す。見分けられるかを Selftest（`scripts/fixtures/ui/config-dup.json`）で見る（この PR）
- [x] 防ぐ: `routines/ui-rules.md` U2 に「文字の大きさは見やすさの中で選ぶ」を書いた（この PR）
- [x] 直す: 残りのホームの「文字 あ あ あ」（数え直すと180本）を、`scripts/sync-template.mjs` の dropFsRow（行・CSS・押したときの処理・印をそろえる処理）と dropFsRowQa（QA の押す所は fsSet を直に呼ぶ・印やフォーカスを見る所は外す・キーボードの枠は visibility:hidden の部品を数えない）でまとめて消す。全180本を手元で写して QA を回した。`scripts/check-kiroku.mjs` が形を見る（2026-11-30）
- [x] 見つける: drift-check に `a11y:fsrow`（見やすさのあるゲームのホームに「文字 あ あ あ」が残る）を足した（2026-11-30）
- [x] 防ぐ: `routines/game-dev-detail.md` に「共通部品へ移す写しは、古い入口を消す処理も同じ PR に入れる」を書いた（2026-11-30）
- [x] 見つける: Template sync の PR が全ゲームでマージされたのを確かめ（公開の180本を写して数え、残り0本）、`scripts/ui-check.mjs` の二重を ::warning:: から落とすに上げた。`.github/workflows/selftest.yml` は落ちることを見る（2026-11-30）
- [x] 直す: 最後の1本 chizu-kigo は、前からあった QA の落ち（記号さがしの読み上げにほかの記号の名前。日付で選び肢の組が変わり 11/30 に初めて出た）で写す PR が止まっていた。説明を直し、全部の記号で見る検査を足した（chizu-kigo #23。incidents/2026-11-30-chizu-kigo-alt-names-other-symbol.md）
