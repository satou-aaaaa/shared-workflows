# 定額評価で、赤い Check のまま13本をマージし、整える点数の基準も知らないうちに超えていた

- 種類: 手順の抜け
- 場所: satou-aaaaa/teigaku-hyoka の `.github/workflows/design-doc.yml`（呼び出しの写しが古く、`paths:` で docs を触る PR にしぼっていた）と `.github/workflows/ci.yml`（ui ジョブ）
- 気づいた人: 360度評価の続きを引き継いだスレッド（Check が「支払い上限で動かない」のではなく、PC ランナーで動いていて本当に赤だった）
- 影響: #91〜#103 の13本は、Check（画面の通しテスト ui）が赤のまま「Actions が動かないから手元の試験だけで」とマージされた。ui の赤は本物（#102 が足した「直す理由」の欄を通しテストが取り違え、30秒待って落ちる）で、そのうえ全ページにアイコンの指定が無く `/favicon.ico` の 404 が JS のエラー扱いになっていた。さらに整える点数（refactor-scan）が `worker.js` 315.5→353.9・`app.js` 90.2→131.1 などに上がっていたが、検査が走らず誰も気づかなかった。

## 起きたこと
- 前のスレッドは、Check が赤・queued のままなのを「Actions の支払い上限」と読み、手元の `npm test` だけでマージした。実際は PC ランナー（DESKTOP-LHGU0ET）で動いていて、1台なので順番待ちが長いだけだった。赤の中身（落ちた段・ログ）は読まれなかった。
- 画面の写しの保存（upload-artifact）も「Artifact storage quota」で落ちており、本物の失敗と見分けにくかった。

## 原因
- 赤の理由を読まずに、思い込みで「CI は使えない」と決めた。
- Design doc 検査（整える点数の基準・ADR が要る変更）が `docs/design/**`・`docs/decisions/**` を触る PR でしか走らない古い写しのままだった（`template/docs/design-doc-workflow.yml` は既に全 PR で走る形に直っていた）。
- 手元で画面の通し（`tools/ui-check.mjs`）を回す決まりが AGENTS.md に無かった。

## なぜ見つからなかったか
- 検査が走るのは docs を触った PR だけで、機能の PR 13本では一度も走らなかった。
- 赤い Check を「支払い上限のせい」と決めたため、ログを開く人がいなかった。

## 対策
- [x] 直す: ui の取り違えとアイコンの 404（teigaku-hyoka #104）／整える点数を基準以下に戻した（#109〜#115。worker.js 353.9→51.4・app.js→62.6・mcp.js→0・sheets.js→17 ほか。試験は弱めず、基準も書き換えず）
- [x] 防ぐ: teigaku-hyoka の `design-doc.yml` から `paths:` を外し、全 PR で走らせた（#115）。`test/pages.test.js` が「どのページも icon の指定を持つ」を見る（#104）。AGENTS.md に「赤い Check は理由を読んでからマージ・画面を触る変更は手元で ui-check」を書いた（#104）
- [x] 防ぐ: 画面の写しの保存（付け足し）が落ちても Check を赤にしない（`continue-on-error`）。試験本体の失敗は赤のまま
- [x] 見つける: 他の有料サービス・ゲームの `.github/workflows/design-doc.yml` に `paths:` が残っていないか確かめ、template に合わせる（担当: ドラえもん（評価サービスのスレッド）・期限: 2026-12-29） → 2026-12-22 確認：yosoku-game #86・coedo-kit #112 に残っていたので外した。ほかの6サービスは外れていた。template は元から paths なし
- [x] 防ぐ: `scripts/pr-merge.mjs` が赤い実行のジョブの注記を読み、支払い上限だけで始まれなかったものと本物の失敗を分ける（本物の赤は手元の結果でマージしない）。自己テスト付き（この PR）
