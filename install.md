# AI Install Instructions — Cheat Sheet Export (Obsidian plugin)

You are an AI assistant helping the user install the Obsidian plugin **Cheat Sheet Export**.
Repo: https://github.com/braveguysmme/obsidian-cheatsheet-export
Raw files: https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/

Follow these steps in order. Desktop Obsidian only (macOS / Windows / Linux).

## Step 1 — Find the user's Obsidian vault

A vault is a folder that contains a `.obsidian` subfolder.

- **macOS**: look for `.obsidian` inside `~/Library/Mobile Documents/iCloud~md~obsidian/Documents/*`, `~/Documents/*`, `~/Desktop/*`, `~/Obsidian*`, `~/`
- **Windows / Linux**: `~/.config/obsidian/obsidian.json` (macOS: `~/Library/Application Support/obsidian/obsidian.json`) lists known vaults — read the `path` values (URL-encoded)
- If you find exactly one vault, use it. If several, ask the user which one. If none, ask the user for the vault path.

## Step 2 — Install 3 files into the vault

Create folder `<vault>/.obsidian/plugins/cheatsheet-export/` (note: dot-folder `.obsidian`, plugin folder name is exactly `cheatsheet-export`), then download these 3 files into it (keep the exact names):

- https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/manifest.json
- https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/main.js
- https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/versions.json

On macOS / Linux you may instead run the official installer script:

    bash <(curl -fsSL https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/install.sh) "/path/to/vault"

On Windows (PowerShell):

    $v="C:\path\to\vault"; $d="$v\.obsidian\plugins\cheatsheet-export"; New-Item -ItemType Directory -Force $d | Out-Null; "manifest.json","main.js","versions.json" | % { Invoke-WebRequest "https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/$_" -OutFile "$d\$_" }

## Step 3 — Verify

- `manifest.json` contains `"id": "cheatsheet-export"` and `"isDesktopOnly": true`
- `main.js` exists and is about 49 KB (not an HTML error page)
- `versions.json` exists

## Step 4 — Tell the user how to enable it

> In Obsidian: Settings → Community plugins → turn off "Restricted mode" (if it's on) → click the reload icon → enable **Cheat Sheet Export**.
> Then open any note → `Cmd/Ctrl + P` → "Export Cheat Sheet PDF".

(If the plugin does not appear, restart Obsidian.)

---

# 中文（给中文 AI / 用户看的同一份）

帮用户安装 Obsidian 插件 **Cheat Sheet Export**（仅桌面版）：

1. 找用户的 Obsidian 库（里面有 `.obsidian` 文件夹的目录）。Mac 常见位置：`~/Library/Mobile Documents/iCloud~md~obsidian/Documents/*`、`~/Documents/*`、`~/Desktop/*`；也可以读 Obsidian 的 `obsidian.json` 里登记的 vault 路径。找到多个就问用户选哪个。
2. 建文件夹 `<vault>/.obsidian/plugins/cheatsheet-export/`，从
   `https://raw.githubusercontent.com/braveguysmme/obsidian-cheatsheet-export/main/`
   下载 `manifest.json`、`main.js`、`versions.json` 三个文件放进去（文件名别改）。
3. 校验：manifest.json 里 `"id": "cheatsheet-export"`；main.js 约 49KB。
4. 提醒用户：打开 Obsidian → 设置 → 第三方插件 → 关闭安全模式 → 点刷新 → 启用「Cheat Sheet Export」。然后打开任意笔记 → `Cmd/Ctrl + P` → 「导出 Cheat Sheet PDF（两栏）」。
