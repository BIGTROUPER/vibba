#!/bin/bash
# scripts/build-dist.sh
# Dereferences pnpm workspace symlinks before electron-builder runs,
# then restores them afterwards. This is required because electron-builder
# rejects files that resolve outside the app directory via symlinks.

set -e

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"

echo "→ Dereferencing workspace symlinks..."
for pkg in node_modules/@vibba/*; do
  if [ -L "$pkg" ]; then
    target=$(readlink "$pkg")
    resolved="$(cd "$(dirname "$pkg")" && cd "$target" && pwd)"
    echo "  Copying $pkg ← $resolved"
    rm "$pkg"
    cp -rL "$resolved" "$pkg"
  fi
done

echo "→ Patching yt-dlp-exec with standalone binary..."
# Patch root location
if [ -d "node_modules/yt-dlp-exec/bin" ]; then
  cp bin/yt-dlp node_modules/yt-dlp-exec/bin/yt-dlp
  chmod +x node_modules/yt-dlp-exec/bin/yt-dlp
fi
# Patch core-nested location (since it was dereferenced)
if [ -d "node_modules/@vibba/core/node_modules/yt-dlp-exec/bin" ]; then
  cp bin/yt-dlp node_modules/@vibba/core/node_modules/yt-dlp-exec/bin/yt-dlp
  chmod +x node_modules/@vibba/core/node_modules/yt-dlp-exec/bin/yt-dlp
fi

echo "→ Building app..."
npm run build

echo "→ Packaging with electron-builder..."
npx electron-builder --mac --publish never

echo "→ Restoring workspace symlinks..."
cd "$APP_DIR/../.."
pnpm install --frozen-lockfile 2>/dev/null || pnpm install

echo "✓ Done! Release artifacts are in apps/mac-player/release/"
