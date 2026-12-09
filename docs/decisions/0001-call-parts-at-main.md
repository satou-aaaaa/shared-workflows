---
status: 採用
date: 2026-11-07
decider: satou
reversibility: 戻しやすい
confidence: 中
review_by: 2027-06-01
enforced_by: scripts/drift-check.mjs
supersedes:
superseded_by:
---

<!-- 2026-12-09 に AGENTS.md の決まり（2026-11-07）からさかのぼって書いた ADR。 -->

# 共通部品は SHA でなく @main で呼ぶ

## 要約

satou-aaaaa の全リポジトリがこのリポジトリの共通部品（再利用ワークフロー）を呼ぶ状況で、直しをどう届けるかに対して、`@main` で呼ぶ案を選び、SHA で固定する案は選ばなかった。直しを全リポジトリへ一度に届けるためで、main が壊れると全部の CI が一度に止まる危なさは受け入れる。

## 背景と問題

共通部品を直しても、呼ぶ側が SHA で固定していると、全リポジトリ（数百本）の呼び出しを1本ずつ書き換える PR が要る。CodeRabbit は「外のアクションと同じく SHA に固定して」と毎回指摘する。共通部品をどの ref で呼ぶか？

## 決め手

- 呼ぶ側も部品も satou-aaaaa の持ち物で、外の人が main を書き換えられない
- 直しを全リポジトリへ一度に届けたい（同じ直しを数百本に配る PR を作らない）
- main は Ruleset（PR 必須・必須チェック）と Lint・Selftest で守っている

## 検討した案

### @main で呼ぶ

- よい点：直しがマージした瞬間に全リポジトリへ届く。呼ぶ側を直す PR が要らない
- 悪い点：main を壊すと全リポジトリの CI が一度に止まる。いつの版で動いたかが呼ぶ側からは見えにくい

### SHA で固定し、Dependabot で上げる

- よい点：呼ぶ側ごとに版が決まり、壊れた版が一度に広がらない。サプライチェーンの守りとして一般的
- 悪い点：直すたびに全リポジトリへ更新の PR が出て、マージと CI の分の手間と Actions の時間がかかる

### タグ（v1 など）で呼ぶ

- よい点：大きく変えるときだけ版を分けられる
- 悪い点：タグを動かす手順が増え、結局 main と同じく一度に広がる

## 決めたこと

@main で呼ぶ。外の人のアクション（actions/checkout など）は今までどおり SHA で固定する。CodeRabbit の「SHA に固定して」はこの理由で見送る。

## 結果

- よくなること：直しが一度で全リポジトリに届く
- 悪くなること：main の壊れが全体に広がるので、このリポジトリの PR は Lint・Selftest が通るまでマージしない

## 確かめ方

- `scripts/drift-check.mjs` が、呼び出しが @main 以外を指していないかを週次まとめに出す
- 見直す日に、main の壊れで全体が止まった件が incidents/ に何件あるかを見る（多ければ SHA かタグに替える ADR を作る）

## 出典

- GitHub Docs「Reusing workflows」：呼び出しの ref に SHA・タグ・ブランチを使える。https://docs.github.com/en/actions/sharing-automations/reusing-workflows
- GitHub Docs「Security hardening for GitHub Actions」：外のアクションは SHA で固定するのが一番安全。https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions

## 見直しの記録

| 日付 | 見たこと |
| --- | --- |
