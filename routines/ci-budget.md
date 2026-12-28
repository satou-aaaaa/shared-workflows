# 非公開リポジトリの Actions の無料枠を守る（Issue「Actions の無料枠」が開いたとき・非公開リポジトリのワークフローを足す・直すとき）
<!-- style: v1 -->

## 目的
非公開リポジトリの GitHub Actions は月の無料枠があり、使い切ると支払い方法が無いので Check・Deploy が月末まで止まる。回数を絞って使い切らないようにする。
（2026-12-09 satou さん「プライベートリポジトリで制限があるので実行回数を絞る工夫をしたい」。12/1〜9 で約1,030分＝枠の約半分を使っていた。incidents/2026-12-09-private-actions-minutes.md）

調べた要点と出典（2026-12-09）：
- GitHub Free の無料枠は金額で月 $12（Linux 2コアは1分 $0.006 なので約2,000分）。公開リポジトリの標準ランナーは無料で枠を減らさない。支払い方法が無ければ使い切った時点で止まる。月の始めに戻る（https://docs.github.com/en/billing/concepts/product-billing/github-actions ）。
- ジョブごとに1分単位へ切り上げて数える。短いジョブを何本にも分けると、そのぶん分が増える。
- 減らし方の定番は、無駄な実行を止める（concurrency で古い実行を取り消す・paths で関係ない変更では回さない・下書きの PR では回さない）、定期実行の回数を減らす、依存のキャッシュ（https://docs.github.com/en/actions/using-jobs/using-concurrency 、https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows ）。
- 使用量は API で読める：GET /users/{username}/settings/billing/usage（fine-grained token の Account 権限「Plan: Read」。https://docs.github.com/en/rest/billing/usage ）。

## 使う道具
- 見張り：このリポジトリの Actions「Actions usage」（`actions-usage.yml`・`scripts/actions-usage.mjs`。公開リポジトリで回すので枠を使わない）。毎日 09:11 JST。60% を超えた、または5日目から月末に使い切る見込みなら Issue「Actions の無料枠」。
- 内訳（workflow ごとの分）：`node scripts/actions-usage.mjs --runs <非公開リポジトリ名...>`（gh で読める範囲。Claude のセッションでも動く）。
- 形の検査：各サービスの `test/ci-budget.test.js`（coedo-kit の `testing/ci-budget.mjs` の写し `test/kit/ci-budget.mjs` を呼ぶ。npm test で回る）。B1〜B4 の決まりを見る。
- 鍵：環境 actions-usage の秘密 USAGE_TOKEN。satou さんが作る（AI は鍵を作らない・貼らない）。fine-grained token、Resource owner は satou-aaaaa、Account permissions の「Plan」を Read-only、Repository access は「Public repositories」。期限は最長にし、切れる前に作り直す。

## 手順
1. Issue「Actions の無料枠」の表で、分の多いリポジトリを見る。
2. `node scripts/actions-usage.mjs --runs <そのリポジトリ>` で workflow ごとの分を出す。
3. 分の多い workflow から、下の「手の打ち方」を上から当てる。1つのリポジトリに1本の PR。
4. 非公開リポジトリのワークフローを足す・直すときは、次の決まりを守る（`test/ci-budget.test.js` が見る）：
   - B1 同じワークフローに `pull_request` と `push` を両方書かない。main への push では検査を回さない（PR で同じ中身を見ていて、Deploy が npm test を回す）。
   - B2 PR で回るジョブには `if: github.event.pull_request.draft != true`（Design doc は除く）。`pull_request` は `types: [opened, synchronize, reopened, ready_for_review]`。
   - B3 定期実行はリポジトリ全体で月100回まで。毎日の検査は週1に、1日4回の見張りは1〜2回に。
   - B4 main への push で出す（Deploy・Staging）なら `paths-ignore: ["docs/**", "**.md"]`。
5. 新しい非公開のサービスを作ったら `node tools/sync.mjs --testing <サービスのフォルダ>`（coedo-kit）で写し、`test/ci-budget.test.js` を入れる（ほかのサービスのものをそのまま写す）。
6. PR の Check が緑ならマージする。

## 手の打ち方（効く順）
1. main への push・下書きの PR で回る検査をやめる（B1・B2）。
2. 定期実行の回数を減らす（B3）。日付で落ちるテストは週1で間に合う。
3. 説明だけの変更で出さない・重い検査（画面の通し・ui-check・ZAP）は関係あるファイルが変わったときだけ（paths）。
4. 1分に満たない短いジョブを1つにまとめる（切り上げの分が減る）。
5. 依存のキャッシュ（setup-node の cache など）。
6. 見張り（死活監視など）は、中身が公開されてよいものなら公開リポジトリ（このリポジトリ）へ移す（枠を使わない）。

## 自前ランナー（PC で回す。2026-12-10 から）
- 無料枠が尽きたら、PC の WSL の自前ランナーで回す（GitHub 公式：自前ランナーは無料で枠を減らさない。有料化の予定は延期中・再開日未定。https://docs.github.com/en/billing/concepts/product-billing/github-actions ）。
- 非公開 repo だけ。公開 repo には付けない（フォーク PR で PC のコードが動くため）。呼ぶ側は `with: runner: ${{ vars.CI_RUNNER || '"ubuntu-latest"' }}`、変数 CI_RUNNER は `["self-hosted","coedo-linux"]`。消せば GitHub の機械に戻る。
- 登録は PC の `E:\wsl\setup-private-runners.sh`（satou さんの短期トークンが要る）。ランナーごとにキャッシュ・PATH を分ける（incidents/2026-12-10-self-hosted-runner-shared-cache.md）。
- 登録したら、先に check を1本回して通ってから変数を入れる。
- PC が止まっていた・ランナーが動いているのに仕事を取らないときの自動の直し：`ci-selfhost/runner-guard.sh`（待ちが20分を超えたら Listener を止めて start-repo-runners.sh に起こし直させる／GitHub が24時間で取り消した実行を、枝の先頭が同じものだけ1回やり直す）。PC の watchdog.ps1 の `start-repo-runners.sh` の次の行で `bash /mnt/e/wsl/runner-guard.sh` を呼ぶ（PC のファイルなので satou さんの手で1回入れる）。

- ランナーを意図して止めると `E:\actions-runner\PAUSED` が付き、watchdog・runner-guard は何も起こさない。PAUSED には作った時刻・呼んだ人・理由が書かれる。2時間以上残ると watchdog.log と `PAUSED-ALERT.txt` に出る。CI が queued のまま動かないときは、まず PAUSED を見る（消す＝`start-runners.cmd`）。クラウド側の見張りは Actions「Queue watch」（`queue-watch.yml`・30分ごと）で、非公開リポジトリの queued が45分を超えると Issue「CI が待ちのまま（非公開リポジトリ）」を立てる（PC が止まっていても動く）。止めたつもりのない PAUSED は消してよい（incidents/2026-12-29-runner-paused-left-on.md）。

## 完了条件
- Issue「Actions の無料枠」が閉じている（次の朝の Actions usage が下がったのを見て閉じる）か、月末の見込みが 100% 未満。
- 直したリポジトリで npm test（test/ci-budget.test.js を含む）が通っている。

## やってはいけないこと
- 守りの仕組み（バックアップ・Secret scan・控えの見張り）を止める・減らす。
- 検査を消す・弱めて通す（回数を減らすのはよいが、PR の検査は残す）。
- お金のかかる手（支払い方法の登録・予算の引き上げ・GitHub Pro / Team・大きい実行機）を聞かずに進める。satou さんにカードで金額を添えて聞く。
- 鍵を作る・貼る・ファイルに書く。

## CI が待ちで止まったとき（1コマンド）

- 見つける: `node scripts/ci-queue.mjs stuck --services`（15分を超えた待ち・実行を、PC ランナー待ち／Actions 起動せず／同時枠待ち／実行が長い に分けて出す）。原因で直し方が違う。
- 失敗したジョブのやり直し（1回だけ）: `node scripts/ci-queue.mjs rerun <owner/repo> <実行ID>`。Deploy・Staging を手で起こす: `node scripts/ci-queue.mjs dispatch <owner/repo> <workflow.yml>`。
