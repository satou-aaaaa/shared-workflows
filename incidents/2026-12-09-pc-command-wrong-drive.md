# satou さんに渡した鍵づくりのコマンドが2回失敗した（無いドライブ・Git Bash のパス書き換え）

- 種類: 手順の抜け
- 場所: 控えの鍵づくり（roumu-gimu-pack の docs/infra.md「控えの鍵を作る」）
- 気づいた人: AI（公開鍵が Downloads に届かなかった）
- 影響: satou さんにコマンドを3回貼ってもらった（数分）。鍵は3回目にできた。

## 起きたこと
- 12/9、控えの公開鍵を作るコマンドを satou さんに渡した。1回目は `/d/...` に作る形で、その PC に D: が無く止まった。
- 2回目はあるドライブに直したが、`-subj "/CN=coedo-backup"` を Git Bash が Windows のパスに書き換え、openssl が止まった。
- 3回目に `MSYS_NO_PATHCONV=1` を付けて通った。

## 原因
- 手順書の「D: など」をそのまま使い、渡す前にその PC にドライブがあるかを確かめなかった。
- Git Bash（MSYS）は `/` で始まる引数をパスとみなして書き換える。手順書のコマンドは Git Bash で試されていなかった。

## なぜ見つからなかったか
- 手順書を書いたのはクラウド（Linux）で、Windows の Git Bash で通すことを確かめる手順が無かった。コマンドの最後に成功の印も無く、satou さんが「できたか分からない」状態になった。

## 対策
- [x] 直す: 鍵を作り、公開鍵を3つのリポジトリの ops/ に入れた（roumu-gimu-pack #24・skill-saiyo #21・teigaku-flow #15）。手順書のコマンドに `MSYS_NO_PATHCONV=1` を足し、置き場を、その PC にあるドライブに直した。
- [x] 防ぐ: `routines/known-limits.md`「satou さんの PC で動かすコマンド」に2行（ドライブを先に確かめる・`MSYS_NO_PATHCONV=1`・`&& echo OK`）を足した。
- [x] 見つける: コマンドの最後に `&& echo OK` を付け、出なければ失敗と分かるようにした（`routines/known-limits.md` の同じ節）。
