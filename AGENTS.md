# dotfiles リポジトリでの作業ルール

macOS の設定を Nix と symlink の二層で管理するリポジトリ (stow/chezmoi ではない)。
全体像は `README.md`、仕組みと各ツールの詳細は `docs/` にある。作業対象に対応するドキュメントを先に読む。

| 作業対象 | 読むもの |
| --- | --- |
| symlink、パッケージ、Nix 層の構成 | `docs/architecture.md` |
| `Makefile`、導入手順、flake.lock | `docs/setup.md` |
| キー操作 (Neovim / Karabiner / OmniWM / Herdr / tmux / OMP) | `docs/keybindings.md` |
| `gwt`、`worktree-sync`、`.tmux/`、`.config/herdr/` | `docs/worktree.md`、`docs/herdr-tmux.md` |
| `.config/omp/`、`omp.nix` | `docs/omp.md` |
| `.codex/`、`agent-skills.nix` | `docs/codex.md` |

## ルール: 二層の管理対象を重ねない

1. Nix: パッケージ全般と、`programs.*` で書ける設定 (git/lazygit/mise/ghostty 等)。アプリ設定は `nix/home-manager/programs/<name>.nix` に書く。適用は `make rebuild`
2. symlink: Neovim の lua など生の設定ファイルのまま持ちたいもの。`scripts/link.sh` が `$HOME` 配下にリンクを張る。適用は `make link`

同じパスを両方に管理させないこと。
衝突すると、home-manager は `backupFileExtension = "bak"` の設定に従って symlink を黙って `*.bak` にリネームし、nix store へのリンクに差し替える。
`programs.neovim.enable` は有効にしない。有効にすると `init.lua` が home-manager の管理下に入り、symlink と衝突する。

symlink のリンク対象は `scripts/link.sh` の `LINKS` 変数で定義する。主なものは次のとおり。

- `.zshrc`, `.p10k.zsh`, `.tmux.conf`, `.config/nvim/init.lua` など単一ファイル
- `.claude/hooks`, `.config/nvim/lua` などディレクトリ丸ごと

例外として、Herdr の設定 `.config/herdr` は symlink ではなく Home Manager の `xdg.configFile` で配置する。

## ルール: パッケージを nixpkgs で入れるか Homebrew で入れるか

上から順に判定する。

1. nixpkgs にない / darwin で動かない → Homebrew (例: `crit`、`im-select`)
2. CLI・TUI・フォント・ライブラリ → 原則 nixpkgs。ただし Codex や omp のように更新頻度が高く、Homebrew で最新版へ追従したいツールは例外として Homebrew で管理する
3. GUI アプリ → 次のどれかに当たれば Homebrew の cask、当たらなければ nixpkgs
   - root 権限の installer / kext / system extension / launch daemon を入れる (例: `karabiner-elements`)
   - 他アプリや OS の署名・固定パス前提に依存する (`1password-cli` は 1Password.app の CLI 統合、mas 経由のもの)
   - 自己更新を設定で止められない (`raycast`, `shottr`, `spotify`)

3 の分岐は「自己更新するか」ではなく「**止められるか**」で判定する。
Nix store は read-only なのでアプリ内の自己更新は必ず失敗するが、設定で無効化できるなら nixpkgs でよい (ghostty は `auto-update = "off"`、orbstack は設定画面でオフにして nixpkgs で入れる)。

判断材料にしないもの:

- nixpkgs のバージョンが cask より遅れていること。
  レビューを経る以上当然の遅れで、ローカル完結のアプリなら実害がない。例外はサーバー/プロトコル互換で最新が要るクライアント
- 設定を Nix で管理したいかどうか。
  `xdg.configFile` は Homebrew で入れたアプリの設定も書けるため、入手元を決める理由にならない。
  入手元に影響するのは `programs.*` モジュールを使う場合だけで、このモジュールはパッケージも入れるので、パッケージも nixpkgs から入れる

置き場所 (`home.nix` / `homebrew.nix` / `hosts/{profile}.nix`) は `docs/architecture.md` を参照。

## ルール: `$HOME` 配下ではなくリポジトリ側の実体を編集する

`~/.claude/hooks/*` や `~/.zshrc` などはこのリポジトリへの symlink である。
編集・調査の前に `readlink -f` などでリポジトリ内の実パスを確認し、編集はその実パスに対して行う。

理由:

- Write 系ツールによっては symlink を unlink して新規ファイルで置き換えることがあり、その場合 `$HOME` 側で編集すると symlink が壊れてリポジトリと乖離する。
- リポジトリパスで編集しないと `git diff`/`git status` に変更が乗らず、コミット・レビューの対象にならない。

`~/.claude/settings.json` (グローバル設定) も `scripts/link.sh` の `LINKS` に含まれており、このリポジトリ直下の `.claude/settings.json` への symlink になっている。
つまりグローバル設定とこのリポジトリのプロジェクト設定は同一ファイルであり、このリポジトリのプロジェクト設定を変えると全プロジェクトのグローバル設定も変わる。

## ルール: ドキュメントの置き場所

- 利用方法・キー操作・仕様など人間向けの説明は `docs/` の該当ファイルに書く。挙動やキー割り当てを変えたら同じ変更で更新する
- `README.md` は概要・クイックスタート・ドキュメント索引・ディレクトリ構成だけに留める。新しい `docs/` ファイルを足したら、README の索引とこのファイル冒頭の「作業対象」の表に追加する
- AI エージェント向けの作業ルールはこのファイルに書く (`CLAUDE.md` はこのファイルを import するだけ)

## ルール: コミットメッセージの書き方

- 日本語で書く。件名に conventional prefix (`feat:` / `fix:` / `refactor:` / `chore:`。必要ならスコープ付きで `feat(hooks):` 等) を付ける
- 件名は変更内容の要約。補足が必要な場合は本文に箇条書きで「何を・なぜ」を書く
