# 雪よみから写した新作4本に、雪だるまの絵文字（❄️）が残った

- 種類: 検査の見逃し
- 場所: 新作の index.html のカード見出し（`<span>${isAd ? "📰" : "❄️"} ${esc(P.media)}</span>`）
- 気づいた人: 新作 kainushi-kimari・keihanzai-dore をスマホ幅で通して遊んだとき（12/25）。dosha-zencho・tsumi-dore にも同じ行がある
- 影響: 動物・刑法・軽犯罪法・土砂の問題の見出しに雪だるまが出ていた（見た目だけ。答えには関係しない）

## 起きたこと
- 4本とも前の新作（雪よみ）から画面を写して作り、見出しの絵文字を書き換えないまま公開した。

## 原因
- 写し残しの検査（`scripts/check-copy-leftovers.mjs`・各ゲームの QA「写し元の言葉が残っていない」）は文字（答え・2段目・出典・題材の語）だけを見ていて、絵文字を見ていなかった。

## なぜ見つからなかったか
- 検査は言葉の表で、絵は表に入れる決まりが無かった。QA の画面の検査も「見出しがある」までで、絵の中身は見ない。

## 対策
- [x] 直す: kainushi-kimari #2・keihanzai-dore の同じ PR で 🐾・📜 に替えた（dosha-zencho・tsumi-dore は別 PR）。
- [x] 防ぐ: `qa/run.mjs` の「写し元の言葉が残っていない」に ❄ を足した（kainushi-kimari #2）。
- [x] 見つける: `scripts/check-copy-leftovers.mjs` が、写し元の index.html にあり新作にもある絵文字のうち、写し元のまわりのゲームで2本以下しか使わないもの（題材の絵）を ✗ にする。自己試験を check.sh・Lint に足した（`node scripts/check-copy-leftovers.mjs --self-test`）。

## 残る穴
- 同じ絵文字を使うゲームがまわりに3本以上あると「共通の絵」とみなして通る（そのときは新作の題材に合う絵に替えてから出す）。

## 再発防止の確かめ方
- `node scripts/check-copy-leftovers.mjs --self-test`（check.sh・Lint）。
- 新作を写して作るとき: `node scripts/check-copy-leftovers.mjs <写し元> <新作>`（game-dev.md A 手順5）。
