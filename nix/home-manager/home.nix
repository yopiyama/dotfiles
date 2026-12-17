{ pkgs, username, herdrPackage, ... }:

{
  imports = [
    ./programs/agent-skills.nix
    ./programs/direnv.nix
    ./programs/gh.nix
    ./programs/ghostty.nix
    ./programs/git.nix
    ./programs/google-cloud-sdk.nix
    ./programs/herdr.nix
    ./programs/karabiner.nix
    ./programs/lazygit.nix
    ./programs/mise.nix
    ./programs/obsidian.nix
    ./programs/omniwm.nix
    ./programs/omp.nix
  ];

  home.stateVersion = "25.05";
  home.username = username;
  home.homeDirectory = "/Users/${username}";

  # GUI アプリ (Ghostty, Obsidian, OmniWM 等) を ~/Applications/Home Manager Apps/ に
  # 置く方式。stateVersion 25.05 の既定 linkApps は store への symlink で、Spotlight や
  # Raycast の Applications 検索に出てこない。copyApps は実体をコピーするので索引される
  # (stateVersion 25.11 以降の上流既定)。rebuild を実行するターミナルに
  # 「App Management (アプリケーションの管理)」権限が必要。
  targets.darwin.linkApps.enable = false;
  targets.darwin.copyApps.enable = true;

  # Brewfile の brew 行に対応するパッケージ
  # ghostty/mise/lazygit/gh は programs.* が自動で追加するのでここには書かない
  home.packages = with pkgs; [
    herdrPackage
    awscli2
    bat
    delta
    eza
    fd
    findutils
    fzf
    gawk
    ghq
    grpcurl
    gnused
    golangci-lint
    gotools # goimports (nvim の保存時に import を追加/削除する)
    hackgen-nf-font # 白源（Hack + 源柔ゴシック）。
    iproute2mac
    jq
    markdownlint-cli
    mergiraf
    neovim
    nerd-fonts.hack
    prettier
    ripgrep
    rtk
    ruff
    shellcheck
    terraform
    tree-sitter # nvim-treesitter (main ブランチ) がパーサのビルドに CLI を必要とする
    uv
    yamllint
    yq-go
    zsh
  ];
}
