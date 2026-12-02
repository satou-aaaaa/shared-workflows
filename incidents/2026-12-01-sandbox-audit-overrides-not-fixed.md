# sandbox の main の Test・Nightly が、新しく公表された脆弱性の npm audit で落ち、Dependabot も直せなかった

- 種類: 公開・CI
- 場所: sandbox（Test・Nightly の「npm audit（高深刻度以上）」、Dependabot のセキュリティ更新）
- 気づいた人: CI（ci-failure の Issue #352・#353）→ 監督
- 影響: 12/1 の main の push と 12/2 の Nightly が赤。cross-spawn（critical）・minimatch（high）・glob（moderate）が直るまで約1日残った。

## 起きたこと
- 2026-12-01 に cross-spawn（GHSA-ghv9-86vm-4v8m）・minimatch（GHSA-cf2h-pxjq-68xw ほか）・glob（GHSA-qxr8-q827-836c）の脆弱性が公表された。
- main の Test（push）と Nightly が npm audit で落ち、ci-failure の Issue が立った。
- Dependabot のセキュリティ更新は minimatch・glob で `security_update_not_possible` になり、PR は作られなかった。
- 12/2 に `npm audit fix` と overrides の下限上げで直した（sandbox #354）。

## 原因
- minimatch・glob は package.json の `overrides` で版を決めている。Dependabot は overrides を書き換えないので、overrides のあるパッケージのセキュリティ更新はいつも落ちる（11/03 の件で「範囲で書く」にしたが、それでも上げられなかった）。
- `npm audit fix` なら範囲の中で lockfile を上げて直せたが、自動で回す仕組みが無く、人（AI のスレッド）が来るまで main が赤のままだった。
- agent/ は別の package-lock.json で、どの CI も audit していなかった（cross-spawn critical が agent/ にもあった）。

## なぜ見つからなかったか
- 見つけるのは ci-failure の Issue でできていた。足りなかったのは「見つけたあと自動で直す」部分。11/03 の対策は Dependabot が上げられる前提だった。
- agent/ の audit は、本体の audit-gate が `process.cwd()` だけを見るため抜けていた。

## 対策
- [x] 直す: cross-spawn を 7.1.x、overrides を `minimatch ^11.0.10`・`glob ^14.0.7` にして本体・agent/ とも npm audit 0 件（sandbox #354）
- [x] 防ぐ: 毎日 `npm audit fix`（本体・agent/。overrides に残れば同じメジャーの最新を下限に）を回し、変わったら PR を作って自動マージを予約する Audit fix ワークフロー `.github/workflows/audit-fix.yml`（sandbox #355。PAT の AGENT_GH_TOKEN が認証に通らなくなっていたので、GITHUB_TOKEN と Test の workflow_dispatch に替えた sandbox #356）
- [x] 見つける: Nightly で agent/ の lockfile も audit する（sandbox #355）。自動で直せないものは常設 Issue（ラベル audit-fix）に出る
