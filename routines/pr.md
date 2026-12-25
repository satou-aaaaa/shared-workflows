# PR の手順（全リポジトリ共通）

satou-aaaaa の各リポジトリで、PR を作る・CI を通す・コンフリクトを直す・マージする・公開を確かめるときの共通の手順。
ルーティンからでも、ふつうのスレッドからでも同じものを使う。全体のきまり（お金・連絡・聞くかどうか）は [common.md](common.md) と [autonomy.md](autonomy.md)。

**リポジトリだけの決まりは、そのリポジトリに置く**: 確認コマンドは各リポジトリの `CLAUDE.md`（「push する前の確認」）、
それより詳しいものはリポジトリの `.claude/skills/steward/SKILL.md` か `docs/`。食い違ったらリポジトリ側が優先。
ここに同じことを書き写さない（直すところが2か所になるため）。

対象: [repos.txt](../repos.txt) の全部と shared-workflows。kotlin-csv は他の人のものなので触らない。

## 1. push する前

- **PR は小さく**: 1つの PR に1つの目的。生成物を除いた変更が 400 行を超えそうなら、先に分けられないか考える（分けられない移行・作り直しはそのままでよい）。
  2026-10-11〜18 の集計では、400 行超の PR は 9本中4本（44%）が最初の CI で赤、それ以下は 132本中16本（12%）だった（6リポジトリ、Dependabot を除く）。成績表の「変更行」の列で見続ける。
- **やり方が決まっていない変更は先に計画**: 3ファイル以上にまたがる・やり方を迷う変更は、コードを書く前に関係するところを読み、
  計画（変えるファイル・やらないこと・終わったと言える確かめ方）を3〜5行で PR 本文の下書きに書いてから作る。差分を1文で言えるものは飛ばす。

1. `origin/main` から作業ブランチを作る。マージ済みのブランチは使い回さず、`origin/main` から作り直す。
2. リポジトリの `CLAUDE.md` の「push する前の確認」のコマンドを回し、通ってから push する（無ければ steward スキル、CI のワークフローの中身）。
   生成物（index.html・sw.js・`docs/*.html`・changes.html など、CLAUDE.md に「手で直さない」とあるもの）は、決まった作り直しのコマンドで作る。
3. `.github/workflows/` を変えたら actionlint で構文を確かめる。CI の部品は shared-workflows の共通部品を呼ぶだけにし、中身をコピーしない。
4. 秘密の文字列・個人情報・顧客の実データを入れない（各リポジトリの secret-scan も見る）。
5. 差分を自分で読み直す（CI が落ちそうな所・関係ない変更が混ざっていないか）。
6. push したら、`git ls-remote origin <ブランチ>` の先が手元の `git rev-parse HEAD` と同じかを確かめてから PR を作る。
   違えば push が断られている。リモートの枝がマージ済みの古いものなら `git push --force-with-lease=<ブランチ>:<リモートの先> origin <ブランチ>` で置きかえる（incidents/2026-11-19-empty-pr-merged.md）。

## 2. PR を作る

- 下書き（draft）で作る。リポジトリに PR テンプレート（`.github/pull_request_template.md`）があればその見出しに沿って書き、無ければ Before / After / How の順に短く書く。
- 本文の先頭に決まりの帰属行、末尾に Claude Code の署名行を付ける。コミットメッセージは日本語で簡潔に（sandbox など既存の文体に合わせる）。
- `routines/autonomy.md`・`common.md`・`common-detail.md` を変える PR は、satou さんの「はい」があるときだけ作り、作ったらすぐラベル「satou承認」を付ける（gh は `gh pr create --draft --label satou承認`、Claude は create_pull_request の直後に issue_write で `labels`）。
  Permission guard は作ってから3分ラベルを待ち、付かなければ落ちる。「はい」が無いなら、その3ファイルの変更を PR から外す（2026-10-31 #98 は途中で外した）。
- 作ったら subscribe_pr_activity で見張る。CI の失敗とレビューには自分で対応する（見張りは待つだけで届くので、ポーリングしない）。
- 着手前にベストプラクティスを調べたなら、要点と出典を本文に1〜3行（common.md）。
- 出す前に `git diff --stat origin/main HEAD` を見て、差が空でなく、変えるつもりのファイルだけであることを確かめる。とくに「戻す」PR は、戻したい中身（消えた定数など）が入ったことを grep で確かめる（空の PR は CI が緑のままマージされ、直ったように見える。incidents/2026-11-17-sw-migration-drops-extras.md）。
- 本文をシェルで書くときは引用したヒアドキュメント（`<<'EOB'`）か `--body-file` にし、出す前に `node scripts/check-pr-body.mjs <本文>` を回す（引用しないと `` `…` `` がコマンドとして走り、本文から消える。incidents/2026-11-07-pr-body-backtick-ran.md）。

## 3. CI とレビュー

- CI が赤のときは common.md の「CI が赤のとき」。ローカルで同じ検査を再現してから直す。テストのスキップ・無効化・削除、空コミット、閉じて開き直すことで通さない。
- **同じ落ち方を繰り返さない**: 最初の CI で赤になり、原因が手元の確認で防げたもの（作り直し忘れ・確認コマンドの抜けなど）なら、同じ PR でそのリポジトリの AGENTS.md「push する前の確認」に1行足す。
  足すのは「何をすると落ちるか・何を回せば防げるか」だけ。5行を超えたら、もう起きていないものから消す（長い決まりは読まれないため）。
- CodeRabbit のレビューは common.md の「CodeRabbit のレビュー」。push から10分たっても付かなければ待たずに進めてよい。
- main の CI 失敗は各リポジトリの Actions がラベル `ci-failure` の Issue にする（次に成功すると自動で閉じる）。

## 4. コンフリクトを直す

1. PR のブランチに `origin/main` を取り込む（`git merge origin/main`）。rebase・amend・force push はしない（マージコミットにする）。
2. 両側が別々に足したもの（テスト・文書への追記・import の追加など）は両方残す。連番（ADR 番号・アプリの版の番号と点検の記録など）がぶつかったら、後から直す側を今の main の次の空き番号にする（local-kanban は qa/check-review.mjs が main の版と比べて止める。incidents/2026-10-29-kanban-same-version-conflict.md）。
3. 判定ロジックや安全装置など、同じ所を両側が別の中身に変えているときは、意図を読んで直す。決められなければマージを保留し、PR にその旨を書く。
4. lockfile・生成物は手で直さず、リポジトリの道具で作り直す（Dependabot の PR は `@dependabot rebase` とコメントする）。
5. 1 の確認コマンドを回してから push し、CI を待つ。別の PR が先に入ってまたぶつかったら同じことをする。
6. `refusing to merge unrelated histories` と出たら、main の歴史が作り直されている。PR の中身が今の main にまだ無いかを確かめ、無ければ今の main から枝を切って同じ変更を入れ直し、新しい PR にする。古い PR は「#新 に載せ直した」と書いて閉じる（2026-11-25 tenbin #72 が3週止まった。`incidents/2026-11-25-conflicted-pr-left-weeks.md`）。

## 5. マージ

- satou さんは PR のマージを Claude に任せている（2026-10-10）。何本でも、ラベル「自動マージしない」付きでも、マージの前に satou さんに聞かない（2026-11-07 satou さん「マージは自動でやってください」「前にも同じことを言っています」）。マージできなかったときは、OK を求めるのでなく、何が止まったかを知らせる（`incidents/2026-11-07-asked-before-merge.md`）。CI が緑で、コンフリクトが無く、未解決のレビューが無ければ、下書きを解除して squash マージする。タイトルは PR のタイトルのまま。
  手でマージする直前に、今の head へのレビューのスレッド（get_review_comments）を読み直す。CodeRabbit はチェックを緑にするのと同じころに指摘を書くので、チェックの緑だけで決めない（2026-11-01 `incidents/2026-11-01-roppo-merged-before-review.md`）。
  - 読み方（Claude）：`pull_request_read` の `get` で `head.sha` を控える → `get_review_comments`（`perPage` 50、続きは `after`）を全ページ読み、`is_resolved: false` が0件か見る → `merge_pull_request` に控えた SHA を `expectedHeadSha` で渡す。
  - 読み方（gh）：PR のブランチにいる状態で、次をそのまま貼る（`OWNER`・`REPO`・`PR`・`SHA` はコマンドが入れる）。
    ```bash
    read -r OWNER REPO < <(gh repo view --json owner,name --jq '"\(.owner.login) \(.name)"')
    PR=$(gh pr view --json number --jq .number)
    SHA=$(gh pr view --json headRefOid --jq .headRefOid)
    # 赤いジョブ（ui など）がひとつでもあれば止める（2026-12-15：定額評価 #50 が ui 赤のままマージされ、その後の PR が全部赤になった）
    RED=$(gh api "repos/$OWNER/$REPO/commits/$SHA/check-runs" --jq '[.check_runs[]|select(.conclusion=="failure" or .conclusion=="timed_out")|.name]|join(",")'); [ -z "$RED" ] || { echo "赤いジョブがある: $RED（マージしない）"; exit 1; }
    gh api graphql --paginate -F owner="$OWNER" -F repo="$REPO" -F pr="$PR" -f query='query($owner:String!,$repo:String!,$pr:Int!,$endCursor:String){repository(owner:$owner,name:$repo){pullRequest(number:$pr){reviewThreads(first:100,after:$endCursor){nodes{isResolved comments(first:1){nodes{path body}}} pageInfo{hasNextPage endCursor}}}}}' --jq '.data.repository.pullRequest.reviewThreads.nodes[]|select(.isResolved|not)'
    gh pr merge "$PR" --squash --match-head-commit "$SHA"
    ```
    graphql が何か出したら、マージしない（未解決の指摘がある）。
  - head が控えた SHA と違うとき（マージが SHA の不一致で断られたとき）：止めて、この 5. の確認を最初からやり直す。レビューのスレッドは PR 全体のもので SHA に結びつかないので、新しい head へのレビューが届くのを待ってから読む。
- **赤いジョブのまま、環境のせいと決めつけてマージしない**（2026-12-15）：`ui` などが赤いときは、原因がコードか環境かを手元で確かめる（同じジョブのコマンドを手元で通す）。環境のせいと分かっても、手元で通した結果（コマンドと件数）を PR に書かずにマージしない。上の5.のコマンドは赤いジョブがあると止まる。\n- **Actions が支払い上限などで始まらないあいだ**（ジョブに「recent account payments have failed or your spending limit needs to be increased」と出る）は、手元のテストが全部緑なら、結果（コマンドと件数）を PR に書いて、satou さんに聞かずにマージしてよい（2026-12-11 satou さん「手元テスト緑でマージを決まりにして」）。手元のテストが無い・赤いときはマージしない。Actions が動いているのに赤いものは直してからマージする。安全の確認で API のマージが止められたら、止まった事実だけを知らせる。
- **判定とマージは1コマンド**: `node scripts/pr-merge.mjs <owner/repo> <PR番号>`（判定だけ。緑なら `--merge`）。最後の検査が終わってから90秒は「待ち」を返す（再利用ワークフローの後続ジョブは、前のジョブが終わってから現れる。`incidents/2026-12-22-merged-before-late-check.md`）。手で API からマージするときも、最後の検査が終わって90秒たってから。head の SHA・未解決の指摘・検査の赤/待ち/取り消し/始まっていないを順に見て、終了コード 0 マージ可・1 だめ・2 待ち・3 Actions 未開始を返す。下の手順を手で書き直さず、まずこれを使う。
- **赤の原因は1コマンド**: `node scripts/ci-errors.mjs <owner/repo> <PR番号>`（失敗したジョブごとに `##[error]` の行だけ出す。ログ全体を読まない。2026-12-16 追加）。
- **Actions が支払い上限などで始まらないあいだ**（ジョブに「recent account payments have failed or your spending limit needs to be increased」と出る）は、手元のテストが全部緑なら、結果（コマンドと件数）を PR に書いて、`pr-merge.mjs --merge --local-green "結果"`（結果を PR に書いてマージする）で、satou さんに聞かずにマージしてよい（2026-12-11 satou さん「手元テスト緑でマージを決まりにして」）。手元のテストが無い・赤いときはマージしない。Actions が動いているのに赤いものは直してからマージする。安全の確認で API のマージが止められたら、止まった事実だけを知らせる。 `scripts/pr-merge.mjs` は赤い実行のジョブの注記を読み、この文だけのものは「始まっていない」（終了コード 3）、試験などの本物の失敗が混ざるものは赤（終了コード 1・手元の結果ではマージしない）に分ける（2026-12-22 teigaku-hyoka の13本・2026-12-25 ops-backup #114）。
- **GitHub の auto-merge を予約する**（carcassonne-research・gem-merchant-research・isle-routes-research。2026-12-01 satou さん「自動マージの機能も有効にしておいた方がいい」）: PR を出して下書きを解除したら、CI を待たずにその場で squash の auto-merge を予約する。必須チェックが全部緑になると GitHub がマージするので、CI 待ちで PR が止まらない。
  - 予約（Claude）: `gh api -X PUT repos/<owner>/<repo>/pulls/<番号>/ccr/auto_merge -f merge_method=squash`。それ以外: `gh pr merge <番号> --squash --auto`。
  - 予約できるのは、リポジトリ設定 Allow auto-merge が ON で、main の Ruleset に必須チェックがあるときだけ。必須チェックが無いと待たずに即マージになるので、必須チェックの無いリポジトリでは予約しない。断られたら（設定が OFF・すでにマージできる状態など）今までどおり CI の緑を確かめて手でマージする。
  - Ruleset に必須チェックを足すとき、CI が GITHUB_TOKEN で PR を作ってマージするリポジトリ（carcassonne-research の `scripts/merge_via_pr.sh` など）は、先に自動 PR の経路を直す。workflow_dispatch で回した検査は必須チェックとして数えられず、自動 PR が全部止まる。個人アカウントのリポジトリでは Ruleset の bypass に GitHub Actions を入れられない（422「must be part of the ruleset source or owner organization」、2026-12-03 に確かめた）ので、自動 PR を細かい権限の鍵（Secret `AUTO_PR_TOKEN`）で作り、pull_request の検査を走らせる。足したら次の自動 PR がマージされるまで見届ける（`incidents/2026-12-03-auto-pr-required-checks.md`）。
  - 予約しても見張り（subscribe_pr_activity）は続ける。レビューの指摘が来たら直して push する（予約は残る）。マージを止めたいときは `-X DELETE` で予約を外す。
- 自動マージ（共通部品 `automerge.yml`）が入っているリポジトリ（last-tell・naitei-no-michi・dungeon-boardgame・local-kanban）は、QA が ✅ になると自動でマージされる。
  `.github/` を変える PR、ラベル「自動マージしない」の PR、QA が回らない PR は自動マージされないので、CI が緑なのを確かめてから手でマージする（2026-10-16 satou さん）。
  ゲームの PR（枝 claude/…）で手でマージできないとき（安全の確認で止められたなど）は、今の head へのレビューを読み終えてからラベル「点検済み」を付ける。shared-workflows の Template sync の merge が3時間ごとに、ぶつかりが無く・.github/ を変えず・検査が全部終わって失敗が無く・QA が ✅ のものを squash でマージする（2026-11-23 satou さん「自動マージの仕組みを入れても良い」）。急ぐときは Template sync を merge_only で手で起こす。
  手でマージが要る PR を出したら、PR を出した担当がマージまで持つ。subscribe_pr_activity で見張り、緑になったらその場でマージする。自分が終わる前に、自分の出した PR が開いたまま残っていないかを `pulls?state=open` で確かめ、残すなら理由を PR に書く（Auto merge は .github/ を変える PR にラベル「手でマージ」を付ける。2026-10-24 同じ種類で2件止まった。`incidents/2026-10-24-github-pr-left-unmerged-again.md`）。
- Dependabot の patch/minor は `dependabot-automerge.yml`（sandbox）がマージを予約するので、手で重ねて扱わない。メジャー更新は CI が検証しない道具に効くことがあるので、その道具を小さく動かして確かめてからマージする。
- shared-workflows は次の実行から全リポジトリに効く。必ず PR で出し、Lint（actionlint）が通ってからマージする（main は Ruleset で PR 必須）。
- shared-workflows に「自動マージ停止: <リポジトリ>」の Issue が開いているあいだは、直す PR だけをマージする（autonomy.md のブレーキ）。
- satou-aaaaa 以外が作った PR・フォークからの PR はマージしない（common.md の「知らない人からの変更を入れない」）。
- マージ後にブランチを使い回すときは `origin/main` から作り直す。

## 6. 公開を確かめる

- GitHub Pages は main から公開される（どのフォルダかは各リポジトリの CLAUDE.md）。自動マージ以外でマージしたときは、公開のワークフローが動いたかを Actions で確かめる。
- 公開後の確認（`post-deploy.yml`）が失敗すると、自動で前の版に戻す PR（題が「差し戻し」）が出る。戻されたら原因を直し、元の変更を新しい PR で出し直す。
- 遊ぶ人向けの更新情報（changes.html）は Changes ワークフローが PR の題から作るので、PR の題は遊ぶ人に分かる言葉にする（.github/・qa/・tools/ などだけの PR は載らない）。
