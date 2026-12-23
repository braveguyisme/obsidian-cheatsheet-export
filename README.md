# Cheat Sheet Export

Export Obsidian notes to a multi-column **cheat-sheet PDF**: original content untouched, layout only. Desktop only (macOS / Windows / Linux).

Turn a long note into a dense, readable, printable A4/A5 cheat sheet in one click — great for open-book exams, interview prep and quick-reference notes.

## Features

- **Columns & paper**: 2 columns by default (1–6 columns), A4/A5, portrait/landscape
- **Heading highlight** (on by default): H1–H4 as highlighted background / underline / left bar, 3 built-in palettes (Vivid, Macaron, Morandi) + custom color picker
- **Fine-tuning with live preview**: font size 6–12pt (default 8pt), line height, page margins — all sliders
- **Themes**: Plain, Terminal, Academic
- **Page extras**: optional top title, header (note title / custom text), auto TOC, page break per heading, page numbers (on by default)
- **PDF niceties**: bookmarks / outline, syntax-highlighted code, MathML math
- **Workflow**: batch export a whole folder, export only the selection, right-click any `.md` file
- **Remembers your settings** between sessions
- All commands are hotkey-bindable in Settings → Hotkeys

## Install (manual)

1. Download this repository (or the release zip) and copy the `cheatsheet-export` folder into `<your-vault>/.obsidian/plugins/`
2. Obsidian → Settings → Community plugins → turn off Restricted mode → Reload → enable **Cheat Sheet Export**

Or via [BRAT](https://github.com/TfTHacker/obsidian42-brat): add `__REPO__`.

## Usage

1. Open any note
2. `Cmd/Ctrl + P` → `Export Cheat Sheet PDF`
3. In the preview window tweak anything (theme, columns, paper, font size, line height, margins, highlight…)
4. Click **Export PDF** (`Cmd/Ctrl + Enter`) → the PDF is saved next to the note with the same name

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

## 功能

- **栏数与纸张**：默认 2 栏（可选 1–6 栏），A4/A5 竖横
- **标题高亮**（默认开）：H1–H4 背景色块 / 下划线 / 左侧色条；三套配色（明亮、马卡龙、莫兰迪）+ 自定义取色器
- **字号 / 行距 / 页边距**：滑杆调节，预览即时生效（字号 6–12pt，默认 8pt）
- **主题**：素白、终端、学术
- **页面元素**：顶部标题、页眉（笔记标题 / 自定义）、自动目录、按标题分页、页码（默认开）
- **PDF 细节**：书签大纲、代码高亮、MathML 公式
- **效率功能**：批量导出文件夹、只导出选中内容、右键任意 md 导出；自动记住所有设置
- 所有命令都能在「设置 → 快捷键」里绑定快捷键

## 安装

1. 把 `cheatsheet-export` 文件夹放进 `<你的库>/.obsidian/plugins/`
2. Obsidian → 设置 → 第三方插件 → 关闭安全模式 → 刷新 → 开启 **Cheat Sheet Export**

## 用法

打开笔记 → `Cmd/Ctrl + P` → 「导出 Cheat Sheet PDF（两栏）」→ 预览窗里调好 → 「导出 PDF」（`Cmd/Ctrl + Enter`），生成到笔记同目录同名 `.pdf`。

## 已知限制

- 仅桌面版；Mermaid 等依赖 Obsidian 内部渲染的内容可能显示不全；批量导出用上次保存的设置、无预览；页边距很小又开页眉页码时可能裁切。

## 许可

MIT
