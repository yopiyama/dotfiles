{ pkgs, ... }:

{
  # Obsidian.app 本体だけを Nix で管理する。vault 内の設定 (.obsidian/) とプラグインは
  # vault リポジトリの git で管理しているため、vaults は宣言しない。vaults を書くと
  # git 管理下のファイルが /nix/store への read-only symlink に置き換わる。
  #
  # このモジュールは ~/Library/Application Support/obsidian/obsidian.json に
  # updateDisabled = true を merge し、アプリ内の自動更新 (asar の差し替え) を止める。
  # これでインストーラー版とアプリ版が nixpkgs の版にそろい、更新は flake.lock で行う。
  programs.obsidian = {
    enable = true;

    # nixpkgs の bin/obsidian は GUI 本体のラッパーで、obsidian-cli は別名になっている。
    # 公式の CLI 登録 (/usr/local/bin/obsidian -> obsidian-cli) や Homebrew cask と同じく
    # `obsidian` を CLI にそろえる。obs.sh と .claude/settings.json の許可ルールが
    # `obsidian <subcommand>` を前提にしているため。GUI の起動は `open -a Obsidian` で行う。
    package = pkgs.obsidian.overrideAttrs (old: {
      postInstall = (old.postInstall or "") + ''
        rm $out/bin/obsidian
        makeWrapper $out/Applications/Obsidian.app/Contents/MacOS/obsidian-cli $out/bin/obsidian
      '';
    });

    # obsidian.json には生成値が上書き merge される。既定値 false のままだと
    # 既存の "cli": true が false に戻り、CLI が使えなくなる。
    cli.enable = true;
  };
}
