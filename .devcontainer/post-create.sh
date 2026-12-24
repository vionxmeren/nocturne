#!/usr/bin/env bash
set -euo pipefail

# Install command line tools used by the lint scripts and CI.
sudo apt-get update
sudo apt-get install -y --no-install-recommends yamllint shellcheck

arch="$(uname -m)"
case "${arch}" in
  x86_64)
    typos_asset="typos-v1.53.0-x86_64-unknown-linux-musl.tar.gz"
    actionlint_asset="actionlint_1.7.12_linux_amd64.tar.gz"
    lychee_asset="lychee-x86_64-unknown-linux-gnu.tar.gz"
    zizmor_asset="zizmor-x86_64-unknown-linux-gnu.tar.gz"
    ;;
  aarch64|arm64)
    typos_asset="typos-v1.53.0-aarch64-unknown-linux-musl.tar.gz"
    actionlint_asset="actionlint_1.7.12_linux_arm64.tar.gz"
    lychee_asset="lychee-aarch64-unknown-linux-gnu.tar.gz"
    zizmor_asset="zizmor-aarch64-unknown-linux-gnu.tar.gz"
    ;;
  *)
    echo "Unsupported architecture: ${arch}" >&2
    exit 1
    ;;
esac

install_binary() {
  local name="$1"
  local url="$2"
  local tmp_dir
  tmp_dir="$(mktemp -d)"
  curl -fsSL "${url}" | tar -xz -C "${tmp_dir}"
  sudo install -m 0755 "${tmp_dir}/${name}" "/usr/local/bin/${name}"
  rm -rf "${tmp_dir}"
}

install_binary typos "https://github.com/crate-ci/typos/releases/download/v1.53.0/${typos_asset}"
install_binary actionlint "https://github.com/rhysd/actionlint/releases/download/v1.7.12/${actionlint_asset}"
install_binary lychee "https://github.com/lycheeverse/lychee/releases/download/lychee-v0.24.2/${lychee_asset}"
install_binary zizmor "https://github.com/zizmorcore/zizmor/releases/download/v1.33.1/${zizmor_asset}"

npm ci
node scripts/install-hooks.mjs
