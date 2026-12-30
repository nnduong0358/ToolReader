#!/bin/sh
set -eu
case "$(uname -m)" in
  x86_64) arch=amd64 ;;
  arm64) arch=arm64 ;;
  *) echo "ToolReader requires macOS x64 or ARM64." >&2; exit 1 ;;
esac
root=$(dirname "$0")
exec "$root/bin/toolreader-darwin-$arch"
