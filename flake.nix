{
  description = "OMSHub Website development environment";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = nixpkgs.legacyPackages.${system};
        # package.json pins pnpm 10.28.0, while nixpkgs' pnpm_10 tracks a newer
        # 10.x. Matching the pinned version also keeps pnpm from downloading
        # the packageManager version into $HOME on first use.
        pnpm = pkgs.pnpm_10.override {
          version = "10.28.0";
          hash = "sha256-mwsE5ueZRVZpF/hBG7b2X9Lz4VkEJpBOhQDhrMSzNWE=";
        };
      in
      {
        devShells.default = pkgs.mkShell {
          buildInputs = [
            pkgs.nodejs_24 # Matches .nvmrc (Node 24)
            pnpm
          ];

          shellHook = ''
            echo "OMSHub Website dev environment loaded."
            echo "Node version: $(node --version)"
            echo "pnpm version: ${pnpm.version}"
          '';
        };
      }
    );
}
