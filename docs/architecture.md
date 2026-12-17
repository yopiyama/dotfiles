# 構成と管理の仕組み

## 二層構成

設定の管理は二層に分かれており、これは移行途中の暫定ではなく確定した方針。

| 層 | 管理対象 | 定義場所 | 適用 |
| --- | --- | --- | --- |
| Nix | パッケージ全般と `programs.*` で書ける設定 (git/lazygit/mise/ghostty 等) | `nix/` | `make rebuild` |
| symlink | Neovim の lua や zsh など、生の設定ファイルのまま持ちたいもの | `scripts/link.sh` | `make link` |

**同じパスを両方に管理させないこと。**
home-manager は `backupFileExtension = "bak"` なので、衝突すると symlink が黙って `*.bak` にリネームされ、nix store へのリンクに差し替わる。

Neovim については `programs.neovim.enable` を有効にしない。
有効にすると `init.lua` が home-manager の管理下に入り、symlink と衝突する。
Neovim 本体は `home.packages` で入れるだけに留めている。

## symlink 層 (scripts/link.sh)

symlink 作成の実体は `scripts/link.sh`。
単体実行 (`scripts/link.sh`, `scripts/link.sh --dry-run`) もできる。
リンク元はスクリプト自身の場所から解決するので、リポジトリはどこに clone してもよい。
既存の実ファイルは `*.backup-<timestamp>` にバックアップし、別の場所を指す symlink は張り替える。

リンク対象はファイル単位とディレクトリ単位が混在する (`.claude/hooks` や `.config/nvim/lua` はディレクトリ丸ごと)。
管理対象を増やすときは `scripts/link.sh` の `LINKS` を編集する。

`*.sample` から untracked な実ファイルを初回だけ作成する仕組みもある (`~/.tmux/projects.json` ← `.tmux/projects.json.sample`、`~/.zshenv` ← `.zshenv.sample`)。
コピー先が既にあれば上書きしない。対象は `COPIES` を参照。

Claude 用スキルの実体は `.claude/skills/` に保管しているが、`LINKS` では `~/.claude/skills` へのリンクをコメントアウトしている。
Codex 用スキルが共有するスクリプトはリポジトリ内の実体を直接参照するため、`~/.claude/skills` のリンクがなくても動く。
OMP は `~/.codex/skills/` を読まないため、Codex 用のスキルのうち OMP でも使うものは `omp.nix` の `ompSkills` から `SKILL.md` を参照させる ([omp.md](omp.md#スキル))。

## Nix 層とパッケージの置き場所

パッケージは Nix で宣言し、`darwin-rebuild` で適用する。

| 対象 | 置き場所 |
| --- | --- |
| nixpkgs で入れるパッケージ | `nix/home-manager/home.nix` (`home.packages`) |
| Homebrew で入れるもの | `nix/nix-darwin/homebrew.nix` (`homebrew.taps` / `brews` / `casks`) |
| 環境ごと (personal/work) の差分 | `nix/nix-darwin/hosts/{profile}.nix` |
| 個別アプリの設定 | `nix/home-manager/programs/<name>.nix` |

nixpkgs と Homebrew のどちらで入れるかの判定基準は [AGENTS.md](../AGENTS.md) の「パッケージを nixpkgs で入れるか Homebrew で入れるか」に従う。
