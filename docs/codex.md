# Codex の共有設定とスキル配布

| ファイル | 配置先 | 反映方法 |
| --- | --- | --- |
| `.codex/config.shared.toml` | `~/.codex/config.toml` (部分同期) | `make link` / `make codex-sync` |
| `.codex/rules/default.rules` | `~/.codex/rules/default.rules` (symlink) | `make link` |
| `.codex/AGENTS.md` | `~/.codex/AGENTS.md` (symlink) | `make link` |
| `nix/home-manager/programs/agent-skills.nix` | `~/.codex/skills/<name>` (スキル単位の symlink) | `make rebuild PROFILE=...` |

## 共有設定 (config.shared.toml)

`.codex/config.shared.toml` は、全端末で揃える Codex のトップレベル設定、共有 table、共有 MCP (`[mcp_servers.<name>]` table) の source of truth である。
`make link` (または `make codex-sync`) は、このファイルにある値と table を `~/.codex/config.toml` へ強制反映する。
同期前の実ファイルは `config.toml.backup-<timestamp>` に退避する。

同期対象外のものはローカルに保持する。
具体的には、Codex Desktop が管理する project trust、UI 状態、マーケットプレイス、プラグイン、MCP の OAuth・端末内実行パス、認証・履歴・キャッシュである。

共有対象を増やすときは、`.codex/config.shared.toml` に次のいずれかを追加する。

- トップレベルの単一行 `key = value`
- 共有する table (例: `[tui]`)
- `[mcp_servers.<name>]` table

同期では、このファイルにある table とその子 table を丸ごと置換し、このファイルにない値と table は同期先に残す。
ただし Desktop が `[tui.*]` に追加する端末固有の UI 状態は残す。

### permission

`approval_policy`、`sandbox_mode`、`default_permissions` などの permission 設定もこのファイルで管理できる。

共有 permission 設定は `:workspace` を継承し、`.git` は読み取り専用のままにする。
worktree の `.git` はディレクトリではなく参照ファイルなので、`.git/index` などを workspace root 配下の書き込み先として一律に追加すると、Seatbelt の初期化に失敗する。
`git add` / `git commit` などの書き込み操作はサンドボックス外で実行し、次節のコマンドルール (`rules/default.rules`) に従う。

## コマンドルール (rules/default.rules)

`.codex/rules/default.rules` は、サンドボックス外で実行するコマンドの共有ルールである。
`~/.codex/rules/default.rules` に既存の実ファイルがあれば、`scripts/link.sh` がほかのリンク対象と同じくバックアップしてから symlink に置き換える。
Codex の UI から許可ルールを追加するとこの Git 管理ファイルも更新されるため、内容を確認してコミットする。

## グローバル指示 (AGENTS.md) とメモリ

`.codex/AGENTS.md` は全端末で共有する Codex のグローバル指示である。
グローバル指示には全リポジトリで共通する方針だけを置き、プロジェクト固有の規約は各リポジトリの `AGENTS.md` やスキルで管理する。

Codex のローカルメモリは `[features] memories = true` で有効化する。
メモリの実データは `~/.codex/memories/` にのみ保存し、Git 管理・symlink 管理しない (生成データや秘密情報・端末固有情報を含む可能性があるため)。
メモリは端末ごとに生成されて内容も一定しないため、常に守らせるルールは `.codex/AGENTS.md` に置く。

## スキル

外部配布のグローバルスキルは `agent-skills-nix` で管理する。
スキルの配布元・選択・Codex target は `nix/home-manager/programs/agent-skills.nix`、固定リビジョンは `nix/nix-darwin/flake.lock` が source of truth である。
`make rebuild PROFILE=...` で `~/.codex/skills/` にスキル単位で symlink されるため、Codex 同梱の `.system` や既存スキルと衝突しない。
追加・更新後は `make update-lock INPUT=<input>` で lock を更新する。
root に `SKILL.md` だけを置く配布元は `agent-skills-nix` で列挙できないため、同じ設定内の `home.file` からスキル名ディレクトリへ直接リンクする。

このリポジトリ固有のスキルも同じ設定ファイルから Home Manager で配置する。
`obsidian-safe-ops`、`handoff`、`resume-handoff`、`pr-comments`、`pr-review-triage` は Claude 側の検証済みスクリプトを必要に応じて共有する。
Vault の読み書きはこれらのスキルが担い、Markdown・Bases・Canvas の記法は外部の Obsidian 形式スキルに任せる。
`pr-review-triage` は PR の状態 (Draft / Open) に応じて AI 分または人間分の未 Resolve レビューコメントを表にまとめる読み取り専用スキルで、`pr-comments` と取得スクリプトを共有する。
