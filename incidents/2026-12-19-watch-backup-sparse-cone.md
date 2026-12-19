# 控えの見張り（Watch backup）が、チェックアウトの設定ミスで毎日失敗していた

- 種類: 検査の見逃し
- 場所: ops-backup `.github/workflows/watch.yml`
- 気づいた人: AI（12/19 健全性の見張りの Issue「Watch backup が 822 時間成功していない」から）
- 影響: 見張りが動かず、控えが止まっても Issue が立たない状態だった。

## 起きたこと
- `sparse-checkout` に `projects.json`（ファイル）を書いたが cone-mode のままで、git が「'projects.json' is not a directory」で落ちた。毎日の回が赤のまま。

## 原因
- cone-mode（既定）は「フォルダ」しか指せない。ファイルを指すなら cone-mode を切る必要があるが、それを見る検査が無かった。

## なぜ見つからなかったか
- 見張りが赤でも、見張りを見る仕組み（健全性の見張り）の Issue は23件に埋もれ、担当が決まっていなかった。

## 対策
- [x] 防ぐ: `sparse-checkout-cone-mode: false` とパターン（`/tools/` など）に直した（ops-backup #112）
- [x] 見つける: `tools/test_workflows.py` が、ファイル名指しで cone-mode off が無い workflow を見つけて落ちる（ops-backup #112）
