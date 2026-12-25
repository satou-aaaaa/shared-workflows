// git のリポジトリを指す環境変数（GIT_DIR・GIT_WORK_TREE・GIT_INDEX_FILE など）を外した環境を返す。
// pre-push などのフックの中で回すと、これらが残ったまま自己テストの `git -C <一時ディレクトリ>` が動き、
// 一時の repo でなく作業中のリポジトリを触ってしまう（incidents/2026-12-25-prepush-git-env-leak.md）。
// 一覧は `git rev-parse --local-env-vars` と同じ。
export const LOCAL_GIT_ENV = [
  'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT', 'GIT_OBJECT_DIRECTORY',
  'GIT_DIR', 'GIT_WORK_TREE', 'GIT_IMPLICIT_WORK_TREE', 'GIT_GRAFT_FILE', 'GIT_INDEX_FILE', 'GIT_NO_REPLACE_OBJECTS',
  'GIT_REPLACE_REF_BASE', 'GIT_PREFIX', 'GIT_SHALLOW_FILE', 'GIT_COMMON_DIR',
];
export function cleanGitEnv(base = process.env) {
  const env = { ...base };
  for (const k of LOCAL_GIT_ENV) delete env[k];
  for (const k of Object.keys(env)) if (/^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(k)) delete env[k];
  return env;
}
