# Link check が、相手のサイトに接続を切られた1件（Connection reset）でリンク切れとして落ちた

- 種類: 公開・CI
- 場所: shared-workflows の `link-check.yml`（life-mikata の週1回の Link check）
- 気づいた人: 監督の見回り
- 影響: 12/3 に life-mikata の CI失敗 Issue #10 が開いた。リンクは生きていて、遊ぶ人への影響はなかった。

## 起きたこと
- 12/3 2:00 JST の Link check で、README の出典 `https://dl.tufts.edu/concern/pdfs/wp988x11s`（デネット「Real Patterns」）が `Network error: Connection reset by peer (os error 104)` になり、Errors 1件で赤になった。
- 同じ実行を回し直すと緑になった（run 46930552130 の2回目）。

## 原因
- lychee は相手が途中で接続を切ったことを、404 と同じ「Errors」に数える。判定の手順は時間切れ（11/17）と 5xx（11/27）だけを一時的な揺れとして通しており、接続の切断は見ていなかった。大学などのサイトは GitHub の実行機（海外・共有の IP）からの接続をときどき切る（lychee の [Network Errors](https://lychee.cli.rs/troubleshooting/network-errors/) も、ネットワークの失敗の多くは相手側の制限や一時的な不調と説明している）。

## なぜ見つからなかったか
- 11/17・11/27 の直しは、そのとき起きた形（時間切れ・5xx）だけを足し、lychee が「Errors」に入れるほかの一時的な形を洗い出さなかった。

## 対策
- [x] 直す: Issue #10 は Link check を回し直して緑を確かめ、自動で閉じた。
- [x] 防ぐ: `link-check.yml` の判定で、`[ERROR] … Connection reset by peer` を時間切れ・5xx と同じく警告で通す。名前が引けない（DNS）など本当に消えたサイトは今までどおり落とす。`scripts/check-link-check-judge.sh` に見本3つ（切断だけ＝通す・切断と404＝落とす・DNS＝落とす）を足した（この PR）。
