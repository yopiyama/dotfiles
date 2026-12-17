# DotFiles

macOS のシェルとツールの設定を管理するリポジトリ。
設定は Nix (パッケージと `programs.*`) と `$HOME` への symlink の二層で適用する。
操作の入口は `Makefile` (`make help`)。

| 層 | 管理対象 | 適用 |
| --- | --- | --- |
| Nix | パッケージ全般と `programs.*` で書ける設定 (git/lazygit/mise/ghostty 等) | `make rebuild` |
| symlink | Neovim の lua や zsh など、生の設定ファイルのまま持ちたいもの | `make link` |

二層は確定した方針で、同じパスを両方で管理しない (理由と詳細は [docs/architecture.md](docs/architecture.md))。

## クイックスタート

```sh
make setup PROFILE=work  # 初回。install-nix → link → rebuild
make apply PROFILE=work  # 通常の設定反映。rebuild → link → Codex 同期
```

`PROFILE` は `nix/nix-darwin/hosts/*.nix` のファイル名 (`personal` / `work`) で、既定値はない。
詳しい手順と個別ターゲットは [docs/setup.md](docs/setup.md)。

## ドキュメント

| ドキュメント | 内容 |
| --- | --- |
| [docs/setup.md](docs/setup.md) | 導入・設定反映・`make` ターゲット・flake.lock の更新 |
| [docs/architecture.md](docs/architecture.md) | 二層構成の仕組み、symlink の張り方、パッケージの置き場所 |
| [docs/keybindings.md](docs/keybindings.md) | Neovim / Karabiner / OmniWM / Herdr / tmux / OMP のキー操作 |
| [docs/worktree.md](docs/worktree.md) | `gwt` と `worktree-sync` による Git worktree の運用 |
| [docs/herdr-tmux.md](docs/herdr-tmux.md) | Herdr の設定と tmux からの移行、tmux (legacy) のランチャー |
| [docs/omp.md](docs/omp.md) | Oh My Pi の導入・認証・ローカル権限設定・安全設定 |
| [docs/codex.md](docs/codex.md) | Codex 共有設定の同期とスキルの配布 |

AI エージェント向けの作業ルールは [AGENTS.md](AGENTS.md) (`CLAUDE.md` から import) にある。

## ディレクトリ構成

全ファイルは列挙しない。迷いやすい場所と、置き場所の判断が要るものだけ書く。

```text
nix/
  nix-darwin/          system 設定と Homebrew の宣言。hosts/ が personal|work の差分
  home-manager/
    home.nix           home.packages (パッケージはここ)
    programs/<name>.nix  個別アプリ設定。上流 home-manager の modules/programs/<name>.nix に命名を揃える
scripts/
  link.sh              symlink 作成 + Homebrew 本体の準備 (make link の実体)
docs/                  人間向けの利用方法とキー操作の説明
.config/nvim/          Neovim。init.lua + lua/ を丸ごと symlink (Nix 管理下に置かない)
.config/herdr/         Herdr の設定とプロジェクトランチャー。Home Manager の xdg.configFile で管理
.config/omniwm/        OmniWM の settings.luau と init.luau (追加ショートカット)。symlink で管理 (アプリの導入は omniwm.nix)
.config/omp/           OMP の共通指示 (RULES.md)・テーマ・拡張 (安全設定・commit)・sandbox プロファイル・検証スクリプト。
                       omp.nix が ~/.omp/agent/ への配置と起動ラッパーで参照する
.claude/               Claude Code 設定。agents/ hooks/ は symlink、skills/ は実体のみ保管
.codex/                Codex 設定。AGENTS.md・rules/ は symlink、config.shared.toml は部分同期の同期元
.tmux/                 tmux から呼ぶヘルパー。launch_project.sh = prefix + C-p のプロジェクトランチャー、
                       worktree_session.sh = prefix + C-w の git worktree ランチャー、lib/ は両者の共通部品、
                       worktree_sync.sh = worktree に .env 等を持ち込み direnv/mise の許可を通す
chrome/extensions/     自作 Chrome 拡張。unpacked で直接読み込むので symlink 対象外
raycast/               自作 Raycast 拡張 (extensions/) と script command (script/)
```

トップレベルには他に `.zshrc` / `.p10k.zsh` / `.tmux.conf` などの単一設定ファイルがあり、
いずれも `scripts/link.sh` の `LINKS` 経由で `$HOME` にリンクされる。
`*.sample` は untracked な実ファイルの雛形 (`.zshenv.sample`, `.tmux/projects.json.sample`)。
