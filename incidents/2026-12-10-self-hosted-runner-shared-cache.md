# 非公開 repo の自前ランナーが、npm のキャッシュ共有と sudo 待ちで落ちた

- 種類: 公開・CI
- 場所: satou さんの PC の WSL にある自前ランナー11台（~/runners/<repo>）と、登録スクリプト setup-private-runners.sh
- 気づいた人: 非公開 repo を担当する各スレッド（zairyu-kigen #17 の check、coedoworks-site #25 の ui、6本の PR の ui と ui-rules/measure）
- 影響: 無料枠が尽きた非公開 repo の CI を PC に移した直後に、check と画面検査が赤になり、PR のマージが止まった。お金・データへの影響なし。

## 起きたこと
- 12/10 無料枠が尽きたため、非公開11 repo に自前ランナーを登録し、変数 CI_RUNNER で PC に切り替えた。
- zairyu-kigen などで `npx wrangler` が Permission denied（exit 127）になった。画面検査は `playwright install --with-deps` が sudo のパスワード待ちで落ちた。
- ログに /mnt/c/WINDOWS の EACCES が大量に出ていた（WSL の PATH に Windows 側が混ざっていた。今回の失敗の直接の原因ではない）。

## 原因
- 11台が npm のキャッシュを1つ共有していた。同時に動いた npx が、別のジョブが展開している途中の wrangler を実行した（ファイルの時刻と、失敗3ジョブの時間の重なりから判断）。
- `playwright install --with-deps` は、依存が入っていても毎回 sudo を呼ぶ作りで、ランナーには sudo のパスワードが無い。
- 登録スクリプトが、ランナーごとのキャッシュ・PATH・事前の依存を用意しなかった。

## なぜ見つからなかったか
- GitHub の機械では毎回まっさらで、ランナー同士の共有物（キャッシュ・PATH・sudo）が無いので、PC に移すまで試せなかった。
- 切り替える前に、PC のランナーで実際のジョブを1本回す手順が無かった。

## 対策
- [x] 直す: 各ランナーの .env でキャッシュをランナーごとに分け、PATH を Linux 側だけにして11台を起動し直した。sudo の代役を CI の PATH にだけ置いた（依存が揃っていれば成功、足りなければ失敗。root の権限は増やさない）。
- [x] 防ぐ: 設定を `configure-runner-env.sh` にまとめて `setup-private-runners.sh` から呼ぶようにし、試験 `test-runner-env.sh`（9件）を付けた（PC の E:\wsl。手順は `routines/ci-budget.md` の「自前ランナー」）。
- [ ] 防ぐ: Chromium と依存の事前導入（prepare-wsl-runner.sh）を satou さんが1回実行する（担当: satou さん、期限: 2027-01-09）。（12/28 に延ばした。satou さんの PC で1回走らせる作業で、PC の前に戻る1月上旬の待ち。after-pc-back の作業に入れた）
- [x] 見つける: 新しい repo にランナーを足す手順（routines/ci-budget.md）に、「登録後に check を1本回してから変数 CI_RUNNER を入れる」を書く（`routines/ci-budget.md` の「登録したら、先に check を1本回して通ってから変数を入れる」。2026-12-28 に確かめた）
