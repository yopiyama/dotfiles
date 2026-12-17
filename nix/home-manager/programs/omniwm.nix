{ ... }:

{
  # OmniWM (Niri/Hyprland 風のタイル型ウィンドウマネージャ)。
  # GUI アプリだが、アプリ内更新は「確認して通知するだけ」で自動インストールはせず、
  # 確認自体も settings.luau の general.updateChecksEnabled で止められるため nixpkgs 側で入れる
  # (CLAUDE.md「パッケージを nixpkgs で入れるか Homebrew で入れるか」の 3)。
  # 公式リリースの署名済み zip を bsdtar で展開する derivation なので Developer ID 署名が保たれ、
  # アクセシビリティ / 入力監視の許可は更新で store パスが変わっても引き継がれる。
  #
  # 設定 (settings.luau) は Settings ウィンドウからも書き換えるので、
  # programs.omniwm.settings (read-only な store へのリンク) は使わず、
  # scripts/link.sh でリポジトリの .config/omniwm/settings.luau へ symlink する。
  # OmniWM は symlink を保ったまま実体へ書き込む。
  programs.omniwm = {
    enable = true;

    # launchd agent でログイン時に起動する。上流の既定は KeepAlive = true だが、
    # それだとメニューから Quit してもすぐ再起動して止められないため切る。
    launchd.keepAlive = false;
  };
}
