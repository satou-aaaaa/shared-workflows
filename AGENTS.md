# AGENTS.md

satou-aaaaa の各リポジトリが `@main` で呼ぶ CI の共通部品・ひな形（template/）・ルーティン手順書（routines/）。ここが壊れると全リポジトリの CI が止まる。
このファイルは AI エージェント共通の指示（AGENTS.md）。Claude・Codex・Gemini・Copilot など、どの AI でも、人でも、ここから読み始める。

## push する前の確認

```bash
bash scripts/setup.sh   # 最初に一度。actionlint と shellcheck を .tools/bin に入れ、push の前に check.sh を回すフック（.githooks/pre-push）を登録する（Node.js 22 と、uv か pipx が要る）
bash scripts/check.sh   # actionlint・zizmor・立ち上げ手順（bootstrap/）の抜け・手順書の書き方・incidents の形。CI の Lint と同じ
```

- フックが通らない push は止まる。`--no-verify` で飛ばさず、直してから push する（2026-10-20〜28 の Lint の失敗は全部、手元の check.sh で分かるものだった）。

## 決まり

- main は Ruleset で守られている（PR 必須・必須チェック actionlint）。変更は必ず PR で、Lint が通ってからマージ。
- 部品の中身はここだけに置く。各リポジトリには呼び出しと設定値だけを書く。
- 共通部品は SHA でなく `@main` で呼ぶ。呼ぶ側も部品も satou-aaaaa の持ち物で、main は Ruleset と Lint・Selftest で守っており、直しを全リポジトリへ一度に届けたいため（外の人のアクションは SHA で固定する。CodeRabbit の「SHA に固定して」はこの理由で見送る。2026-11-07）。
- 大事な決めごとは `docs/decisions/` の ADR に残す（一覧は README.md。採用した ADR は書き換えず、新しい ADR で置き換える。`routines/dev-flow.md`「ADR」）。
- zizmor の指摘を許すときは `zizmor.yml` に理由を1行添える。
- ルーティンの手順の正は `routines/`（全体のきまりは `routines/common.md`）。新しい繰り返しの作業は `routines/catalog.md` に1行足す。
- ルーティン・CI の部品・スキルを足したら、同じ PR で bootstrap/ にも1行足す（Lint の bootstrap 検査が見る）。
- 手順書は `routines/STYLE.md` の形で書く（性能の低い AI や人でも同じ結果になるように）。
- 問題を直したら `incidents/` に記録し、同じ種類が二度と起きない仕組みも入れる（`routines/common.md`「問題が起きたら」。Lint の incidents 検査が形を見る）。
- 公開リポジトリなので、個人情報を扱う作業の手順・名前は置かない。

## Claude 以外の AI・人が作業するとき

- 手順書に出てくる Claude 専用の道具（スレッドへの返信・カード・共有フォルダ・メモリなど）は、`routines/tool-map.md` の置き換え先を使う。
- Claude が使えないときの運転のしかたは `routines/without-claude.md`。
