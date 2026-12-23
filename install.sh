#!/usr/bin/env bash
# Cheat Sheet Export - Obsidian plugin installer (macOS / Linux)
# Usage:  bash install.sh [/path/to/vault]
#         curl -fsSL https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/install.sh | bash -s -- /path/to/vault
set -euo pipefail

REPO="braveguysmme/obsidian-cheatsheet-export"
RAW="${CS_RAW:-https://raw.githubusercontent.com/${REPO}/main}"
PLUGIN_ID="cheatsheet-export"
FILES="manifest.json main.js versions.json"

find_vaults() {
  {
    if [ -d "$HOME/Library/Mobile Documents/iCloud~md~obsidian/Documents" ]; then
      find "$HOME/Library/Mobile Documents/iCloud~md~obsidian/Documents" -maxdepth 3 -type d -name .obsidian 2>/dev/null || true
    fi
    for d in "$HOME/Documents" "$HOME/Desktop" "$HOME/Obsidian" "$HOME/obsidian" "$HOME"; do
      if [ -d "$d" ]; then
        find "$d" -maxdepth 3 -type d -name .obsidian -not -path "*/Library/*" -not -path "*/.Trash/*" 2>/dev/null || true
      fi
    done
  } | sed 's|/\.obsidian$||' | sort -u
}

VAULT="${1:-${VAULT:-}}"

if [ -z "$VAULT" ]; then
  FOUND="$(find_vaults)"
  N="$(printf '%s\n' "$FOUND" | grep -c . || true)"
  if [ "$N" -eq 0 ]; then
    echo "没找到 Obsidian 库（含 .obsidian 文件夹的目录）。"
    echo "请手动指定：bash install.sh /path/to/your/vault"
    exit 1
  fi
  if [ "$N" -gt 1 ]; then
    echo "找到多个 Obsidian 库，请选一个，重新运行：bash install.sh <路径>"
    printf '%s\n' "$FOUND" | sed 's/^/  - /'
    exit 1
  fi
  VAULT="$FOUND"
fi

if [ ! -d "$VAULT/.obsidian" ]; then
  echo "错误：$VAULT 不是 Obsidian 库（没有 .obsidian 文件夹）"
  exit 1
fi

DEST="$VAULT/.obsidian/plugins/$PLUGIN_ID"
mkdir -p "$DEST"
for f in $FILES; do
  echo "下载 $f ..."
  curl -fsSL "$RAW/$f" -o "$DEST/$f"
done

echo ""
echo "已装到：$DEST"
echo "最后一步：打开 Obsidian → 设置 → 第三方插件 → 关闭安全模式 → 点刷新 → 启用 \"Cheat Sheet Export\""
