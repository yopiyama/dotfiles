{ lib, pkgs, ... }:

{
  # .config/mise/config.toml から移行
  programs.mise = {
    enable = true;
    # macOS の native-tls は TLS 1.2 までで、TLS 1.3 必須の sigstore に接続できず
    # attestation 検証が失敗する。2026.12.2 で修正済み (jdx/mise#16410) なので、
    # nixpkgs が追いつくまで rustls でビルドする。追いついたらこの package ごと削除する。
    package =
      if lib.versionAtLeast pkgs.mise.version "2026.12.2" then
        pkgs.mise
      else
        pkgs.mise.overrideAttrs {
          cargoBuildNoDefaultFeatures = true;
          cargoBuildFeatures = [ "rustls-native-roots" "vfox/vendored-lua" ];
          doCheck = false; # 手元でビルドするため時間短縮
        };
    globalConfig = {
      tools = {
        node = "lts";
        "npm:eslint_d" = "latest";
      };
    };
  };
}
