# マージした yt_api.py の直しが翌朝まで PC に届かず、予約を外せた5本が NG と記録された

- 種類: 動作
- 場所: koedo-checks `youtube/tools/ci/pc/auto_upload_pc.py`（PC のタスク koedo_pc_upload）
- 気づいた人: AI（12/20 21:23 の回の NG を YouTube の実際の状態と比べた）
- 影響: 公開への影響は無い。5本とも実際は非公開・予約なしになっていたが、結果には NG が5行出た。

## 起きたこと
- 予約を外した直後の読み返しが古い値を返し、成功しても失敗と記録される不具合があった。12/20 17:32 に直しをマージした（koedo-checks #46）。
- 21:23 の回は直す前の `yt_api.py` で動き、同じ誤った NG がまた出た。

## 原因
- 自動アップは毎回 GitHub の写しを取ってくるが、実際に動かす `_claude_work\yt_api*` フォルダへ写すのは、朝の koedo_pc_pull だけだった。

## なぜ見つからなかったか
- 写した版の記録（pc_copies_latest.txt）は朝の時点のもので、日中にマージした直しが届いていないことは分からなかった。

## 対策
- [x] 防ぐ: アップの前に毎回、写しの `yt_api.py` と `channels.json` を使う場所へ写す。写せなければ結果に NG を残す（koedo-checks #49）
- [x] 見つける: `test_auto_upload_pc.py` に3つ足した。「アップの前に写す」は直す前の版で不合格、直した版で合格（koedo-checks #49）
