# 検証サイトのログインで「下のリンクから入れます」と出るのにリンクが出なかった

- 種類: 検査の見逃し
- 場所: teigaku-flow・teigaku-hyoka の public/app.js（ログイン画面）。検査の側は coedo-kit の testing/shared/
- 気づいた人: satou さん（定額ワークフローの検証サイトにログインしようとしたとき）
- 影響: 検証サイト（flow・hyoka）に入れなかった。本番への影響なし（本番は stagingLink を返さない）。

## 起きたこと
- 検証サイトで POST /api/login は stagingLink を返し、画面は「メールの代わりに下のリンクから」と文を出したが、リンク（a 要素）が出なかった。

## 原因
- 画面の api() は `{ status, data }` を返し ok を持たないのに、リンクを出す条件が `r.ok && …` だった（r.ok は常に undefined）。flow と hyoka だけ。roumu・skill は api() が ok を返す、yosoku は status を見ていて無事だった。

## なぜ見つからなかったか
- 検証サイトの試験は、サーバーが stagingLink を返すところまでしか見ていなかった。画面（app.js）が答えを受けてリンクを出す所は誰も動かしていなかった。人が触って初めて分かる種類だった。

## 対策
- [x] 直す: flow・hyoka の public/app.js を `r.status === 200` に直した（各リポジトリの PR、この PR と同じ日）。
- [x] 防ぐ: coedo-kit の `testing/shared/staging-login-ui.test.js`。本物の worker と本物の app.js をつなぎ、メールを送ったあと画面に /#login=… のリンクが出るかを見る。sync で全サービスへ配る。直す前の flow・hyoka で落ちることを確かめた。
- [x] 見つける: 同じ試験が各サービスの npm test（CI）で毎回動く（`test/staging-login-ui.test.js`）。
