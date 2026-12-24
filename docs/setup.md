# 導入と設定の反映

## make ターゲット

```sh
make setup PROFILE=work    # 初回。install-nix → link → rebuild
make apply PROFILE=work    # 通常の設定反映。rebuild → link (UPDATE=1 で先に flake.lock も更新)
make install-nix           # Nix 本体のインストール (導入済みなら何もしない)
make link                  # symlink 作成 + Homebrew 本体の準備 + Codex 設定同期 + OMP の vault 権限作成
make link-dry              # 何も変更せず、実行内容だけ表示
make codex-sync            # 共有 Codex 設定だけを ~/.codex/config.toml に反映
make codex-sync-dry        # Codex 設定の反映予定だけを表示
make omp-permissions       # OMP の vault 書き込み許可だけを作成 (docs/omp.md 参照)
make rebuild PROFILE=work  # darwin-rebuild switch → raycast-build
make dry-run PROFILE=work  # activate せず評価だけ確認
make raycast-build         # 自作 Raycast 拡張をビルドして Raycast に反映 (rebuild の最後にも実行)
make update PROFILE=work   # パッケージ更新 (update-lock → rebuild)
make update-lock           # flake.lock だけ更新 (INPUT=<input> で個別指定)
make doctor                # 前提コマンドと symlink の状態を確認
make omp-check             # OMP の安全設定を検証 (通常のターミナルで実行。docs/omp.md 参照)
```

`make help` で全ターゲットを表示する。

## PROFILE

`PROFILE` に既定値はなく、`setup` / `apply` / `rebuild` / `dry-run` / `update` では指定が必須。
既定値があると、指定を忘れたときに別マシン向けの設定を黙って activate してしまうためである。
`Makefile` は指定できる値を `nix/nix-darwin/hosts/*.nix` のファイル名から求め、未指定や不正な値なら実行前にエラーで止まる。

`make rebuild` を使わずに直接適用する場合:

```sh
cd nix/nix-darwin
sudo darwin-rebuild switch --flake .#personal   # または #work
```

## Nix 本体のインストール

Nix 本体は `make install-nix` (公式インストーラ `https://artifacts.nixos.org/nix-installer`) が入れる。
インストーラは sudo と対話確認を求めるので、非対話では実行できない。

インストールが完了しても、起動中のシェルには PATH が通らない。
そのため `rebuild` / `dry-run` は実行前に `/nix/var/nix/profiles/default/etc/profile.d/nix-daemon.sh` を読む。
新しいシェルでは `/etc/zshrc` 経由で PATH が通る。
ただし `~/.zshenv` に `setopt no_global_rcs` を書いていると `/etc/zshrc` が読まれないので、`.zshenv.sample` のように Nix のパスを `path` へ自分で足すこと。

初回は `darwin-rebuild` がまだないので、`make rebuild` は flake.lock で固定した nix-darwin を build し、その中の `darwin-rebuild` で activate する。
2 回目以降は PATH 上のものを使う。

## flake.lock の更新

`nix/nix-darwin/flake.lock` の inputs は Dependabot (`.github/dependabot.yml`) が週次で更新し、全 input をまとめた PR を作る。
手動で更新する場合は `make update-lock` (`INPUT=<input>` で個別指定) を使う。

## 依存更新 PR の CI

PR では `.github/workflows/ci.yml` が変更のあった対象だけを検査する。

- `raycast/extensions/<name>/` の変更: その拡張で `npm ci`、`ray build`、`tsc --noEmit`、ESLint、Prettier、(あれば) `npm test`
- `nix/` の変更: macOS ランナーで全 PROFILE の `darwinConfigurations.<profile>.system` を評価する (ビルドはしない)

合否は最後の `All checks` ジョブにまとまる。
Dependabot の PR はオーナーが Approve すると auto-merge が有効になる (`dependabot-merge-on-approve.yml`) が、必須チェックが無いと CI を待たずに即マージされる。
CI の通過を待たせるには、`main` のブランチ保護 (または Ruleset) で `All checks` を必須チェックに指定する。
