# ソフトウェア開発の流れ（新しいシステム・大きな機能を作るとき）
<!-- style: v1 -->

（2026-12-08 satou さん「実際にソフトウェア開発をするって時のフローを、整理してほしい」「新しくシステム作るとき、とりあえずデザインドック作ってみましょうか」「デザインドックの仕組み自体を自動化」）

## 目的

全体の流れ（誰が何を自動でするか・カードで聞く線）は [../docs/flow-overview.md](../docs/flow-overview.md)。ここはその中の「設計と決定記録」「テストを先に」の手順。

新しいシステム（商用のサービス・道具・アプリ）や大きな機能を、コードより先に **デザインドック**（設計の文書）で考えをそろえてから作る。
決めたことは **ADR**（決めたことの記録）に1件1ファイルで残し、あとから「なぜこうしたか」を誰でも読めるようにする。
ゲームの新作は [game-dev.md](game-dev.md)・[game-factory.md](game-factory.md) の流れ（体験目標と題材 Issue）で進め、ここは使わない。

## 使う道具

- `scripts/design-doc.mjs`（このリポジトリ）：デザインドック・ADR をひな形から作る（`new`・`adr`）、ADR の一覧を作り直す（`index`）、形を調べる（`check`）、PR で守る（`pr`）。
- ひな形：`template/docs/design/TEMPLATE.md`（デザインドック）・`template/docs/decisions/TEMPLATE.md`（ADR）。
- CI の部品 `.github/workflows/design-doc.yml`。呼び出し側は `template/docs/design-doc-workflow.yml` を `.github/workflows/design-doc.yml` に写す。
- 調べもの：WebSearch・WebFetch（ほかの AI は自分の検索。[tool-map.md](tool-map.md)）。
- satou さんに選んでもらうこと：カード（ほかの AI・人は Issue のラベル needs-decision。[tool-map.md](tool-map.md)）。
- スキル design-doc（`bootstrap/skills/design-doc/SKILL.md`）がこの手順書を読ませる。

## 手順

`<sw>` は shared-workflows を clone したフォルダ、`<repo>` は作るシステムのリポジトリのフォルダ。

### A. 書くかを決める

1. 下の「迷ったとき」の表で、デザインドック・ADR・どちらも書かない、のどれかを決める。

### B. 調べる（コードを書く前）

2. 需要・競合・法令・値段を調べ、`<repo>/docs/research.md` に出典つきで書く（例：skill-saiyo・zairyu-kigen・teigaku-flow の docs/research.md）。
3. 作り（部品・無料枠・鍵）の公式の説明を読み、要点と URL を控える。

### C. デザインドックを書く

4. `node <sw>/scripts/design-doc.mjs new <repo> <英小文字-ハイフンの名前> "<題>"` を実行する。`docs/design/NNNN-<名前>.md` ができる。
5. この順に埋める：概要 → 目標・目標にしないこと → 使う人と場面 → 用語・境界・受け入れ条件（H の手順）→ 検討したほかの案（2つ以上。「作らない」「既製品を使う」も案にする）→ 設計 → 横断の心配ごと → テスト → 公開と戻し方 → 危ないこと → 出典。
6. 当てはまらない節は見出しを残して「なし（理由）」と1行書く。
7. 長さは新しいシステムで3〜10ページ、小さな機能で1〜3ページ。超えたら、小さな問題ごとに別のドックに分ける。
8. 大事な決めごと（DB・ログインの方式・お金の取り方・持たない個人情報など）は ADR にする（G の手順）。ドックの「決めたことの記録」にリンクを書く。
9. `node <sw>/scripts/design-doc.mjs check <repo>` を通す。
10. 先頭の `status:` を「レビュー中」にする。「書く:」の注を全部消し、もう一度 check を通す。

### D. 確かめてもらう

11. ドックだけの PR を出す（コードは入れない）。呼び出し `template/docs/design-doc-workflow.yml` を同じ PR で `<repo>/.github/workflows/design-doc.yml` に写す（最初の1回だけ）。
12. CodeRabbit の指摘を読み、直すか、直さない理由を返事に書く（[common.md](common.md)「CodeRabbit のレビュー」）。
13. 下の「迷ったとき」で satou さんに聞くものがあれば、カードで1回だけ聞く。待つあいだは、おすすめの案で先に進めてよい（取り消せないこと・お金・外への送信だけは待つ）。
14. `status:` を「承認」にし、ADR は「採用」にする。CI が緑ならマージする。

### E. 作る

15. `status:` を「実装中」にする。
16. 小さな PR に分けて作る（1つの PR で1つの目標）。テストを先に書く（H の手順）。不具合の直しには、直す前は落ちるテストを付ける。
17. 作りがドックとちがってきたら、同じ PR でドックを直し、「変更の記録」に1行足す。決めごとを変えるなら、古い ADR は書き換えず、新しい ADR で置き換える（G の手順 30）。
18. AGENTS.md に、そのリポジトリの決まり（テストのコマンド・してはいけないこと）を足す。

### F. 出す・見直す

19. 公開したら `status:` を「完了」にし、`review_by:` に1年後の日付を入れる。
20. `review_by` を過ぎると check が知らせる。そのときは、当たったこと・外れたことを「変更の記録」に書き、次の見直す日を入れる。

### G. ADR（決めたことの記録）

ADR はデザインドックがあってもなくても書く。PR の Design doc が「ADR が要る変更」を見つけると、ADR を足すまで止める（下の「ADR が要る変更」の表）。

21. 書く前の確認（START）：決める人（satou さんか AI か。「迷ったとき」の表）・決める時（これより遅いと戻しにくくなる時）・案が2つ以上・決め手・ひな形 の5つがそろっているか見る。そろわなければ、先に調べるか試作する。
22. `node <sw>/scripts/design-doc.mjs adr <repo> "<題>" <英小文字-ハイフンの名前>` を実行する。`docs/decisions/NNNN-<名前>.md` ができ、一覧 `docs/decisions/README.md` も作り直される。
23. 前の書き方（front matter）を埋める：`reversibility`（戻しやすい／戻しにくい）・`confidence`（高／中／低）・`review_by`（戻しにくいものは半年後、ほかは1年後）・`enforced_by`（守らせるテスト・検査のファイル）。
24. `enforced_by` に書けるテストが無ければ、先にテストを書く（例：有料の部品を止める test/billing.test.js）。どうしても書けないときだけ「なし（理由）」。
25. 本文を埋める。要約は Y 文の1〜2文：「<状況>で、<困りごと>に対して、<選んだ案>を選び、<選ばなかった案>は選ばなかった。<よくなること>のためで、<悪くなること>は受け入れる。」
26. 検討した案は2つ以上、それぞれに「- よい点：」「- 悪い点：」。決め手は箇条書き。
27. 書き終えたら終わりの確認（ecADR）：うまくいく根拠（試した結果・数）・決め手・合意（satou さんに聞いたならそのカード）・書いた記録・守らせる検査と見直す日 の5つがあるか見る。
28. `status:` を「採用」にする（聞くものはカードの答えのあと）。`node <sw>/scripts/design-doc.mjs index <repo>` で一覧を作り直し、`check` を通す。
29. ADR はコードと同じ PR に入れてよい。ADR だけ先に出すのは、デザインドックがあるときと、戻しにくい決めごとのとき。
30. 採用した ADR の本文は書き換えない（PR の Design doc が止める）。変えてよいのは `status`・`superseded_by`・`review_by` と「見直しの記録」への追記だけ。誤字だけ直すときは PR にラベル「ADRの誤字直し」。
31. 決めごとを変えるときは新しい ADR を作る。新しい方に `supersedes: ADR-NNNN`、古い方に `status: 置き換え` と `superseded_by: ADR-<新しい番号>` を書く（両側がつながっていないと check が落とす）。
32. やめるだけ（代わりが無い）なら、古い方を `status: 廃止` にし、「見直しの記録」に理由を1行足す。 2026-12-09 より前の形（`reversibility` の行が無い）のまま採用した ADR は、check が新しい形を求めない（知らせに出るだけ）。そのまま置いておき、変えるときに新しい形の ADR で置き換える。
33. `review_by` を過ぎると check が知らせる（PR の Actions の知らせ。失敗にはしない）。そのときは今も正しいかを見て「見直しの記録」に1行足し、次の `review_by` を入れる。正しくなくなっていたら手順 31。
34. 既にあるリポジトリに入れるときは、今の大事な決めごと（AGENTS.md の太字の決まりなど）を ADR にさかのぼって書く。呼び出しは最初 `mode: warn`（知らせだけ）にし、ADR が3つ以上そろったら外す（既定の fail）。`mode: warn` は、呼び出しに既にある `with:` の中へ足す（`with:` を同じ階層に2つ書かない。GitHub はジョブを作らずに落とす。incidents/2026-12-14-duplicate-with-key.md）。

### H. テストから作る（TDD・BDD・DDD）

35. 用語：ドックの「用語」の表に、その仕事の言葉・意味・コードでの名前を書く。コード・画面・テストは同じ言葉を使う。言葉が文脈で変わる所（例 申請の「承認」と会社の「承認」）は「境界」に分けて書く。
36. 受け入れ条件：`### AC-<名前>-<番号>：<題>` の下に `- 前提` `- もし` `- ならば` を1行ずつ（動きで書く。画面の部品の名前は書かない）。
37. テストを先に：作る前に、受け入れ条件と思いつく場合を「テストの一覧」にする → 1つだけテストにする → 落ちるのを見る → 通す → 整える（通すのと整えるを同じ手でしない）→ 一覧が空になるまで繰り返す。テストの名前に AC の番号を入れる（例 `test("AC-KIGEN-1 在留期限の3か月前から知らせる", …)`）。
38. ドメインの層：決まり・計算（期限・料金・承認の順番など）は、外（fetch・DB・画面・env・localStorage）を使わない純粋なファイルに置き、`docs/design/quality.json` の `domain` に書く。外とのつなぎは別のファイル。
39. PR の Design doc が `scripts/dev-quality.mjs` で見る：コードを変えてテストを変えていない（本文の「テスト不要: <理由>」で通す）／「実装中」「完了」のドックの AC の番号がテストに無い／カバレッジが `coverage.lines` より低い／ドメインが外を使う／ドメインの export が用語表に無い（例外は `glossary_ignore`）。
40. 最初は知らせだけ（呼び出しの `quality_mode` は既定 warn）。慣れた検査から quality.json の `strict` に名前（test-change・ac-trace・coverage・domain・glossary）を足して止める形にする。全部そろったら `quality_mode: fail`。
41. 前のひな形（`template:` の行が無い）のドックは、用語・境界・受け入れ条件が無くても知らせだけ。次に直すときに3つの節を足し、`template: 2` にする。

`quality.json` の例：`{"domain":["public/rules.js"],"coverage":{"lines":90,"branches":80,"include":["public/rules.js"]},"strict":["domain"]}`。間違えると実害が大きい計算（料金・期限）は、そのリポジトリの ADR でミューテーションテスト・性質のテストを足してよい（sandbox の ADR-0011 が実例。決めた理由は ADR-0004）。

### I. ほかの手法の選び方（2026-12-11・ADR-0005）

| 手法 | 今 | 決め | 出典 |
| --- | --- | --- | --- |
| TDD・BDD・DDD | H で入れた | 採用済み | ADR-0004 |
| 性質テスト（fast-check 型） | ゲーム全部・yosoku の LMSR | 採用済み。値段・期限の計算に広げるときは各 repo の ADR | [fast-check](https://fast-check.dev/) |
| 入力ぶつけ・権限の表・日付・一生の通し・組み合わせ | 有料6サービスに入った | 採用済み（coedo-kit ADR-0016） | ISTQB・NIST ペアワイズ |
| ADR・デザインドック | 入った | 採用済み | MADR 4.0 |
| トランクベース（小さな PR・毎日 main） | PR 小さく・自動マージ | 採用済み。長く開いた PR は dora-keys のリードタイムで見える | [DORA](https://dora.dev/capabilities/trunk-based-development/) |
| DORA の指標 | 無かった | **入れた**：`node scripts/dora-keys.mjs`（PR から：マージ数・リードタイム・直しの割合。2026-12-15 から Deploy の実行から：本番に出した回数・失敗の割合・復旧時間） | [DORA](https://dora.dev/guides/dora-metrics-four-keys/) |
| ミューテーションテスト | ゲームで週1・手で | 次に：料金・期限・LMSR の計算だけ、差分にかける（別の ADR。Stryker は依存が増える） | [Google の論文](https://research.google/pubs/state-of-mutation-testing-at-google/) |
| 契約テスト | coedo-kit の写しのずれは drift-check | 次に：kit ↔ 各サービス、Stripe・メールの通信の代役が本物と合うかを週1で | [Fowler](https://martinfowler.com/bliki/ContractTest.html) |
| 型検査（JSDoc＋tsc --checkJs） | 無し | 次に：ドメインの層だけ。tsc が依存になるので ADR | [TypeScript](https://www.typescriptlang.org/docs/handbook/type-checking-javascript-files.html) |
| 静的解析（ESLint・CodeQL・Semgrep） | ゲームは ESLint 警告 | 次に：サービスにも ESLint。CodeQL は非公開 repo が有料なので見送り | — |
| セキュリティの基準（OWASP ASVS） | 権限の表・入力ぶつけ | 次に：ASVS の項目を権限の表に対応づける | [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) |
| SLO・エラーの予算 | 無料枠の見張りだけ | 見送り：利用者が少ない間は負荷でなく無料枠の見張りで足りる | — |
| フィーチャーフラグ | 無し | 見送り：有料の受付は閉じたままで、小さな PR で足りる | — |

「次に」は、2026-12-11 satou さんの許可で、毎日の改善（service-improve「開発手法を1つずつ入れる」）で1つずつ ADR を付けて進める。依存・費用が増えるもの、AGENTS.md の「外の部品は入れていない」に触れるものは satou さんに聞く。DORA の指標は1つのアプリを時間で追うもので、チームどうしの比べには使わない。

### J. 有名な OSS のやり方との比べ（2026-12-11・satou さん「OSS が参考になる」）

| OSS | やっていること | 今 | 決め |
| --- | --- | --- | --- |
| SQLite | 報告された不具合ごとに新しい試験を足す。メモリ不足・I/O エラー・電源断を わざと起こす試験。コードに assert を大量に置く。リリース前に約200項目の手作業の表 | 不具合は直す前に落ちる試験を付ける決まりあり。外の失敗を起こす試験は部分的。assert は無い | 次に：①外の失敗（Stripe・メール・D1 のエラー・遅延）をわざと起こす試験を各サービスに（依存なし）②公開前チェックの表を runbook に（依存なし）。ADR を1つずつ |
| Node.js | 直すときは「直す前に落ち、直して通る」試験が必須。CI 緑が必須。不安定な試験は Issue にして追う。文書・試験だけの変更と回帰の直しは早道（fast-track） | 同じ決まり。不安定は ci-failure-sweep が Issue 化。自動マージ | 採用済み。2人承認・48時間待ちは1人運営に合わず見送り |
| Rust・React の RFC | 大きな変更は文書（RFC）を PR で出し、最後の意見募集期間（Rust 10日・React 3日）のあと決める。承認は「方針に合意」であって実装の約束ではない。小さな変更・見た目だけは RFC 不要 | デザインドック・ADR と同じ形。「ADR不要: 理由」で小さな変更を通す | 採用済み。意見募集期間は、カードで聞く大きな決めごとに「返事が無ければ推奨案で進める」で代える |
| Kubernetes の KEP | 提案を文書にし、alpha → beta → GA と段階を踏み、上がる条件と試験計画を先に書く。提案の検索・形の検査を自動に | ドックの状態（下書き→完了）・ADR の index・形の検査が同じ | 次に：有料サービスの公開前に「上がる条件」（試験・監視・戻し方）を ドックに書く欄を足す（受付開始の年始まえ） |
| OpenSSF Best Practices（多くの OSS が取るバッジ） | 試験の実行方法を書く・新機能に試験を足す方針・脆弱性の報告窓口・14日以内の返事・静的解析を出荷前に | 試験・方針・/security.html・Scorecard は有る。静的解析はゲームの ESLint 警告のみ | 次に：サービスに ESLint（上の表）。報告への返事の期限は security.html に1行 |

見送り：コードの所有者（CODEOWNERS）・メンテナー会議・長期サポート版（LTS）。1人運営で意味が無い。
出典：[SQLite「How SQLite Is Tested」](https://sqlite.org/testing.html)・[Node.js collaborator guide](https://github.com/nodejs/node/blob/main/doc/contributing/collaborator-guide.md)・[Rust RFCs](https://github.com/rust-lang/rfcs/blob/master/README.md)・[React RFCs](https://github.com/reactjs/rfcs/blob/main/README.md)・[Kubernetes KEP](https://github.com/kubernetes/enhancements/blob/master/keps/README.md)・[OpenSSF Best Practices](https://www.bestpractices.dev/en/criteria/0)

### K. リファクタリングを常に回す・DDD を段階で入れる（2026-12-15・ADR-0007）

道具は `scripts/refactor-scan.mjs`（依存なし。複雑さ・関数の長さ・入れ子・同じ6行の重なり・カバレッジから「整える点数」を出す）。ふるまいを変えない整えだけをする（Fowler）。

42. 測る：`node <sw>/scripts/refactor-scan.mjs <repo> --lcov coverage/lcov.info`（lcov は `node --test --experimental-test-coverage --test-reporter=lcov --test-reporter-destination=coverage/lcov.info` で作れる。無くても動く）。点数の高い順に並ぶ。
43. 初めて入れるとき：`--write-baseline` で `docs/refactor-baseline.json` を作る（今の点数が基準）。以後 `--check` が、基準より悪くなったファイルで止まる（ラチェット）。基準は良くなったときだけ `--write-baseline` で書き直す（悪化では書き直せない）。**push の前に手元で `bash ../shared-workflows/scripts/quality-local.sh` を回す**（CI の Design doc の check と同じ検査。`npm test` には入っていないので、忘れると push のあとに赤になる。2026-12-22）。PR では Design doc の `dev-quality` の `refactor` が同じ基準を見る（基準が無いリポジトリは何もしない。quality.json の `strict` に `refactor` を足すと止まる）。目安は `docs/design/quality.json` の `refactor`（`max_complexity` 10・`max_fn_lines` 60・`max_depth` 4・`dup_window` 6・`include`）で変える。
44. 整える（毎日の改善で1つ）：先頭のファイルの、いちばん複雑な関数を1つ選ぶ。カバレッジが低ければ、先に今のふるまいを固める試験を足す（直さずに通る試験）。そのあと、関数の抽出・名前を直す・早期 return・重なりをまとめる、のどれか1種類だけを小さな歩幅で行い、そのたびに試験を緑にする。試験は書き換えない・弱めない（落ちたら整えを戻す）。
45. 出す：1 PR に1つの整え。機能の変更を混ぜない。題は `[整える] <何を>`、本文に点数の前後（`--check` の出力）を書く。
46. 直せない大きさなら、整える案を `docs/roadmap.md` に1行足して次の回に回す（同じファイルを2回続けて断念したら ADR で「このままにする」と決めてよい）。

**DDD を段階で入れる**（一度に大改造をしない。1サービス・1段階・1 PR）。

| 段階 | 中身 | 確かめるもの |
| --- | --- | --- |
| ① 用語集 | ドックの用語表に、画面・コード・テストで使う仕事の言葉を揃える | ドックの「用語」・dev-quality glossary |
| ② 境界 | 言葉の意味が変わる所でコンテキストを分け、つなぎ方（どちらが合わせるか）を書く | ドックの「境界」 |
| ③ ドメイン層 | 決まり・計算を外を使わないファイルに置く | quality.json の `domain`・dev-quality domain（strict） |
| ④ 置き場所 | ドメインを `src/domain/<コンテキスト>/` にまとめ、つなぎ（DB・fetch・画面）は `src/` の別の所に | ディレクトリ・domain の import 検査 |
| ⑤ 不変条件 | 金額・期限・状態の遷移など「あってはならない状態」をドメインの関数で拒み、性質テストで守る | 性質テスト（fast-check 型）・AC |

**クリーンアーキテクチャの層**（ADR-0009）。DDD の④「置き場所」では、次の4層に分ける。依存は内側へだけ（内側が外側の名前を知らない）。

| 層（内側→外側） | 置くもの | `pure`（外の道具を使わない） |
| --- | --- | --- |
| domain | 決まり・計算・不変条件（期限・料金・権限・状態の遷移） | はい |
| usecase | 1つの使い道（申し込む・更新する・承認する）。外の道具は引数の口（port）で受ける | はい |
| adapter | D1・Stripe・メール・時計の実装（口に合わせる） | いいえ |
| framework | worker.js（入口・ルーティング）・画面の .js | いいえ |

`docs/design/quality.json` の `layers` に内側から外側の順で書く（例 `[{"name":"domain","paths":["src/domain/**"],"pure":true},{"name":"usecase","paths":["src/usecase/**"],"pure":true},{"name":"adapter","paths":["src/adapters/**"]},{"name":"framework","paths":["src/worker.js","public/**/*.js"]}]`）。`dev-quality` の `layers` が、内側→外側の import と、pure の層の外の道具を見る。層に入れていないファイルは見ないので、切り出したものから足す。切り出しは1サービス・1段階・1 PR、新しい決まりは domain に落ちる試験から（L）。共通の部品（`CoedoUI.makeApi` など）へ移すときは、読む道だけでなく**書く道（POST・PUT・PATCH）を1つ、画面から通して**確かめる（body の渡し方が逆で二重 JSON になり 400 になった。incidents/2026-12-15-api-body-double-json.md）。外側の物（cleanText・summarizeAll など）を使う usecase は、import せず引数 `deps` で受ける（usecase は adapter を import できない）。

進み具合（毎日の改善の回で、その日のサービスの行を確かめて直す。分からない所は「未確認」）：

| サービス | 段階 | 状態 |
| --- | --- | --- |
| zairyu-kigen | ③まで（dev-quality の domain・ac-trace が strict） | 2026-12-09 から |
| roumu-gimu-pack | ①②③（ドックは ひな形3・AC-ROUMU・glossary／ac-trace strict）＋ usecase 層の1本目（`src/usecase/steps-view.js`） | 2026-12-15（#73・#75） |
| skill-saiyo・yosoku-game | ①②③（ドックは ひな形3・AC 付き・glossary／ac-trace strict）。usecase 層は空 | 2026-12-15 |
| teigaku-hyoka | ①②（ドックは ひな形3・AC-HYOKA）・③は csv.js だけ（点の計算などは worker.js にあり）。usecase 層は空 | 2026-12-15（#57・#58） |
| teigaku-flow | ③まで（ドメイン層あり・layers 検査あり）。usecase 層は空 | 2026-12-15 |
| 各サービス共通 | quality.json に layers と refactor、docs/refactor-baseline.json（点数のラチェット） | 2026-12-15 |
| coedo-kit | ① 未確認 | 共通の計算（料金・暗号・日付）を境界として分ける案を、各サービスの後に |

出典：[Fowler「Opportunistic Refactoring」](https://martinfowler.com/bliki/OpportunisticRefactoring.html)・[Fowler「BoundedContext」](https://martinfowler.com/bliki/BoundedContext.html)・[Fowler「Ubiquitous Language」](https://martinfowler.com/bliki/UbiquitousLanguage.html)・[McCabe 1976](https://ieeexplore.ieee.org/document/1702388)・[DORA「Code maintainability」](https://dora.dev/capabilities/code-maintainability/)

### L. 落ちる試験から（赤→緑）・アジャイルの手法（2026-12-15・ADR-0007・ADR-0008）

47. 直しの PR は、直す前に落ちる試験を先に足す。出す前に `node <sw>/scripts/red-first.mjs <repo> --base origin/main --title "<PR の題>"` を回し、「直す前のコードで落ちた」と出ることを確かめて、PR 本文に1行書く。直す前から通る試験は、その直しを守っていない（問題として知らせる。`--mode fail` で止まる）。表示の文言だけなど落ちる試験が作れないときは、本文に「落ちる試験不要: <理由>」。
48. 受け入れ条件（AC）は Given/When/Then で書き、1つの AC に1つ以上のテスト（名前に AC の番号）。BDD ツール（Cucumber）は入れず、AC の番号で結ぶ（ADR-0004）。

アジャイルの手法の表（AI だけで回す運用に効くものを採る。ADR-0008）：

| 手法 | 出どころ | 決め |
| --- | --- | --- |
| 継続的インテグレーション・小さなリリース・トランクベース | XP・DORA | 採用済み（PR を小さく・CI 緑で自動マージ・毎日の改善） |
| TDD・シンプルな設計・リファクタリング | XP | 採用済み（H・K）。毎日の改善に「整える」を1つ |
| 完了の定義（Definition of Done） | Scrum | **採用**：service-improve の完了条件の表 |
| ふりかえり（レトロスペクティブ） | Scrum | **採用**：月1（15〜21日の回）。dora-keys・refactor-scan の合計・incidents を見て「続ける・やめる・試す」を1つずつ roadmap へ |
| WIP 制限 | Kanban | **採用**：1サービスで開いた `[育てる]` `[整える]` PR は合わせて1つ（開いていれば新しく作らず、先に進める） |
| ユーザーストーリー地図 | Patton | **採用**：roadmap の「次にやる」を、使う人の流れ（探す・申し込む・使う・更新する）の列ごとに並べる。大きな機能のドックは「使う人と場面」から地図にする |
| 継続的デリバリー | DORA・Humble/Farley | 採用済み（マージ＝本番と検証サイトに出る）。止める条件は「コードの失敗で赤」 |
| スパイク（時間を決めた試作） | XP | 採用済み：「迷ったとき」の「先に小さく試作」 |
| ペアプログラミング | XP | 代わりに AI の自己レビュー＋CodeRabbit（採用済み） |
| スプリント・計画ゲーム・ポイント見積もり・ベロシティ | Scrum・XP | 見送り：毎日出す運用では区切りが要らず、見積もりは DORA のリードタイムで足りる |
| 朝会（デイリースクラム） | Scrum | 見送り：人どうしの調整のための場で、satou さん1人＋AI には無い。進みはカード・PR で見える |
| フィーチャーフラグ | CD | 見送り（ADR-0005） |

出典：[Extreme Programming Rules](http://www.extremeprogramming.org/rules.html)・[Scrum Guide 2020](https://scrumguides.org/scrum-guide.html)・[Kanban Guide](https://kanbanguides.org/)・[Patton「User Story Mapping」](https://www.jpattonassociates.com/user-story-mapping/)・[DORA「Continuous delivery」](https://dora.dev/capabilities/continuous-delivery/)・[トランクベース開発](https://trunkbaseddevelopment.com/)・[Cucumber「BDD」](https://cucumber.io/docs/bdd/)

### M. 道具・仕組みの調べ（2026-12-26・satou さん「もっと良いツールや仕組みを調べて導入」）

無料で取り消せるものだけ入れた。有料・新しいアカウント・コードを外へ送るものは入れていない。

| 分野 | 今 | 候補 | 決め | 出典 |
| --- | --- | --- | --- | --- |
| コードの静的検査 | actionlint・zizmor・ゲームの ESLint 警告 | Semgrep OSS（自前の規則・外へ送らない） | **入れた**：ひな形に（#1033）。有料サービスへは各 repo の PR が落ち着いてから1本ずつ時間差で | [Semgrep](https://semgrep.dev/docs/) |
| ESLint をサービスに | 無し | 未使用の変数・未定義・到達しない行など、Semgrep の危ない書き方の規則と重ならない物 | **1本で試して入れた**（roumu-gimu-pack #136）：書き間違い36件のうち、外の名前・意図した正規表現は設定で除き、死んだコード2件を直した（本物の不具合は0）。約2秒・依存は package.json に足さず `npx eslint@10.17.0` で固定（ADR不要）。ほかの5本へは1本ずつ時間差で。設定は coedo-kit の共通部品にするのがおすすめ | [Semgrep の比較](https://semgrep.dev/blog/2021/javascript-static-analysis-comparison-eslint-semgrep/) |
| Workers 向け Semgrep 規則 | 無し | SQL の文字列連結・秘密のログ・絞り込みなしの問い合わせ | **見送り**：roumu-gimu-pack の src で17件当たり、本物は0件（連結は表名の許可リストか定数、絞り込みなしは全体の掃除・全体上限で意図した物）。誤検知が本物より多い。代わりに既存の権限の表・分離の試験（isolation）が見る | 同上 |
| 本番の戻し方 | どの手順書にも無かった | revert の PR・Workers のロールバック | **入れた**：[rollback.md](rollback.md) | [Cloudflare Rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks) |
| 依存の更新 | Dependabot 月1・同時2本・自動マージ | cooldown（新しい版を数日待つ）・Renovate | 見送り：2026-07-14 から Dependabot は既定で3日待つ（セキュリティ更新は待たない）うえ、月1なので足さない。Renovate は新しいアプリの登録が要る | [GitHub changelog](https://github.blog/changelog/2026-07-14-dependabot-version-updates-introduce-default-package-cooldown/) |
| CI の速さ・待ち | PR ごとの取り消し・同じ tree の飛ばし・ジョブ数の削減・毎週の集計（[ci-speedup.md](ci-speedup.md)） | キャッシュ・paths で飛ばす・大きい実行機 | 見送り：待ちの主因は同時20枠で、キャッシュでは減らない。paths の丸ごと飛ばしは必須チェックが詰まる。大きい実行機は有料 | [GitHub Docs](https://docs.github.com/en/actions/using-jobs/using-concurrency) |
| 止まった・壊れたに気づく | health-watch・ci-failure-issue・watch-failures・health-ping | 外の監視サービス | 見送り：今ので足り、外の登録・有料になる | [health-watch.md](health-watch.md) |
| 画面の見た目の差分 | ui-check（ずれ・重なり）・写真差分 | Playwright の `toHaveScreenshot` | 見送り：自前の検査が同じ働き。環境ごとの描画差で赤が増える | [Playwright](https://playwright.dev/docs/test-snapshots) |
| Claude Code の新機能 | 週次の一覧 Issue（claude-news.yml）・SessionStart と Stop のフック | 新しい機能を読み、合う物を足す | 続ける：週次の見直し（[routine-review.md](routine-review.md)）が見る | [Claude Code hooks](https://code.claude.com/docs/en/hooks) |

### ADR が要る変更（PR の Design doc が見つけるもの）

| 変更 | 見分け方 |
| --- | --- |
| 依存（ライブラリ）を足した | package.json の dependencies などに新しい名前（版を上げるだけは対象外）。requirements*.txt・pyproject.toml の変更 |
| Cloudflare の設定を変えた | wrangler.jsonc・wrangler.json・wrangler.toml の変更（compatibility_date とコメントだけの変更は対象外） |
| DB の形を変えた | migrations/ に .sql を足した |
| 読み込んでよい外の場所を変えた | _headers の Content-Security-Policy の行の変更 |
| リポジトリが決めたもの | docs/decisions/triggers.json の `paths`（例 `src/billing/**`）。外すものは `ignore` |

要らないときは、PR の本文に「ADR不要: <理由>」の1行を書く（理由は4文字以上。Actions の知らせに残る）。

## 法令を優先する（2026-12-15 satou さん「すべてにおいて法律を優先する。再発防止を」）

決めごと・設計・料金・保存期間・削除・表示・契約が法令とぶつかるときは、法令に合わせて決めごとの方を直す。ぶつかりは書いて見つける。

1. デザインドック（ひな形の版3）と ADR（2026-12-16 以後）には「## 関係する法令」の表が要る。法令名と法令ID・条文と要点・決めごととのぶつかり（「なし」か「あり→誰の義務か・どう直したか」）・出典（e-Gov の URL と確認した日）を1行ずつ。本当に無いときだけ「なし（理由8字以上）」。空・出典なし・ぶつかりの対応が薄いと `design-doc.mjs` が落とす。
2. 条文を読み、義務を負うのが誰かを確かめる（例：取適法の2年保存は発注した会社の義務で、受け取る側のサービスの「解約後90日で消す」とはぶつからない。2026-12-15）。読み違えやすいので、一次資料（e-Gov）の条文を引用して書く。
3. 書いた法令は `freshness.md` にもサービスの行として入れる（法令の列に法令ID）。改正は毎週の Freshness が見て、Issue「古くなる情報の見直し」に出る（[freshness.md](freshness.md)）。
4. ぶつかりが「あり」で、法令に合わせると料金・機能が大きく変わるときは、satou さんにカードで知らせる（法令に合わせた案を先に作り、おすすめとして出す）。
5. 条文の読み方が割れる・専門家の判断が要るときは、止めて satou さんにカードで聞く（弁護士・労働局などへの確認の案内を添える）。

## 迷ったとき

| もし | すること |
| --- | --- |
| 新しいリポジトリ・新しいシステム（ゲーム以外） | デザインドックを書く（C から） |
| 既にあるシステムに、画面・API・DB の形が2つ以上変わる機能を足す | デザインドックを書く（1〜3ページでよい） |
| 部品・方式を1つ選ぶだけ（DB・ライブラリ・ログインの方式など） | ADR だけ書く（G の手順） |
| PR の Design doc が「ADR が要る変更」と言った | ADR を足す。決めごとでない（試しの依存・決めごとの範囲の中の変更）なら PR の本文に「ADR不要: <理由>」 |
| 戻しにくい（データの形・外に出した約束・お金）か迷う | 戻しにくいとして扱い、ADR を先に出す |
| 文言・見た目・設定だけでテストが無理な変更 | PR の本文に「テスト不要: <理由>」 |
| 答えが1つしかない直し・言い回し・小さな画面の直し | どちらも書かない（PR の説明で足りる） |
| 試してみないと分からない | 先に小さく試作し、結果を「検討したほかの案」に書いてからドックを進める |
| 目標そのものが変わる・お金がかかる・法令の読み方が割れる・個人情報を新しく持つ | satou さんにカードで聞く（おすすめと理由を添える）。法令と決めごとがぶつかるだけなら法令に合わせて直す（「法令を優先する」） |
| それ以外の設計の選択 | AI がおすすめの案で決め、ADR に残す（聞かない） |
| どれにも当たらない | 止めて、Issue（ラベル needs-decision）に状況を書く |

## 完了条件

- `<repo>/docs/design/` に、状態が「完了」のデザインドックがある（取りやめたなら「取り下げ」）。
- 大事な決めごとが `<repo>/docs/decisions/` に ADR としてあり、ドックからリンクされている。
- `node <sw>/scripts/design-doc.mjs check <repo>` が通り、PR の Design doc が緑。
- ドックと作りが合っている（ちがう所は「変更の記録」に書いてある）。

## やってはいけないこと

- コードを先に書いて、あとからドックを作る（考えをそろえる意味がなくなる）。
- テストを通すために、確かめ（assert）を消す・弱める・テストを飛ばす。
- 「検討したほかの案」を1つで済ませる。
- 採用した ADR を書き換える・消す（新しい ADR で置き換えるか、廃止にする）。
- 「ADR不要」を、決めごとを変える PR に書いて検査を通す。
- 一覧 docs/decisions/README.md を手で直す（`index` で作り直す）。
- ドックに鍵・パスワード・個人情報を書く。
- 申請書・届出書の代わりを作る設計にする（行政書士法・社労士法。各リポジトリの AGENTS.md）。
- 有料の部品をドックの中だけで決める（satou さんにカードで金額を聞く）。

## 調べた要点と出典

- デザインドックは「背景と範囲・目標と目標にしないこと・設計・検討したほかの案・横断の心配ごと（セキュリティ・個人情報・監視）」が骨組み。ほかの案が一番大事な節の1つ。答えが1つしかないときは書かない。書く→レビュー→作りながら直す→1〜2年後に見直す、の一生がある。[Malte Ubl「Design Docs at Google」](https://www.industrialempathy.com/posts/design-docs-at-google/)
- 多くの会社のひな形は、上に「危ないこと・未決のこと・テストと公開・監視」と、状態・決める人・見直す日を足している。小さな決めごとは軽い ADR に。[Gergely Orosz「Companies Using RFCs or Design Docs」](https://blog.pragmaticengineer.com/rfcs-and-design-docs/)
- ADR は MADR 4.0（2024-09）の形：背景と問題・決め手・検討した案・決めたこと（結果・確かめ方）。`docs/decisions/NNNN-title.md`、状態は proposed / accepted / rejected / deprecated / superseded。[MADR](https://adr.github.io/madr/)・[adr/madr（GitHub）](https://github.com/adr/madr)
- ADR は大事な（構造・品質・戻しにくさに効く）決めごとだけを、足すだけの記録として残す。採用したものは書き換えず、新しい ADR で置き換えて両方をつなぐ。確信の度合いと、隠さない悪い結果も書く。[Microsoft Azure Well-Architected「Architecture decision record」](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record)
- 対象は構造・品質・依存・つなぎ口（API）・作り方（ライブラリ・道具）。採用・却下したら書き換えず、変えるときは新しい ADR。コードのレビューで ADR に反する変更を止める。[AWS Prescriptive Guidance「ADR process」](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html)
- 決める前の確認 START（決める人・時・案・決め手・ひな形）と、決めた後の確認 ecADR（根拠・決め手・合意・記録・実現と見直し）。要約は Y 文。[Olaf Zimmermann「A Definition of Ready for Architectural Decisions」](https://ozimmer.ch/practices/2023/12/01/ADDefinitionOfReady.html)・[Y-Statements](https://medium.com/olzzio/y-statements-10eb07b5a177)
- AI と作るときは、仕様 → 計画 → 作業の順に文書を先に固め、AI がそれを読んで作る（仕様駆動の開発）。[GitHub Blog「Spec-driven development with AI」](https://github.blog/ai-ml/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit/)
- TDD は「テストの一覧 → 1つテストにする → 通す → 整える → 繰り返す」。よくある誤りは、確かめを消して通す・通しながら整える・一覧を作らない。[Kent Beck「Canon TDD」](https://tidyfirst.substack.com/p/canon-tdd)・[和田卓人「TDD の精神」](https://www.slideshare.net/t_wada/osh2014-sprit-of-tdd)
- 受け入れ条件は Given / When / Then（前提・もし・ならば）。画面の操作でなく、ふるまいで書く。[Dan North「What's in a Story?」](https://dannorth.net/whats-in-a-story/)・[Martin Fowler「GivenWhenThen」](https://martinfowler.com/bliki/GivenWhenThen.html)
- DDD は、仕事の言葉（ユビキタス言語）をコードと会話でそろえ、言葉の意味が変わる所で境界（Bounded Context）を分ける。決まりは外の仕組みから離して置く。[Martin Fowler「BoundedContext」](https://martinfowler.com/bliki/BoundedContext.html)・[Martin Fowler「UbiquitousLanguage」](https://martinfowler.com/bliki/UbiquitousLanguage.html)
- Node のテストは `--experimental-test-coverage` と `--test-coverage-lines` で下限を決められる（Node 22〜）。[Node.js「Collecting code coverage」](https://nodejs.org/en/learn/test-runner/collecting-code-coverage)
