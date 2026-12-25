# Cheat Sheet Export

Export Obsidian notes to a multi-column **cheat-sheet PDF**: original content untouched, layout only. Desktop only (macOS / Windows / Linux).

Turn a long note into a dense, readable, printable A4/A5 cheat sheet in one click — great for open-book exams, interview prep and quick-reference notes.

> Not yet in the Obsidian Community Plugins store (submission pending). Install now via the AI / one-liner / BRAT methods below.

### One link — hand it to your AI assistant

Give your AI assistant (Claude, ChatGPT, Cursor… anything that can touch your computer) this link and say "install this Obsidian plugin for me":

**https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/install.md**

Or one command in Terminal (macOS / Linux):

```bash
curl -fsSL https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/install.sh | bash
```

## Install

### A) AI prompt (manual copy)

Paste this prompt into an AI that can touch your computer (Claude Desktop, Claude Code, Cursor, etc.):

```
Please install the Obsidian plugin "Cheat Sheet Export" for me:
1. Find my Obsidian vault folder (the one containing a .obsidian directory). Ask me if unsure.
2. Create <vault>/.obsidian/plugins/cheatsheet-export/
3. Download these files from https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/ into that folder:
   manifest.json, main.js, versions.json
4. Tell me to open Obsidian -> Settings -> Community plugins -> turn off Restricted mode -> Reload -> enable "Cheat Sheet Export".
```

### B) One terminal command

macOS / Linux:

```bash
VAULT="/path/to/your/vault"; D="$VAULT/.obsidian/plugins/cheatsheet-export"; mkdir -p "$D" && for f in manifest.json main.js versions.json; do curl -fsSL "https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/$f" -o "$D/$f"; done && echo "Installed to: $D"
```

Windows PowerShell:

```powershell
$Vault="C:\path\to\your\vault"; $D="$Vault\.obsidian\plugins\cheatsheet-export"; New-Item -ItemType Directory -Force $D | Out-Null; "manifest.json","main.js","versions.json" | ForEach-Object { Invoke-WebRequest "https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/$_" -OutFile "$D\$_" }; "Installed to: $D"
```

Then in Obsidian: Settings -> Community plugins -> turn off Restricted mode -> reload -> enable **Cheat Sheet Export**.

### C) Via BRAT

Install the [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin, then add `braveguyisme/obsidian-cheatsheet-export`.

### D) Manual

Put the `cheatsheet-export` folder (or its 3 files: manifest.json, main.js, versions.json) into `<vault>/.obsidian/plugins/cheatsheet-export/`, reload, enable.

## Features

- **Columns & paper**: 2 columns by default (1–6 columns), A4/A5, portrait/landscape
- **Heading highlight** (on by default): H1–H4 as highlighted background / underline / left bar, 3 built-in palettes (Vivid default, Macaron, Morandi) + custom color picker
- **Fine-tuning with live preview**: font size 6–12pt (default 8pt), line height, page margins — all sliders
- **Themes**: Plain, Terminal, Academic
- **Page extras**: optional top title, header (note title / custom text), auto TOC, page break per heading, page numbers (on by default)
- **PDF niceties**: bookmarks / outline, syntax-highlighted code, MathML math
- **Workflow**: batch export a whole folder, export only the selection, right-click any `.md` file
- **Remembers your settings** between sessions
- All commands are hotkey-bindable in Settings → Hotkeys

## Usage

1. Open any note
2. `Cmd/Ctrl + P` → `Export Cheat Sheet PDF`
3. In the preview window tweak anything (theme, columns, paper, font size, line height, margins, highlight…)
4. Click **Export PDF…** (`Cmd/Ctrl + Enter`) and choose a folder and filename. Use **Save next to note** to save a PDF with the same name in the note's folder.

## Known limitations

- Desktop only
- Mermaid diagrams and embeds relying on Obsidian's internal renderer may not display fully
- Batch export uses the last saved settings, without preview
- Very small margins + header/page number may clip the header/footer

## License

MIT

---

# 中文说明

把 Obsidian 笔记一键导出为**多栏 A4/A5 Cheat Sheet PDF**：原文内容不变，只控制排版，适合开卷考试、面试八股、速查笔记。仅桌面版。

> 还没进 Obsidian 官方社区插件商店（申请审核中）。现在可以用下面的 AI / 命令 / BRAT 方式装。

### 一条链接：丢给自己的 AI 就能装

把下面这条链接发给能操作你电脑的 AI（Claude、ChatGPT、Cursor 等），说“帮我装这个 Obsidian 插件”：

**https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/install.md**

或者终端一条命令（macOS / Linux）：

```bash
curl -fsSL https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/install.sh | bash
```

## 安装

### 方式 A：AI 提示词（手动复制）

把下面这段丢给能操作你电脑的 AI（本对话里的 Claude 也可以）：

```
请帮我安装 Obsidian 插件 Cheat Sheet Export：
1. 找到我的 Obsidian 库目录（里面有个 .obsidian 文件夹的 vault）。不确定就问我。
2. 建文件夹 <vault>/.obsidian/plugins/cheatsheet-export/
3. 从 https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/ 下载这三个文件放进该文件夹：
   manifest.json、main.js、versions.json
4. 提醒我：打开 Obsidian → 设置 → 第三方插件 → 关闭安全模式 → 刷新 → 启用 "Cheat Sheet Export"。
```

### 方式 B：终端一条命令

macOS / Linux：

```bash
VAULT="/把这里换成你的库路径"; D="$VAULT/.obsidian/plugins/cheatsheet-export"; mkdir -p "$D" && for f in manifest.json main.js versions.json; do curl -fsSL "https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/$f" -o "$D/$f"; done && echo "装好了：$D"
```

Windows PowerShell：

```powershell
$Vault="C:\把这里换成你的库路径"; $D="$Vault\.obsidian\plugins\cheatsheet-export"; New-Item -ItemType Directory -Force $D | Out-Null; "manifest.json","main.js","versions.json" | ForEach-Object { Invoke-WebRequest "https://raw.githubusercontent.com/braveguyisme/obsidian-cheatsheet-export/main/$_" -OutFile "$D\$_" }; "装好了：$D"
```

然后 Obsidian → 设置 → 第三方插件 → 关闭安全模式 → 刷新 → 开启 **Cheat Sheet Export**。

### 方式 C：BRAT

在 Obsidian 里装 [BRAT](https://github.com/TfTHacker/obsidian42-brat) 插件后，添加 `braveguyisme/obsidian-cheatsheet-export`。

### 方式 D：手动

把 `cheatsheet-export` 文件夹（或 3 个文件 manifest.json、main.js、versions.json）放进 `<你的库>/.obsidian/plugins/cheatsheet-export/`，刷新启用。

## 功能

- **栏数与纸张**：默认 2 栏（可选 1–6 栏），A4/A5 竖横
- **标题高亮**（默认开）：H1–H4 背景色块 / 下划线 / 左侧色条；三套配色（明亮为默认、马卡龙、莫兰迪）+ 自定义取色器
- **字号 / 行距 / 页边距**：滑杆调节，预览即时生效（字号 6–12pt，默认 8pt）
- **主题**：素白、终端、学术
- **页面元素**：顶部标题、页眉（笔记标题 / 自定义）、自动目录、按标题分页、页码（默认开）
- **PDF 细节**：书签大纲、代码高亮、MathML 公式
- **效率功能**：批量导出文件夹、只导出选中内容、右键任意 md 导出；自动记住所有设置
- 所有命令都能在「设置 → 快捷键」里绑定快捷键

## 用法

打开笔记后，按 `Cmd/Ctrl + P` 选择「导出 Cheat Sheet PDF（两栏）」。在预览窗口点击「导出 PDF…」（`Cmd/Ctrl + Enter`），即可选择保存文件夹和文件名。点击「存到笔记旁」可在原笔记文件夹里生成同名 PDF。

## 已知限制

- 仅桌面版；Mermaid 等依赖 Obsidian 内部渲染的内容可能显示不全；批量导出用上次保存的设置、无预览；页边距很小又开页眉页码时可能裁切。

## 许可

MIT
