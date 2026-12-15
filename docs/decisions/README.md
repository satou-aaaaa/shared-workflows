# 決めたことの記録（ADR）の一覧

<!-- node <shared-workflows>/scripts/design-doc.mjs index . で作り直す。手で直さない（Design doc の検査が古さを見る） -->

採用した ADR の本文は書き換えない。変えるときは新しい ADR を作って置き換える（shared-workflows の routines/dev-flow.md「ADR」）。

| 番号 | 決めたこと | 状態 | 日付 | 取り消しやすさ | 見直す日 |
| --- | --- | --- | --- | --- | --- |
| [ADR-0001](0001-call-parts-at-main.md) | 共通部品は SHA でなく @main で呼ぶ | 採用 | 2026-11-07 | 戻しやすい | 2027-06-01 |
| [ADR-0002](0002-design-docs-and-adr.md) | 新しいシステムはデザインドックから始め、大事な決めごとは ADR に残す | 採用 | 2026-12-09 | 戻しやすい | 2027-06-09 |
| [ADR-0003](0003-paid-services-on-coedoworks.md) | お金をとるサービスは coedoworks.com のサブドメインで出し、無料ゲームは GitHub Pages のままにする | 採用 | 2026-12-09 | 戻しやすい | 2027-06-09 |
| [ADR-0004](0004-test-first-development.md) | 有料サービスはテストから作り、受け入れ条件・用語・ドメインの層を CI で見る | 採用 | 2026-12-09 | 戻しやすい | 2027-06-09 |
| [ADR-0005](0005-other-practices-policy.md) | TDD・BDD・DDD のほかの手法は「採用・次に・見送り」の表で決め、入れるのは取り消せて無料のものから | 採用 | 2026-12-11 | 戻しやすい | 2027-03-11 |
| [ADR-0006](0006-law-first-and-silent-failure-watch.md) | 法令を優先し、静かな故障を機械で見張る | 採用 | 2026-12-15 | 戻しやすい | 2027-06-15 |
| [ADR-0007](0007-refactor-loop-red-first.md) | リファクタリングを測って常に回し、赤→緑を確かめる | 採用 | 2026-12-15 | 戻しやすい | 2027-03-15 |
| [ADR-0008](0008-agile-practices-for-ai.md) | アジャイルの手法は AI だけで回すのに効くものを採る | 採用 | 2026-12-15 | 戻しやすい | 2027-03-15 |
