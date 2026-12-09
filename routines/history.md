# 決まりの経緯（いつ・なぜ決めたか）

`common.md` と `autonomy.md` の決まりが、いつ・誰の言葉で・何を根拠に決まったかの控え。エージェントが毎回読む必要は無い（決まりの中身は common.md が正）。
決まりを変える・削るときに、元の理由を確かめるために読む。

| 決まり | 決めた日・satou さんの言葉 | 理由・出典 |
| --- | --- | --- |
| お金はこれ以上かけない・節約モード | 2026-10-14「お金は、これ以上かからないようにしてください」 | 10/12〜14 に利用上限で7本が失敗し、朝のタスク整理まで止まった |
| 読み方（トークン節約） | 2026-10-14 | 一覧や履歴の読みすぎで利用枠を使っていた |
| 先にベストプラクティスと専門家の意見を調べる | 2026-10-16「何かを行うときは、そのベストプラクティスの調査や、専門家の意見を調査することを必須にしたい」 | プロジェクト指示にも同じ文 |
| Claude が要らない作業は CI へ | 2026-10-14「CI等、claudeを利用しなくてもできるものはそちらで対応するようにしたいです」 | 利用枠の節約 |
| 確認はカードで | 2026-10-15 承認、2026-10-16「確認はカードで」 | タップだけで答えられるように |
| PR のマージは担当に任せる | 2026-10-10「マージも勝手に行って問題ない」、`.github/` は 2026-10-16 | — |
| 改善案は聞かずに入れる | 2026-10-16「改善提案があれば、それをどんどん導入して、改善し続けたい」 | — |
| 守りの設定を揃えるのは確認なし | 2026-10-15「権限はすべてあげる」、2026-10-16 承認 | — |
| 権限の表を変えるときは satou さんの「はい」とラベル「satou承認」 | 2026-10-18 カード「全部進める」（開発フローの問題点 4） | エージェントが自分に任せる範囲を自分で広げられた。自律の度合いを上げる判断は人が持つ（Feng ほか 2025, https://arxiv.org/abs/2506.12469 ）、OWASP Top 10 for Agentic Applications の ASI03（https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/ ） |
| 対応漏れを防ぐ | 2026-10-16「対応漏れが起こらないようにしたい」、カード「全部反映」 | 10/15〜16 に7件の漏れ。調査は共有フォルダ notes/omission-prevention-2026-10-16.md |
| CI が赤のとき | 2026-10-18 エージェントの性能向上 | last-tell の同じ WebKit の検査が別々の PR 6本で落ちた |
| エージェントの使い方 | 2026-10-18「エージェントを利用するベストプラクティスを調べ、導入する」 | 出典は agent-practices.md |
| 2人目のレビュー（Gemini → CodeRabbit） | 2026-10-18 承認（カード「5つ全部」）。Gemini Code Assist の個人向けが終わったので CodeRabbit に替えた（#17） | 作る役と確かめる役を分ける |
| 知らない人からの変更を入れない | 2026-10-15「知らない人に変更されたらまずい」 | — |
| 他の人のリポジトリは何もしない | 2026-10-16 | kotlin-csv はフォーク |
| common.md を短くし、経緯をこのファイルへ | 2026-10-18 カード「全部進める」（開発フローの問題点 6） | 渡す文脈は意味の濃いものをできるだけ少なく（Anthropic「Effective context engineering for AI agents」 https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents ） |
| まず守ること・テストと検査を守る・流し直しの記録・確かめ役は目的を見る・共有メモリに書くもの・CodeQL | 2026-10-18 カード「全部入れる」（開発フローの問題点 8〜17） | テストを通った修正の約11%が誤り（Wang ほか ICSE 2026 https://arxiv.org/abs/2503.15223 ）、エージェントはテストに合わせてごまかす（ImpossibleBench ICLR 2026 https://arxiv.org/abs/2510.20270 ）、流し直しは応急処置（Luo ほか FSE 2014）、長い指示は真ん中が読まれない（Liu ほか TACL 2024 https://aclanthology.org/2024.tacl-1.9/ ）、確かめ役が浅い（Cemri ほか NeurIPS 2025 https://arxiv.org/abs/2503.13657 ）、記憶の汚染（AgentPoison NeurIPS 2024 https://arxiv.org/abs/2407.12784 ）、AI のコードの約4割に脆弱性（Pearce ほか 2022 https://arxiv.org/abs/2108.09293 ） |
| ほかのやり方も同時に調べて比べる（まず守ること 8） | 2026-10-21「2,3について、定期的に巡回するのではなく、イベントを受信する形もありませんか？」「↑のように、他のパターンが考えられる場合、調査と提案も同時に行うようにしてください」 | 設計文書に「検討したほかの案」と、選ばなかった理由を書く（Malte Ubl「Design Docs at Google」 https://www.industrialempathy.com/posts/design-docs-at-google/ 、MADR の Considered Options https://adr.github.io/madr/ ）。カンバンのアプリ版の同期を定期の巡回だけで考えていた |
| 問題が起きたら（再発防止）・incidents/ の記録・週次の繰り返しの点検・監督の 9:41 の全件確認 | 2026-10-19「一度何らかの問題が発生した時、仕組みを改善することによって、同様の問題が二度と起こらないようにしてください」「管理しているプロジェクトでも、同様にしてほしいです」 | 責めない振り返りと、種類・担当・期限つきの対策の追跡、傾向の定期点検（Google SRE Book「Postmortem Culture」 https://sre.google/sre-book/postmortem-culture/ 、SRE Workbook https://sre.google/workbook/postmortem-culture/ 、Lueder「Postmortem Action Items: Plan the Work and Work the Plan」SREcon17 https://www.usenix.org/conference/srecon17americas/program/presentation/lueder ）。同じ日に見回りの見落とし・ボタンの反応の漏れなど4件 |
| tenbin の判例の確認で書き手の文章でなく一次資料を見る | 同上 | LLM は自分の出力をひいきする（Panickssery ほか NeurIPS 2024）、判例の作り話（Dahl ほか 2024 https://arxiv.org/abs/2401.01301 ） |
| 作業は AI がする（satou さんに残すものは少なく） | 2026-10-20「AI に権限をあげるので、基本的にAIが作業をする形にしてください」、同日カード「AI に渡す権限を選ぶ」に「すべて大丈夫です」 | 最小権限で渡し、取り返しのつかない操作は人が承認する（Okta, https://www.okta.com/identity-101/how-to-implement-least-privilege-for-ai-agents/ ） |
| 定型作業は原則スクリプト（お金と利用枠） | 2026-12-07「繰り返し行うような作業は基本的には原則としてスクリプトを使う」「初回はAIのトークンを使ってみたいな感じでいい」 | 決まった処理は GitHub Actions の schedule で回せる（遅れ・落ちることがあるので控えの時刻を置く。公開リポジトリは60日動きが無いと止まる。GitHub Docs「Events that trigger workflows」 https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule ）。AI の利用は要る所だけにし、前処理はスクリプトで（Claude Code Docs「Manage costs effectively」 https://code.claude.com/docs/en/costs ）。定期実行は GitHub のイベントや API でも起こせる（https://code.claude.com/docs/en/routines ） |
| 新しいシステムはデザインドックから（dev-flow.md） | 2026-12-08「実際にソフトウェア開発をするって時のフローを、整理してほしい」「新しく、なんかシステム作るとき、とりあえずデザインドック作ってみましょうか」「デザインドックの仕組み自体を自動化」 | Malte Ubl「Design Docs at Google」 https://www.industrialempathy.com/posts/design-docs-at-google/ 、MADR 4.0 https://adr.github.io/madr/ 、Pragmatic Engineer https://blog.pragmaticengineer.com/rfcs-and-design-docs/ 。商用の3サービスは research.md・infra.md はあったが、ほかの案と決めた理由がまとまっていなかった |
| ADR を事前のチェックとして作り込む（dev-flow.md の G・Design doc の pr） | 2026-12-09「ADR を作るっていう…事前のチェックの仕組みとしてはかなりいいと思うので、この ADR を作り込むってことをちょっとやってみてほしい」 | Microsoft・AWS の ADR の手引き（足すだけ・置き換え・コードのレビューで反する変更を止める）、Olaf Zimmermann の START／ecADR と Y 文。ADR-0002 |
| テストから作る（TDD・BDD・DDD。dev-flow.md の H・dev-quality.mjs） | 2026-12-09「基本的にテストコードを作るようにしてほしくって、テスト駆動開発とか、振る舞い駆動開発とか、あとドメイン駆動設計のエッセンスも取り入れて」「機械的にできる部分は…CI に載せちゃったり」「サンドボックス…テストとかもいくつか追加しているので、そっちのやり方とかも参考に」 | Kent Beck「Canon TDD」・Dan North・Fowler（GivenWhenThen・BoundedContext）・Node のカバレッジ。sandbox の ADR-0011・0016。ADR-0004 |
