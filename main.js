'use strict';

const obsidian = require('obsidian');
const { Plugin, Notice, MarkdownRenderer, MarkdownView, TFile } = obsidian;
const fs = require('fs');
const os = require('os');
const path = require('path');

const DEFAULT_SETTINGS = {
  pt: 8,
  theme: 'plain',        // plain | terminal | academic
  cols: 2,
  paper: 'a4-portrait',  // a4-portrait | a4-landscape | a5-portrait | a5-landscape
  header: 'none',        // none | title | custom
  headerText: '',
  breakMode: 'off',      // off | h1 | h12
  toc: false,
  openAfter: true,
  // v0.3 新增
  hlLevels: [1, 2, 3, 4], // 哪些级别标题高亮：1..4（默认全亮）
  hlStyle: 'bg',         // bg 背景色块 | ul 下划线 | bar 左侧色条
  hlColor: '#ffe066',    // 主色（明亮配色默认：亮黄）
  hlScheme: 'vivid',     // 配色方案：vivid 明亮（默认）| macaron 马卡龙 | morandi 莫兰迪
  lineHeight: 1.5,       // 1.2 ~ 2.0
  marginMM: 10,          // 页边距 4 ~ 20 mm
  docTitle: '',          // 顶部标题，留空不显示
  pageNum: true,         // 页脚页码
  v: 4,                  // 设置结构版本（升级迁移用）
};

const HL_SCHEMES = {
  macaron: { name: '马卡龙', colors: [
    { c: '#ffe9a8', n: '奶油黄' },
    { c: '#ffd8b8', n: '蜜桃橙' },
    { c: '#ffd1dc', n: '樱花粉' },
    { c: '#e4d6f5', n: '香芋紫' },
    { c: '#cfe1f5', n: '雾霾蓝' },
    { c: '#cdefd8', n: '薄荷绿' },
    { c: '#e3edc6', n: '抹茶' },
    { c: '#ede6da', n: '燕麦灰' },
  ] },
  morandi: { name: '莫兰迪', colors: [
    { c: '#d8c3b8', n: '奶茶' },
    { c: '#d6bfc4', n: '豆沙粉' },
    { c: '#c9bfd6', n: '灰紫' },
    { c: '#bfd0d8', n: '雾灰蓝' },
    { c: '#b8c7c0', n: '灰豆绿' },
    { c: '#c8cfb4', n: '橄榄灰' },
    { c: '#e0d3c3', n: '杏仁' },
    { c: '#c9c4b8', n: '燕麦灰' },
  ] },
  vivid: { name: '明亮', colors: [
    { c: '#ffe066', n: '亮黄' },
    { c: '#ffc078', n: '橘黄' },
    { c: '#ffa8a8', n: '珊瑚' },
    { c: '#b197fc', n: '丁香紫' },
    { c: '#74c0fc', n: '天蓝' },
    { c: '#8ce99a', n: '嫩绿' },
    { c: '#ffd43b', n: '明黄' },
    { c: '#f783ac', n: '玫粉' },
  ] },
};
const HL_SCHEME_KEYS = ['macaron', 'morandi', 'vivid'];

const THEMES = ['plain', 'terminal', 'academic'];
const HL_STYLES = ['bg', 'ul', 'bar'];
const PAPERS = ['a4-portrait', 'a4-landscape', 'a5-portrait', 'a5-landscape'];

function normalizeSettings(raw) {
  const out = Object.assign({}, DEFAULT_SETTINGS);
  out.hlLevels = DEFAULT_SETTINGS.hlLevels.slice();
  if (raw && typeof raw === 'object') {
    for (const k in out) {
      if (raw[k] !== undefined) out[k] = raw[k];
    }
  }
  if (!THEMES.includes(out.theme)) out.theme = 'plain';
  if (!HL_STYLES.includes(out.hlStyle)) out.hlStyle = 'bg';
  if (!HL_SCHEME_KEYS.includes(out.hlScheme)) out.hlScheme = 'vivid';
  if (!PAPERS.includes(out.paper)) out.paper = 'a4-portrait';
  if (!Array.isArray(out.hlLevels)) out.hlLevels = [1, 2, 3, 4];
  out.hlLevels = out.hlLevels.map(Number).filter((n) => n >= 1 && n <= 4);
  if (!raw || raw.v === undefined) out.hlLevels = [1, 2, 3, 4];  // v0.2/0.3 旧设置升级：默认全亮
  if (!raw || raw.v === undefined || raw.v < 4) {                // v0.4 -> v0.4.1：默认配色切到「明亮」
    out.hlScheme = 'vivid';
    if (!raw || !raw.hlColor || String(raw.hlColor).toLowerCase() === '#ffe9a8') out.hlColor = '#ffe066';
  }
  out.v = 4;
  out.cols = Math.min(6, Math.max(1, parseInt(out.cols, 10) || 2));
  out.pt = Math.min(12, Math.max(6, Number(out.pt) || 8));
  out.lineHeight = Math.min(2.0, Math.max(1.2, Number(out.lineHeight) || 1.5));
  out.marginMM = Math.min(20, Math.max(4, Number(out.marginMM) || 10));
  return out;
}

/* ---------------------------------------------------------------- helpers */

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// Obsidian 渲染出来的本地资源是 app://local/<path>，换成 file:// 让独立预览窗能加载
function localizeAppUrls(html) {
  try {
    return html.replace(/(src|href)="app:\/\/local\/([^"]*)"/g, function (m, attr, rest) {
      let p = decodeURIComponent(rest);
      if (p.charAt(0) !== '/') p = '/' + p;
      p = p.replace(/ /g, '%20').replace(/#/g, '%23').replace(/\?/g, '%3F');
      return attr + '="file://' + p + '"';
    });
  } catch (e) {
    return html;
  }
}

function getRemote() {
  try {
    const e = require('electron');
    if (e && e.remote) return e.remote;
  } catch (e) { /* ignore */ }
  try {
    return require('@electron/remote');
  } catch (e) { /* ignore */ }
  return null;
}

// 开头的自动目录（仅在用户勾选时显示，默认隐藏）
function buildTocHtml(holder) {
  const heads = holder.querySelectorAll('h1, h2, h3');
  if (!heads.length) return '';
  let items = '';
  heads.forEach(function (h, i) {
    const id = 'cs-h-' + i;
    h.id = id;
    const lv = h.tagName.toLowerCase();
    items += '<li class="cs-toc-' + lv + '"><a href="#' + id + '">' + escapeHtml(h.textContent.trim()) + '</a></li>';
  });
  return '<nav class="cs-toc"><div class="cs-toc-title">目录</div><ol>' + items + '</ol></nav>';
}

function buildDocTitleHtml(docTitle) {
  return '<div class="cs-doctitle" id="csDocTitle">' + escapeHtml(docTitle || '') + '</div>';
}

function round3(x) { return Math.round(x * 1000) / 1000; }

// 屏幕预览和打印用的页边距（英寸）。底部多留 6mm 给页码。
function buildMargins(marginMM) {
  const m = Math.min(20, Math.max(4, Number(marginMM) || 10));
  return {
    top: round3(m / 25.4),
    bottom: round3((m + 6) / 25.4),
    left: round3(m / 25.4),
    right: round3(m / 25.4),
  };
}

// 打印用的页眉/页脚模板：除了放文字，还用白底把整页四边（页边距区域）刷白。
// Chromium 打印时页边距区域默认不上色，PDF 里就是透明的；靠模板里的白条补上。
function buildChromeTemplates(marginMM, headerText, showFooter) {
  const m = Math.min(20, Math.max(4, Number(marginMM) || 10));
  const T = round3(m / 25.4) + 'in';
  const B = round3((m + 6) / 25.4) + 'in';
  const base = '<style>html,body{margin:0;padding:0;background:transparent;}</style>';
  const strip = (x) => '<div style="position:absolute;' + x + ';background:#fff;"></div>';
  const font = 'font-family:-apple-system,PingFang SC,Microsoft YaHei,sans-serif;font-size:9px;color:#8a8a8a;text-align:center;';
  let header = base
    + strip('left:0;top:0;width:100%;height:' + T)
    + strip('left:0;top:0;width:' + T + ';height:100%')
    + strip('right:0;top:0;width:' + T + ';height:100%');
  if (headerText) {
    header += '<div style="position:absolute;left:0;top:0;width:100%;height:' + T + ';' + font + 'line-height:' + T + ';">' + escapeHtml(headerText) + '</div>';
  }
  let footer = base + strip('left:0;bottom:0;width:100%;height:' + B);
  if (showFooter) {
    footer += '<div style="position:absolute;left:0;bottom:0;width:100%;height:' + B + ';' + font + 'line-height:' + B + ';"><span class="pageNumber"></span> / <span class="totalPages"></span></div>';
  }
  return { header: header, footer: footer };
}

function buildPrintOptions(settings, title) {
  const s = normalizeSettings(settings);
  const landscape = String(s.paper).indexOf('landscape') >= 0;
  const pageSize = String(s.paper).indexOf('a5') === 0 ? 'A5' : 'A4';
  let htxt = '';
  if (s.header === 'title') htxt = title || '';
  else if (s.header === 'custom') htxt = s.headerText || '';
  const tpl = buildChromeTemplates(s.marginMM, htxt, !!s.pageNum);
  return {
    pageSize: pageSize,
    landscape: landscape,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: tpl.header,
    footerTemplate: tpl.footer,
    margins: buildMargins(s.marginMM),
    generateDocumentOutline: true,
  };
}

// 把 PDF 每一页铺一层白色底：Chromium 打印时页边距区域不上色（PDF 里是透明的），
// Electron 又不打印页眉/页脚模板里的背景色，所以导出后直接改 PDF 内容流补一层白底。
function padPdfWhite(pdf) {
  try {
    var s = pdf.toString('latin1');
    var sx = s.lastIndexOf('startxref');
    if (sx < 0) return pdf;
    var m = /startxref\s+(\d+)/.exec(s.slice(sx));
    if (!m) return pdf;
    var xoff = parseInt(m[1], 10);
    if (s.slice(xoff, xoff + 4) !== 'xref') return pdf;
    var lines = s.slice(xoff).split('\n');
    var i = 1, offsets = {}, maxNum = 0;
    while (i < lines.length) {
      var ln = lines[i].trim();
      if (ln === '') { i++; continue; }
      if (ln.indexOf('trailer') === 0) break;
      var hdr = ln.split(/\s+/);
      if (hdr.length === 2 && /^\d+$/.test(hdr[0])) {
        var start = parseInt(hdr[0], 10), cnt = parseInt(hdr[1], 10);
        i++;
        for (var k = 0; k < cnt; k++) {
          var e = (lines[i + k] || '').trim().split(/\s+/);
          if (e[2] === 'n') { offsets[start + k] = parseInt(e[0], 10); if (start + k > maxNum) maxNum = start + k; }
        }
        i += cnt;
      } else i++;
    }
    var nums = Object.keys(offsets).map(Number).sort(function (a, b) { return a - b; });
    var objs = {};
    for (var n = 0; n < nums.length; n++) {
      var num = nums[n], off = offsets[num];
      var end = s.indexOf('endobj', off);
      var st = s.indexOf('stream', off);
      if (st > 0 && st < end) {
        var lm = /\/Length\s+(\d+)/.exec(s.slice(off, st));
        if (lm) {
          var ds = st + 6;
          if (s[ds] === '\r') ds++;
          if (s[ds] === '\n') ds++;
          end = s.indexOf('endobj', ds + parseInt(lm[1], 10));
        }
      }
      if (end < 0) return pdf;
      objs[num] = s.slice(off, end + 6);
    }
    var trM = /trailer\s*<<([\s\S]*?)>>\s*startxref/.exec(s.slice(xoff));
    if (!trM) return pdf;
    var rootM = /\/Root\s+(\d+\s+\d+\s+R)/.exec(trM[1]);
    var infoM = /\/Info\s+(\d+\s+\d+\s+R)/.exec(trM[1]);
    var next = maxNum + 1, newStreams = {}, pageCount = 0;
    for (var q = 0; q < nums.length; q++) {
      var pn = nums[q], txt = objs[pn];
      if (!/\/Type\s*\/Page\b/.test(txt) || /\/Type\s*\/Pages\b/.test(txt)) continue;
      var mb = /\/MediaBox\s*\[\s*([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s*\]/.exec(txt);
      if (!mb) continue;
      var W = parseFloat(mb[3]), H = parseFloat(mb[4]);
      var cSingle = /\/Contents\s+(\d+)\s+0\s+R/.exec(txt);
      var cArr = /\/Contents\s*\[([^\]]*)\]/.exec(txt);
      var content = 'q 1 1 1 rg 0 0 ' + W + ' ' + H + ' re f Q\n';
      var newNum = next++;
      newStreams[newNum] = newNum + ' 0 obj\n<</Length ' + content.length + '>>\nstream\n' + content + 'endstream\nendobj\n';
      if (cSingle) txt = txt.replace(cSingle[0], '/Contents [' + newNum + ' 0 R ' + cSingle[1] + ' 0 R]');
      else if (cArr) txt = txt.replace(cArr[0], '/Contents [' + newNum + ' 0 R ' + cArr[1].trim() + ']');
      else continue;
      objs[pn] = txt;
      pageCount++;
    }
    if (!pageCount) return pdf;
    var out = '%PDF-1.4\n';
    var newOffsets = {};
    function addObj(num2, text) { newOffsets[num2] = out.length; out += text; if (out.slice(-1) !== '\n') out += '\n'; }
    for (var a = 0; a < nums.length; a++) addObj(nums[a], objs[nums[a]]);
    for (var key in newStreams) addObj(Number(key), newStreams[key]);
    var size = next, xrefPos = out.length;
    out += 'xref\n0 ' + size + '\n0000000000 65535 f \n';
    for (var x = 1; x < size; x++) {
      if (newOffsets[x] !== undefined) {
        var o = String(newOffsets[x]);
        while (o.length < 10) o = '0' + o;
        out += o + ' 00000 n \n';
      } else out += '0000000000 65535 f \n';
    }
    out += 'trailer\n<</Size ' + size + (rootM ? '\n/Root ' + rootM[1] : '') + (infoM ? '\n/Info ' + infoM[1] : '') + '>>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    return Buffer.from(out, 'latin1');
  } catch (err) { return pdf; }
}

const FOOTER_TEMPLATE =
  '<div style="width:100%;font-size:9px;color:#8a8a8a;text-align:center;' +
  'font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif;">' +
  '<span class="pageNumber"></span> / <span class="totalPages"></span></div>';

/* ---------------------------------------------------------------- template */

const PREVIEW_CSS = `
:root {
  --fs: 8pt;
  --gap: 6.5mm;
  --lh: 1.5;
  --pad: 10mm;
  --hl: #ffe066;
  --hl2: color-mix(in srgb, var(--hl) 68%, white);
  --hl3: color-mix(in srgb, var(--hl) 42%, white);
  --hl4: color-mix(in srgb, var(--hl) 26%, white);
  --ink: #1c1c1c;
  --muted: #6b6b6b;
  --accent: #1f5fbf;
  --accent-soft: #ecf3fc;
  --code-bg: #f3f3ef;
  --line: #cfcfcf;
  --rule: #2f2f2f;
}
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; }
body {
  background: #e6e6e9;
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
}

/* ---------- toolbar ---------- */
.toolbar {
  position: sticky; top: 0; z-index: 50;
  display: flex; flex-direction: column;
  padding: 6px 14px 7px;
  background: #fbfbfc;
  border-bottom: 1px solid #d4d4d8;
  font-size: 13px;
  user-select: none;
}
.trow { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; width: 100%; }
.trow + .trow { border-top: 1px dashed #e1e1e5; margin-top: 5px; padding-top: 5px; }
.toolbar .brand { font-weight: 700; letter-spacing: .2px; }
.toolbar .group { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.toolbar .group label { color: #555; font-size: 12px; }
.toolbar .spacer { flex: 1; }
.toolbar .hint { color: #8a8a8a; font-size: 11.5px; white-space: nowrap; }
.toolbar select {
  border: 1px solid #c9c9cd; border-radius: 5px; padding: 3px 5px;
  font-size: 12.5px; background: #fff; color: #333;
}
.toolbar select:focus { outline: none; border-color: #888; }
.toolbar input[type="text"] {
  border: 1px solid #c9c9cd; border-radius: 5px; padding: 3px 6px;
  font-size: 12.5px; width: 118px;
}
.toolbar input[type="text"]:focus { outline: none; border-color: #888; }
.toolbar input[type="range"] { width: 96px; accent-color: #1c1c1c; }
.toolbar .fsval { min-width: 38px; font-variant-numeric: tabular-nums; color: #333; font-size: 12px; }
.toolbar .presets { display: inline-flex; gap: 3px; }
.toolbar .presets button {
  border: 1px solid #c9c9cd; background: #fff; color: #333;
  border-radius: 5px; padding: 1px 6px; font-size: 11.5px; cursor: pointer;
}
.toolbar .presets button:hover { background: #f0f0f2; }
.toolbar .chk { display: inline-flex; align-items: center; gap: 3px; font-size: 12.5px; color: #333; cursor: pointer; white-space: nowrap; }
.toolbar .lvl { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; color: #333; white-space: nowrap; }
.toolbar .lvl label { display: inline-flex; align-items: center; gap: 2px; cursor: pointer; }
.toolbar .swatches { display: inline-flex; align-items: center; gap: 4px; }
.toolbar .swatch {
  width: 16px; height: 16px; border-radius: 50%;
  border: 1px solid rgba(0,0,0,.18); cursor: pointer; padding: 0;
}
.toolbar .swatch.active { box-shadow: 0 0 0 2px #fbfbfc, 0 0 0 4px #1c1c1c; }
.toolbar input[type="color"] {
  width: 24px; height: 20px; padding: 0; border: 1px solid #c9c9cd;
  border-radius: 5px; background: #fff; cursor: pointer;
}
.toolbar button.primary {
  border: none; background: #1c1c1c; color: #fff;
  border-radius: 6px; padding: 6px 14px; font-size: 13px; cursor: pointer;
}
.toolbar button.primary:hover { background: #333; }
.toolbar button.ghost {
  border: 1px solid #c3c3c8; background: #fff; color: #333;
  border-radius: 6px; padding: 5px 10px; font-size: 12.5px; cursor: pointer;
}
.toolbar button.ghost:hover { background: #f0f0f2; }
#status { font-size: 12px; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #2c7a2c; }
#pageInfo { font-size: 12px; color: #666; white-space: nowrap; font-variant-numeric: tabular-nums; }

/* ---------- sheet ---------- */
.sheet {
  margin: 18px auto 48px;
  padding: var(--pad) var(--pad) calc(var(--pad) + 6mm);
  background: #fff;
  box-shadow: 0 2px 16px rgba(0,0,0,.16);
  font-size: var(--fs);
  line-height: var(--lh);
  column-count: 2;
  column-gap: var(--gap);
  column-rule: 0.6pt solid #dcdcdc;
  overflow-wrap: break-word;
}
.sheet.paper-a4-portrait { width: 210mm; min-height: 297mm; }
.sheet.paper-a4-landscape { width: 297mm; min-height: 210mm; }
.sheet.paper-a5-portrait { width: 148mm; min-height: 210mm; }
.sheet.paper-a5-landscape { width: 210mm; min-height: 148mm; }

.sheet > :first-child { margin-top: 0; }
.sheet h1 { font-size: 2.05em; line-height: 1.22; margin: .1em 0 .35em; letter-spacing: -0.01em; }
.sheet h2 { font-size: 1.42em; line-height: 1.25; margin: .85em 0 .35em; padding-bottom: .12em; border-bottom: 1.5px solid var(--rule); }
.sheet h3 { font-size: 1.2em; line-height: 1.3; margin: .65em 0 .3em; }
.sheet h4 { font-size: 1.05em; line-height: 1.35; margin: .55em 0 .25em; }
.sheet h5, .sheet h6 { font-size: 1em; margin: .5em 0 .2em; color: var(--muted); }
.sheet p { margin: .3em 0; }
.sheet ul, .sheet ol { margin: .25em 0 .45em; padding-left: 1.25em; }
.sheet li { margin: .08em 0; }
.sheet li > p { margin: .1em 0; }
.sheet ul ul, .sheet ol ol, .sheet ul ol, .sheet ol ul { margin: .05em 0 .1em; }
.sheet code {
  font-family: "SF Mono", Menlo, Consolas, "JetBrains Mono", "Cascadia Mono", monospace;
  font-size: .92em;
  background: var(--code-bg);
  padding: 0 .25em;
  border-radius: 2px;
}
.sheet pre {
  font-family: "SF Mono", Menlo, Consolas, "JetBrains Mono", "Cascadia Mono", monospace;
  font-size: .9em;
  line-height: 1.45;
  background: var(--code-bg);
  border-left: 2.5px solid #c9c9c4;
  border-radius: 2px;
  padding: .45em .6em;
  margin: .4em 0 .6em;
  white-space: pre-wrap;
  word-break: break-word;
}
.sheet pre code { background: none; padding: 0; font-size: 1em; }
.sheet blockquote {
  margin: .4em 0;
  padding: .1em .7em;
  border-left: 3px solid var(--accent);
  background: var(--accent-soft);
  color: #333;
}
.sheet blockquote p { margin: .25em 0; }
.sheet table { border-collapse: collapse; width: 100%; margin: .4em 0 .6em; font-size: .95em; }
.sheet th, .sheet td { border: 1px solid #c9c9cc; padding: .18em .5em; text-align: left; vertical-align: top; }
.sheet th { background: #efefec; font-weight: 600; }
.sheet hr { border: none; border-top: 1px solid var(--line); margin: .6em 0; }
.sheet img { max-width: 100%; height: auto; }
.sheet svg { max-width: 100%; height: auto; }
.sheet a { color: var(--accent); text-decoration: none; }
.sheet mark { background: #fff3a3; padding: 0 .1em; }

/* Obsidian 渲染产物：callout / 任务清单 */
.sheet .callout {
  border: 1px solid #dededa;
  border-left: 3px solid var(--accent);
  background: #fafaf7;
  border-radius: 3px;
  padding: .25em .55em;
  margin: .4em 0 .5em;
}
.sheet .callout-title { display: flex; gap: .3em; align-items: baseline; font-weight: 600; }
.sheet .callout-title-inner { font-weight: 600; }
.sheet .callout-icon { display: none; }
.sheet .callout-content > :first-child { margin-top: .1em; }
.sheet .callout-content > :last-child { margin-bottom: .1em; }
.sheet li.task-list-item { list-style: none; margin-left: -1.1em; }
.sheet input.task-list-item-checkbox { margin-right: .3em; vertical-align: baseline; }

/* 代码块语法高亮（Obsidian 渲染出的 token 类名） */
.sheet .token.comment, .sheet .token.prolog, .sheet .token.doctype, .sheet .token.cdata { color: #9a9a95; font-style: italic; }
.sheet .token.keyword, .sheet .token.atrule, .sheet .token.selector { color: #a626a4; }
.sheet .token.string, .sheet .token.char, .sheet .token.attr-value, .sheet .token.regex { color: #3f8f3f; }
.sheet .token.function, .sheet .token.function-variable { color: #3b6fd4; }
.sheet .token.number, .sheet .token.boolean, .sheet .token.constant, .sheet .token.variable { color: #986801; }
.sheet .token.operator, .sheet .token.punctuation { color: #555; }
.sheet .token.class-name, .sheet .token.builtin, .sheet .token.important { color: #c18401; }
.sheet .token.property, .sheet .token.tag, .sheet .token.attr-name { color: #c9504a; }

/* 数学公式：优先用 Chromium 原生 MathML 显示（KaTeX / MathJax 结构都兼容） */
.sheet .katex .katex-html { display: none; }
.sheet .katex .katex-mathml { position: static; clip: auto; width: auto; height: auto; overflow: visible; padding: 0; border: 0; }
.sheet mjx-container > :not(mjx-assistive-mml) { display: none !important; }
.sheet mjx-container mjx-assistive-mml { display: inline-block !important; }

/* 顶部自定义标题（留空不显示） */
.sheet .cs-doctitle { display: none; font-size: 1.9em; font-weight: 800; line-height: 1.2; margin: 0 0 .4em; letter-spacing: -.01em; break-after: avoid; }
.sheet.show-doctitle .cs-doctitle { display: block; }

/* 自动目录（勾选「目录」才显示） */
.sheet .cs-toc {
  display: none;
  border: 1px solid #d8d8d4;
  background: #fafaf7;
  border-radius: 3px;
  padding: .35em .6em .4em;
  margin: 0 0 .5em;
  font-size: .95em;
}
.sheet.show-toc .cs-toc { display: block; }
.sheet .cs-toc-title { font-weight: 700; margin-bottom: .1em; }
.sheet .cs-toc ol { list-style: none; margin: 0; padding: 0; }
.sheet .cs-toc li { margin: .05em 0; }
.sheet .cs-toc a { color: inherit; text-decoration: none; }
.sheet .cs-toc .cs-toc-h2 { padding-left: 1em; font-size: .96em; }
.sheet .cs-toc .cs-toc-h3 { padding-left: 2em; font-size: .92em; color: var(--muted); }

/* ---------- 标题高亮（按级别 + 样式 + 颜色，叠加在主题之上） ---------- */

/* 背景色块：各级标题都用同色系底色，H1 最实、逐级变淡，H4 也是底色高亮 */
.sheet.hl-bg.hl-1 h1 { background: var(--hl); display: block; width: fit-content; max-width: 100%; padding: .05em .35em; border-radius: 3px; }
.sheet.hl-bg.hl-2 h2 { border-bottom: none; background: linear-gradient(to top, var(--hl2) 46%, transparent 46%); display: block; width: fit-content; max-width: 100%; padding: 0 .2em; }
.sheet.hl-bg.hl-3 h3 { background: var(--hl3); display: block; width: fit-content; max-width: 100%; padding: 0 .3em; border-radius: 2px; }
.sheet.hl-bg.hl-4 h4 { background: var(--hl4); display: block; width: fit-content; max-width: 100%; padding: 0 .25em; border-radius: 2px; }

/* 下划线 */
.sheet.hl-ul.hl-1 h1 { background: linear-gradient(to top, var(--hl) 30%, transparent 30%); display: block; width: fit-content; max-width: 100%; padding: 0 .1em; }
.sheet.hl-ul.hl-2 h2 { border-bottom-color: var(--hl); border-bottom-width: 2.5px; }
.sheet.hl-ul.hl-3 h3 { border-bottom: 1.5px solid var(--hl2); display: block; width: fit-content; max-width: 100%; }
.sheet.hl-ul.hl-4 h4 { text-decoration: underline; text-decoration-color: var(--hl); text-decoration-thickness: 2px; text-underline-offset: 2px; }

/* 左侧色条 */
.sheet.hl-bar.hl-1 h1 { border-left: .42em solid var(--hl); padding-left: .32em; }
.sheet.hl-bar.hl-2 h2 { border-left: .4em solid var(--hl); border-bottom: none; padding-left: .32em; }
.sheet.hl-bar.hl-3 h3 { border-left: .36em solid var(--hl2); padding-left: .3em; }
.sheet.hl-bar.hl-4 h4 { border-left: .32em solid var(--hl3); padding-left: .28em; }

/* ---------- 版式主题（文字风格） ---------- */

/* 终端：全等宽 + 绿字标题 */
.sheet.theme-terminal { font-family: "SF Mono", Menlo, Consolas, "Cascadia Mono", "PingFang SC", monospace; }
.sheet.theme-terminal h1 { color: #0d6b3f; border-bottom: 2px solid #0d6b3f; padding-bottom: .12em; }
.sheet.theme-terminal h2 { color: #0d6b3f; border-bottom: 1.5px solid #0d6b3f; }
.sheet.theme-terminal h3, .sheet.theme-terminal h4 { color: #0d6b3f; }
.sheet.theme-terminal code { background: #eef4ef; }
.sheet.theme-terminal pre { background: #f0f5f1; border-left-color: #0d6b3f; }
.sheet.theme-terminal blockquote { border-left-color: #0d6b3f; background: #f0f5f1; }
.sheet.theme-terminal a { color: #0d6b3f; }
.sheet.theme-terminal th { background: #e3ede6; }

/* 学术：宋体 + 居中大标题 */
.sheet.theme-academic { font-family: "Songti SC", "STSong", "SimSun", Georgia, "Times New Roman", serif; }
.sheet.theme-academic h1 { font-size: 1.8em; text-align: center; margin-bottom: .5em; }
.sheet.theme-academic h2 { font-size: 1.3em; border-bottom: 1px solid #333; }
.sheet.theme-academic h3 { font-size: 1.12em; }
.sheet.theme-academic p { text-align: justify; }
.sheet.theme-academic blockquote { background: none; border-left: 2px solid #999; color: #444; }
.sheet.theme-academic code, .sheet.theme-academic pre { font-family: "SF Mono", Menlo, Consolas, monospace; }

/* 分页：屏幕用「另起栏」近似预览，打印时按「另起页」 */
.sheet.break-h1 h1:not(:first-child),
.sheet.break-h12 h1:not(:first-child),
.sheet.break-h12 h2:not(:first-child) { break-before: page; }
@media screen {
  .sheet.break-h1 h1:not(:first-child),
  .sheet.break-h12 h1:not(:first-child),
  .sheet.break-h12 h2:not(:first-child) { break-before: column; }
}

/* ---------- print ---------- */
@media print {
  html, body { background: #fff; }
  .toolbar { display: none !important; }
  .sheet {
    width: auto !important;
    min-height: 0 !important;
    margin: 0;
    padding: 0;
    box-shadow: none;
    column-fill: auto;
  }
  .sheet h1, .sheet h2, .sheet h3, .sheet h4, .sheet h5, .sheet h6 { break-after: avoid; }
  .sheet pre, .sheet table, .sheet blockquote, .sheet .callout, .sheet .cs-toc, .sheet img, .sheet svg { break-inside: avoid; }
  .sheet p, .sheet li { orphans: 2; widows: 2; }
}
`;

const PAGE_SCRIPT = `
(function () {
  var cfg = window.__CS__ || {};
  var DEFAULTS = {
    pt: 8, theme: 'plain', cols: 2, paper: 'a4-portrait',
    header: 'none', headerText: '', breakMode: 'off', toc: false, openAfter: true,
    hlLevels: [1, 2, 3, 4], hlStyle: 'bg', hlColor: '#ffe066', hlScheme: 'vivid', v: 4,
    lineHeight: 1.5, marginMM: 10, docTitle: '', pageNum: true
  };
  var state = {};
  for (var k in DEFAULTS) {
    state[k] = (cfg.settings && cfg.settings[k] !== undefined) ? cfg.settings[k] : DEFAULTS[k];
  }
  if (!Array.isArray(state.hlLevels)) state.hlLevels = [1, 2, 3, 4];
  if (state.hlStyle === 'text') state.hlStyle = 'bg';

  var root = document.documentElement;
  var sheet = document.getElementById('sheet');
  var statusEl = document.getElementById('status');
  var pageEl = document.getElementById('pageInfo');
  var slider = document.getElementById('fs');
  var fsVal = document.getElementById('fsVal');
  var selTheme = document.getElementById('selTheme');
  var selCols = document.getElementById('selCols');
  var selPaper = document.getElementById('selPaper');
  var selHeader = document.getElementById('selHeader');
  var headerText = document.getElementById('headerText');
  var selBreak = document.getElementById('selBreak');
  var chkToc = document.getElementById('chkToc');
  var chkOpen = document.getElementById('chkOpen');
  var chkPage = document.getElementById('chkPage');
  var selHlStyle = document.getElementById('selHlStyle');
  var selHlScheme = document.getElementById('selHlScheme');
  var hlColorPicker = document.getElementById('hlColorPicker');
  var swatchBtns = document.querySelectorAll('.swatch');
  var lvlBoxes = document.querySelectorAll('.lvlbox');
  var lhSlider = document.getElementById('lh');
  var lhVal = document.getElementById('lhVal');
  var mgSlider = document.getElementById('mg');
  var mgVal = document.getElementById('mgVal');
  var docTitleInput = document.getElementById('docTitle');
  var docTitleEl = document.getElementById('csDocTitle');

  function fmt(pt) { return (pt % 1 === 0 ? String(pt) : pt.toFixed(1)) + ' pt'; }
  function r3(x) { return Math.round(x * 1000) / 1000; }

  function setPt(pt) {
    var min = cfg.minPt || 6, max = cfg.maxPt || 12;
    pt = Math.round(pt * 2) / 2;
    if (pt < min) pt = min;
    if (pt > max) pt = max;
    state.pt = pt;
    root.style.setProperty('--fs', pt + 'pt');
    if (slider) slider.value = String(pt);
    if (fsVal) fsVal.textContent = fmt(pt);
  }

  function applyClasses() {
    var cls = ['sheet', 'theme-' + state.theme, 'paper-' + state.paper];
    if (state.breakMode && state.breakMode !== 'off') cls.push('break-' + state.breakMode);
    if (state.toc) cls.push('show-toc');
    if (state.docTitle && String(state.docTitle).trim()) cls.push('show-doctitle');
    var lvs = state.hlLevels || [];
    if (lvs.length) cls.push('hl-' + state.hlStyle);
    for (var n = 1; n <= 4; n++) {
      if (lvs.indexOf(n) >= 0) cls.push('hl-' + n);
    }
    sheet.className = cls.join(' ');
  }

  function applyCols() {
    var c = parseInt(state.cols, 10) || 2;
    if (c < 1) c = 1;
    if (c > 6) c = 6;
    state.cols = c;
    sheet.style.columnCount = String(c);
    sheet.style.columnRule = c > 1 ? '' : 'none';
    root.style.setProperty('--gap', c <= 2 ? '6.5mm' : (c <= 3 ? '5.5mm' : '4.5mm'));
  }

  function applyMetrics() {
    var lh = Math.min(2, Math.max(1.2, Number(state.lineHeight) || 1.5));
    state.lineHeight = lh;
    root.style.setProperty('--lh', String(lh));
    var mg = Math.min(20, Math.max(4, Number(state.marginMM) || 10));
    state.marginMM = mg;
    root.style.setProperty('--pad', mg + 'mm');
    root.style.setProperty('--hl', state.hlColor || '#ffe9a8');
  }

  function updatePageInfo() {
    if (!pageEl) return;
    var cs = getComputedStyle(sheet);
    var padT = parseFloat(cs.paddingTop) || 0;
    var padB = parseFloat(cs.paddingBottom) || 0;
    var ph = parseFloat(cs.minHeight) || 0;
    var content = sheet.scrollHeight - padT - padB;
    var per = ph - padT - padB;
    var n = per > 0 ? Math.max(1, Math.ceil(content / per - 0.02)) : 1;
    pageEl.textContent = '约 ' + n + ' 页';
  }

  function syncControls() {
    if (selTheme) selTheme.value = state.theme;
    if (selCols) selCols.value = String(state.cols);
    if (selPaper) selPaper.value = state.paper;
    if (selHeader) selHeader.value = state.header;
    if (headerText) {
      headerText.value = state.headerText || '';
      headerText.style.display = state.header === 'custom' ? '' : 'none';
    }
    if (selBreak) selBreak.value = state.breakMode;
    if (chkToc) chkToc.checked = !!state.toc;
    if (chkOpen) chkOpen.checked = !!state.openAfter;
    if (chkPage) chkPage.checked = !!state.pageNum;
    if (slider) slider.value = String(state.pt);
    if (fsVal) fsVal.textContent = fmt(state.pt);
    if (selHlStyle) selHlStyle.value = state.hlStyle;
    if (selHlScheme) selHlScheme.value = state.hlScheme;
    if (hlColorPicker) hlColorPicker.value = state.hlColor || '#ffe9a8';
    for (var i = 0; i < swatchBtns.length; i++) {
      var c = swatchBtns[i].getAttribute('data-color');
      var sc = swatchBtns[i].getAttribute('data-scheme');
      swatchBtns[i].hidden = (sc !== state.hlScheme);
      if ((c || '').toLowerCase() === String(state.hlColor || '').toLowerCase()) swatchBtns[i].classList.add('active');
      else swatchBtns[i].classList.remove('active');
    }
    for (var j = 0; j < lvlBoxes.length; j++) {
      var n = parseInt(lvlBoxes[j].getAttribute('data-level'), 10);
      lvlBoxes[j].checked = (state.hlLevels || []).indexOf(n) >= 0;
    }
    if (lhSlider) lhSlider.value = String(state.lineHeight);
    if (lhVal) lhVal.textContent = Number(state.lineHeight).toFixed(2);
    if (mgSlider) mgSlider.value = String(state.marginMM);
    if (mgVal) mgVal.textContent = state.marginMM + ' mm';
    if (docTitleInput) docTitleInput.value = state.docTitle || '';
    if (docTitleEl) docTitleEl.textContent = state.docTitle || '';
  }

  var saveTimer = null;
  function flushSave() {
    if (!cfg.settingsPath) return;
    try { require('fs').writeFileSync(cfg.settingsPath, JSON.stringify(state, null, 2), 'utf8'); } catch (e) {}
  }
  function saveSettings() {
    if (!cfg.settingsPath) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 250);
  }
  window.addEventListener('beforeunload', flushSave);

  function refresh() {
    setPt(state.pt);
    applyMetrics();
    applyClasses();
    applyCols();
    syncControls();
    requestAnimationFrame(updatePageInfo);
    saveSettings();
  }

  if (slider) slider.addEventListener('input', function () { state.pt = parseFloat(slider.value); refresh(); });
  var presetBtns = document.querySelectorAll('.presets button');
  for (var i = 0; i < presetBtns.length; i++) {
    presetBtns[i].addEventListener('click', function () {
      state.pt = parseFloat(this.getAttribute('data-pt'));
      refresh();
    });
  }
  if (selTheme) selTheme.addEventListener('change', function () { state.theme = selTheme.value; refresh(); });
  if (selCols) selCols.addEventListener('change', function () { state.cols = parseInt(selCols.value, 10) || 2; refresh(); });
  if (selPaper) selPaper.addEventListener('change', function () { state.paper = selPaper.value; refresh(); });
  if (selHeader) selHeader.addEventListener('change', function () { state.header = selHeader.value; refresh(); });
  if (headerText) headerText.addEventListener('input', function () { state.headerText = headerText.value; saveSettings(); });
  if (selBreak) selBreak.addEventListener('change', function () { state.breakMode = selBreak.value; refresh(); });
  if (chkToc) chkToc.addEventListener('change', function () { state.toc = chkToc.checked; refresh(); });
  if (chkOpen) chkOpen.addEventListener('change', function () { state.openAfter = chkOpen.checked; saveSettings(); });
  if (chkPage) chkPage.addEventListener('change', function () { state.pageNum = chkPage.checked; saveSettings(); });
  if (selHlStyle) selHlStyle.addEventListener('change', function () { state.hlStyle = selHlStyle.value; refresh(); });
  if (selHlScheme) selHlScheme.addEventListener('change', function () {
    state.hlScheme = selHlScheme.value;
    var sc = cfg.hlSchemes && cfg.hlSchemes[state.hlScheme];
    if (sc && sc.colors) {
      var cur = String(state.hlColor || '').toLowerCase();
      var has = false;
      for (var m = 0; m < sc.colors.length; m++) { if (sc.colors[m].c.toLowerCase() === cur) { has = true; break; } }
      if (!has) state.hlColor = sc.colors[0].c;
    }
    refresh();
  });
  if (hlColorPicker) hlColorPicker.addEventListener('input', function () { state.hlColor = hlColorPicker.value; refresh(); });
  for (var s2 = 0; s2 < swatchBtns.length; s2++) {
    swatchBtns[s2].addEventListener('click', function () {
      state.hlColor = this.getAttribute('data-color');
      refresh();
    });
  }
  for (var l2 = 0; l2 < lvlBoxes.length; l2++) {
    lvlBoxes[l2].addEventListener('change', function () {
      var arr = [];
      for (var q = 0; q < lvlBoxes.length; q++) {
        if (lvlBoxes[q].checked) arr.push(parseInt(lvlBoxes[q].getAttribute('data-level'), 10));
      }
      arr.sort(function (a, b) { return a - b; });
      state.hlLevels = arr;
      refresh();
    });
  }
  if (lhSlider) lhSlider.addEventListener('input', function () { state.lineHeight = parseFloat(lhSlider.value); refresh(); });
  if (mgSlider) mgSlider.addEventListener('input', function () { state.marginMM = parseFloat(mgSlider.value); refresh(); });
  if (docTitleInput) docTitleInput.addEventListener('input', function () {
    state.docTitle = docTitleInput.value;
    applyClasses();
    syncControls();
    requestAnimationFrame(updatePageInfo);
    saveSettings();
  });

  window.addEventListener('wheel', function (e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    var cur = parseFloat(getComputedStyle(root).getPropertyValue('--fs')) || 8;
    setPt(cur + (e.deltaY < 0 ? 0.5 : -0.5));
    refresh();
  }, { passive: false });

  function setStatus(text, kind) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.style.color = kind === false ? '#b3261e' : (kind === 'info' ? '#666' : '#2c7a2c');
    statusEl.title = text || '';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function getRemote() {
    try { var e = require('electron'); if (e && e.remote) return e.remote; } catch (err) {}
    try { return require('@electron/remote'); } catch (err) {}
    return null;
  }

  function buildMargins() {
    var m = Math.min(20, Math.max(4, Number(state.marginMM) || 10));
    return {
      top: r3(m / 25.4),
      bottom: r3((m + 6) / 25.4),
      left: r3(m / 25.4),
      right: r3(m / 25.4)
    };
  }

  function buildOpts() {
    var paper = state.paper || 'a4-portrait';
    var landscape = paper.indexOf('landscape') >= 0;
    var size = paper.indexOf('a5') === 0 ? 'A5' : 'A4';
    var htxt = '';
    if (state.header === 'title') htxt = cfg.title || '';
    else if (state.header === 'custom') htxt = state.headerText || '';
    var tpl = chromeTpl(state.marginMM, htxt, !!state.pageNum);
    return {
      pageSize: size,
      landscape: landscape,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: tpl.header,
      footerTemplate: tpl.footer,
      margins: buildMargins(),
      generateDocumentOutline: true
    };
  }

  function chromeTpl(marginMM, headerText, showFooter) {
    var m = Math.min(20, Math.max(4, Number(marginMM) || 10));
    var T = r3(m / 25.4) + 'in';
    var B = r3((m + 6) / 25.4) + 'in';
    var base = '<style>html,body{margin:0;padding:0;background:transparent;}</style>';
    var strip = function (x) { return '<div style="position:absolute;' + x + ';background:#fff;"></div>'; };
    var font = 'font-family:-apple-system,PingFang SC,Microsoft YaHei,sans-serif;font-size:9px;color:#8a8a8a;text-align:center;';
    var header = base
      + strip('left:0;top:0;width:100%;height:' + T)
      + strip('left:0;top:0;width:' + T + ';height:100%')
      + strip('right:0;top:0;width:' + T + ';height:100%');
    if (headerText) {
      header += '<div style="position:absolute;left:0;top:0;width:100%;height:' + T + ';' + font + 'line-height:' + T + ';">' + esc(headerText) + '</div>';
    }
    var footer = base + strip('left:0;bottom:0;width:100%;height:' + B);
    if (showFooter) {
      footer += '<div style="position:absolute;left:0;bottom:0;width:100%;height:' + B + ';' + font + 'line-height:' + B + ';"><span class="pageNumber"></span> / <span class="totalPages"></span></div>';
    }
    return { header: header, footer: footer };
  }

// 把 PDF 每一页铺一层白色底：Chromium 打印时页边距区域不上色（PDF 里是透明的），
// Electron 又不打印页眉/页脚模板里的背景色，所以导出后直接改 PDF 内容流补一层白底。
function padPdfWhite(pdf) {
  try {
    var s = pdf.toString('latin1');
    var sx = s.lastIndexOf('startxref');
    if (sx < 0) return pdf;
    var m = /startxref\\s+(\\d+)/.exec(s.slice(sx));
    if (!m) return pdf;
    var xoff = parseInt(m[1], 10);
    if (s.slice(xoff, xoff + 4) !== 'xref') return pdf;
    var lines = s.slice(xoff).split('\\n');
    var i = 1, offsets = {}, maxNum = 0;
    while (i < lines.length) {
      var ln = lines[i].trim();
      if (ln === '') { i++; continue; }
      if (ln.indexOf('trailer') === 0) break;
      var hdr = ln.split(/\\s+/);
      if (hdr.length === 2 && /^\\d+$/.test(hdr[0])) {
        var start = parseInt(hdr[0], 10), cnt = parseInt(hdr[1], 10);
        i++;
        for (var k = 0; k < cnt; k++) {
          var e = (lines[i + k] || '').trim().split(/\\s+/);
          if (e[2] === 'n') { offsets[start + k] = parseInt(e[0], 10); if (start + k > maxNum) maxNum = start + k; }
        }
        i += cnt;
      } else i++;
    }
    var nums = Object.keys(offsets).map(Number).sort(function (a, b) { return a - b; });
    var objs = {};
    for (var n = 0; n < nums.length; n++) {
      var num = nums[n], off = offsets[num];
      var end = s.indexOf('endobj', off);
      var st = s.indexOf('stream', off);
      if (st > 0 && st < end) {
        var lm = /\\/Length\\s+(\\d+)/.exec(s.slice(off, st));
        if (lm) {
          var ds = st + 6;
          if (s[ds] === '\\r') ds++;
          if (s[ds] === '\\n') ds++;
          end = s.indexOf('endobj', ds + parseInt(lm[1], 10));
        }
      }
      if (end < 0) return pdf;
      objs[num] = s.slice(off, end + 6);
    }
    var trM = /trailer\\s*<<([\\s\\S]*?)>>\\s*startxref/.exec(s.slice(xoff));
    if (!trM) return pdf;
    var rootM = /\\/Root\\s+(\\d+\\s+\\d+\\s+R)/.exec(trM[1]);
    var infoM = /\\/Info\\s+(\\d+\\s+\\d+\\s+R)/.exec(trM[1]);
    var next = maxNum + 1, newStreams = {}, pageCount = 0;
    for (var q = 0; q < nums.length; q++) {
      var pn = nums[q], txt = objs[pn];
      if (!/\\/Type\\s*\\/Page\\b/.test(txt) || /\\/Type\\s*\\/Pages\\b/.test(txt)) continue;
      var mb = /\\/MediaBox\\s*\\[\\s*([\\d.\\-]+)\\s+([\\d.\\-]+)\\s+([\\d.\\-]+)\\s+([\\d.\\-]+)\\s*\\]/.exec(txt);
      if (!mb) continue;
      var W = parseFloat(mb[3]), H = parseFloat(mb[4]);
      var cSingle = /\\/Contents\\s+(\\d+)\\s+0\\s+R/.exec(txt);
      var cArr = /\\/Contents\\s*\\[([^\\]]*)\\]/.exec(txt);
      var content = 'q 1 1 1 rg 0 0 ' + W + ' ' + H + ' re f Q\\n';
      var newNum = next++;
      newStreams[newNum] = newNum + ' 0 obj\\n<</Length ' + content.length + '>>\\nstream\\n' + content + 'endstream\\nendobj\\n';
      if (cSingle) txt = txt.replace(cSingle[0], '/Contents [' + newNum + ' 0 R ' + cSingle[1] + ' 0 R]');
      else if (cArr) txt = txt.replace(cArr[0], '/Contents [' + newNum + ' 0 R ' + cArr[1].trim() + ']');
      else continue;
      objs[pn] = txt;
      pageCount++;
    }
    if (!pageCount) return pdf;
    var out = '%PDF-1.4\\n';
    var newOffsets = {};
    function addObj(num2, text) { newOffsets[num2] = out.length; out += text; if (out.slice(-1) !== '\\n') out += '\\n'; }
    for (var a = 0; a < nums.length; a++) addObj(nums[a], objs[nums[a]]);
    for (var key in newStreams) addObj(Number(key), newStreams[key]);
    var size = next, xrefPos = out.length;
    out += 'xref\\n0 ' + size + '\\n0000000000 65535 f \\n';
    for (var x = 1; x < size; x++) {
      if (newOffsets[x] !== undefined) {
        var o = String(newOffsets[x]);
        while (o.length < 10) o = '0' + o;
        out += o + ' 00000 n \\n';
      } else out += '0000000000 65535 f \\n';
    }
    out += 'trailer\\n<</Size ' + size + (rootM ? '\\n/Root ' + rootM[1] : '') + (infoM ? '\\n/Info ' + infoM[1] : '') + '>>\\nstartxref\\n' + xrefPos + '\\n%%EOF\\n';
    return Buffer.from(out, 'latin1');
  } catch (err) { return pdf; }
}

  function doExport(saveAs) {
    var remote = getRemote();
    if (!remote) {
      setStatus('未找到导出接口，改用系统打印对话框', 'info');
      window.print();
      return;
    }
    var fs = require('fs');
    var win = remote.getCurrentWindow();
    flushSave();
    setStatus('正在生成 PDF…', 'info');
    win.webContents.printToPDF(buildOpts()).then(function (data) {
      data = padPdfWhite(data);
      var target = cfg.targetPath || '';
      if (!saveAs && target) {
        fs.writeFileSync(target, data);
        return target;
      }
      return remote.dialog.showSaveDialog(win, {
        title: '保存 Cheat Sheet PDF',
        defaultPath: target || 'cheatsheet.pdf',
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      }).then(function (res) {
        if (res.canceled || !res.filePath) return null;
        fs.writeFileSync(res.filePath, data);
        return res.filePath;
      });
    }).then(function (saved) {
      if (saved) {
        setStatus('已导出：' + saved);
        if (state.openAfter && remote.shell && remote.shell.openPath) {
          try { remote.shell.openPath(saved); } catch (e) {}
        }
      } else {
        setStatus('已取消', 'info');
      }
    }).catch(function (err) {
      setStatus('导出失败：' + (err && err.message ? err.message : err), false);
    });
  }

  window.addEventListener('keydown', function (e) {
    var mod = e.metaKey || e.ctrlKey;
    if (!mod) return;
    if (e.key === 'Enter') { e.preventDefault(); doExport(false); }
    else if (e.key === '=' || e.key === '+') { e.preventDefault(); setPt(state.pt + 0.5); refresh(); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); setPt(state.pt - 0.5); refresh(); }
  });

  var btnExport = document.getElementById('btnExport');
  var btnSaveAs = document.getElementById('btnSaveAs');
  if (btnExport) btnExport.addEventListener('click', function () { doExport(false); });
  if (btnSaveAs) btnSaveAs.addEventListener('click', function () { doExport(true); });

  refresh();
})();
`;

function computeSheetClass(s) {
  const cls = ['sheet', 'theme-' + s.theme, 'paper-' + s.paper];
  if (s.breakMode && s.breakMode !== 'off') cls.push('break-' + s.breakMode);
  if (s.toc) cls.push('show-toc');
  if (s.docTitle && String(s.docTitle).trim()) cls.push('show-doctitle');
  const lvs = s.hlLevels || [];
  if (lvs.length) cls.push('hl-' + s.hlStyle);
  [1, 2, 3, 4].forEach(function (n) { if (lvs.indexOf(n) >= 0) cls.push('hl-' + n); });
  return cls.join(' ');
}

function buildToolbarHtml(cfg) {
  const s = normalizeSettings(cfg.settings || {});
  const opt = (val, label, cur) =>
    '<option value="' + val + '"' + (String(val) === String(cur) ? ' selected' : '') + '>' + label + '</option>';
  let colsOpts = '';
  for (let i = 1; i <= 6; i++) colsOpts += opt(i, i + ' 栏', s.cols);

  let swatches = '';
  HL_SCHEME_KEYS.forEach(function (sk) {
    HL_SCHEMES[sk].colors.forEach(function (p) {
      const active = p.c.toLowerCase() === String(s.hlColor).toLowerCase() ? ' active' : '';
      const hidden = sk === s.hlScheme ? '' : ' hidden';
      swatches += '<button type="button" class="swatch' + active + '" data-scheme="' + sk + '" data-color="' + p.c + '" title="' + HL_SCHEMES[sk].name + '·' + p.n + '" style="background:' + p.c + '"' + hidden + '></button>';
    });
  });

  const lvlBoxes = [1, 2, 3, 4].map(function (n) {
    const ck = s.hlLevels.indexOf(n) >= 0 ? ' checked' : '';
    return '<label title="高亮 ' + n + ' 级标题"><input type="checkbox" class="lvlbox" data-level="' + n + '"' + ck + '>H' + n + '</label>';
  }).join('');

  const row1 = [
    '<span class="brand">Cheat Sheet</span>',
    '<span class="group"><label for="selTheme">主题</label><select id="selTheme">'
      + opt('plain', '素白', s.theme) + opt('terminal', '终端', s.theme) + opt('academic', '学术', s.theme)
      + '</select></span>',
    '<span class="group"><label for="selCols">栏数</label><select id="selCols">' + colsOpts + '</select></span>',
    '<span class="group"><label for="selPaper">纸张</label><select id="selPaper">'
      + opt('a4-portrait', 'A4 竖', s.paper) + opt('a4-landscape', 'A4 横', s.paper) + opt('a5-portrait', 'A5 竖', s.paper) + opt('a5-landscape', 'A5 横', s.paper)
      + '</select></span>',
    '<span class="group"><label for="fs">字号</label><input id="fs" type="range" min="' + cfg.minPt + '" max="' + cfg.maxPt + '" step="0.5" value="' + s.pt + '"><span id="fsVal" class="fsval">' + s.pt + ' pt</span>'
      + '<span class="presets"><button type="button" data-pt="7">7</button><button type="button" data-pt="8">8</button><button type="button" data-pt="9">9</button><button type="button" data-pt="10">10</button></span></span>',
    '<span class="group"><label for="lh">行距</label><input id="lh" type="range" min="1.2" max="2" step="0.05" value="' + s.lineHeight + '"><span id="lhVal" class="fsval">' + Number(s.lineHeight).toFixed(2) + '</span></span>',
    '<span class="group"><label for="mg">页边距</label><input id="mg" type="range" min="4" max="20" step="0.5" value="' + s.marginMM + '"><span id="mgVal" class="fsval" style="min-width:46px">' + s.marginMM + ' mm</span></span>',
    '<span class="spacer"></span>',
    '<span id="pageInfo"></span>',
    '<span class="hint">⌘/Ctrl + 滚轮缩放 · ⌘/Ctrl+Enter 导出</span>',
    '<span id="status"></span>',
    '<button type="button" class="ghost" id="btnSaveAs">另存为…</button>',
    '<button type="button" class="primary" id="btnExport">导出 PDF</button>',
  ].join('\n    ');

  const row2 = [
    '<span class="group"><label>标题高亮</label><span class="lvl">' + lvlBoxes + '</span></span>',
    '<span class="group"><select id="selHlStyle" title="高亮样式">'
      + opt('bg', '背景色块', s.hlStyle) + opt('ul', '下划线', s.hlStyle) + opt('bar', '左侧色条', s.hlStyle)
      + '</select><select id="selHlScheme" title="配色方案">'
      + opt('vivid', '明亮', s.hlScheme) + opt('macaron', '马卡龙', s.hlScheme) + opt('morandi', '莫兰迪', s.hlScheme)
      + '</select><span class="swatches">' + swatches + '</span>'
      + '<input type="color" id="hlColorPicker" value="' + s.hlColor + '" title="自定义高亮颜色"></span>',
    '<span class="group"><label for="docTitle">顶部标题</label><input id="docTitle" type="text" placeholder="留空则不显示" value="' + escapeHtml(s.docTitle || '') + '"></span>',
    '<span class="group"><label for="selHeader">页眉</label><select id="selHeader">'
      + opt('none', '无', s.header) + opt('title', '笔记标题', s.header) + opt('custom', '自定义', s.header)
      + '</select><input id="headerText" type="text" placeholder="页眉文字" value="' + escapeHtml(s.headerText || '') + '"></span>',
    '<span class="group"><label for="selBreak">分页</label><select id="selBreak">'
      + opt('off', '不分页', s.breakMode) + opt('h1', 'H1 另起页', s.breakMode) + opt('h12', 'H1、H2 另起页', s.breakMode)
      + '</select></span>',
    '<label class="chk"><input type="checkbox" id="chkPage"' + (s.pageNum ? ' checked' : '') + '>页码</label>',
    '<label class="chk"><input type="checkbox" id="chkToc"' + (s.toc ? ' checked' : '') + '>目录</label>',
    '<label class="chk"><input type="checkbox" id="chkOpen"' + (s.openAfter ? ' checked' : '') + '>导出后打开</label>',
  ].join('\n    ');

  return '<div class="toolbar">\n  <div class="trow">\n    ' + row1 + '\n  </div>\n  <div class="trow">\n    ' + row2 + '\n  </div>\n</div>';
}

function buildPreviewHtml(cfg, bodyHtml) {
  const cfg2 = Object.assign({}, cfg, { hlSchemes: HL_SCHEMES });
  const json = JSON.stringify(cfg2).replace(/</g, '\\u003c');
  const safeTitle = escapeHtml(cfg.title || 'Cheat Sheet');
  const s = normalizeSettings(cfg.settings || {});
  const sheetCls = computeSheetClass(s);
  const rootStyle = '--fs:' + s.pt + 'pt;--lh:' + s.lineHeight + ';--pad:' + s.marginMM + 'mm;--hl:' + s.hlColor + ';';
  return '<!DOCTYPE html>\n<html lang="zh-CN" style="' + rootStyle + '">\n<head>\n<meta charset="utf-8">\n'
    + '<title>' + safeTitle + ' — Cheat Sheet</title>\n'
    + '<style>' + PREVIEW_CSS + '</style>\n'
    + '</head>\n<body>\n'
    + buildToolbarHtml(cfg) + '\n'
    + '<div class="' + sheetCls + '" id="sheet">\n' + bodyHtml + '\n</div>\n'
    + '<script>\nwindow.__CS__ = ' + json + ';\n' + PAGE_SCRIPT + '\n</scr' + 'ipt>\n'
    + '</body>\n</html>\n';
}

/* ---------------------------------------------------------------- plugin */

class CheatSheetExportPlugin extends Plugin {
  async onload() {
    // 1) 预览窗口导出（当前笔记）
    this.addCommand({
      id: 'export-cheatsheet-pdf',
      name: '导出 Cheat Sheet PDF（两栏）',
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.file) return false;
        if (!checking) this.openPreview(view.file, view.getViewData()).catch(this.notifyError);
        return true;
      },
    });

    // 2) 只导出选中的段落（编辑视图里有选区时才可用）
    this.addCommand({
      id: 'export-cheatsheet-selection',
      name: '导出选中内容为 Cheat Sheet PDF',
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.file || !view.editor) return false;
        const sel = view.editor.getSelection();
        if (!sel || !sel.trim()) return false;
        if (!checking) this.openPreview(view.file, sel).catch(this.notifyError);
        return true;
      },
    });

    // 3) 批量导出：当前笔记所在文件夹里的所有 md
    this.addCommand({
      id: 'batch-export-cheatsheet-folder',
      name: '批量导出本文件夹（Cheat Sheet PDF）',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !file.parent) return false;
        if (!checking) this.batchExportFolder(file.parent).catch(this.notifyError);
        return true;
      },
    });

    this.addRibbonIcon('file-text', '导出 Cheat Sheet PDF（两栏）', () => {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (!view || !view.file) {
        new Notice('请先打开一篇 Markdown 笔记，再导出 Cheat Sheet');
        return;
      }
      this.openPreview(view.file, view.getViewData()).catch(this.notifyError);
    });

    // 文件管理器右键菜单：对任意 md 文件导出
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        if (file instanceof TFile && file.extension === 'md') {
          menu.addItem((item) => {
            item
              .setTitle('导出为 Cheat Sheet PDF')
              .setIcon('file-text')
              .onClick(() => {
                this.app.vault.cachedRead(file).then((md) => this.openPreview(file, md)).catch(this.notifyError);
              });
          });
        }
      })
    );
  }

  get notifyError() {
    return (err) => {
      console.error('[cheatsheet-export]', err);
      new Notice('Cheat Sheet 导出失败：' + (err && err.message ? err.message : String(err)));
    };
  }

  getVaultBasePath() {
    const adapter = this.app.vault.adapter;
    if (adapter && typeof adapter.getBasePath === 'function') return adapter.getBasePath();
    return null;
  }

  getSettingsPath() {
    const base = this.getVaultBasePath();
    if (!base) return null;
    const configDir = this.app.vault.configDir || '.obsidian';
    return path.join(base, configDir, 'plugins', this.manifest.id, 'settings.json');
  }

  loadSettings() {
    try {
      const sp = this.getSettingsPath();
      if (sp && fs.existsSync(sp)) {
        return normalizeSettings(JSON.parse(fs.readFileSync(sp, 'utf8')));
      }
    } catch (e) { /* ignore */ }
    return normalizeSettings(null);
  }

  pdfPathFor(file) {
    const base = this.getVaultBasePath();
    if (!base) return '';
    return path.join(base, file.path).replace(/\.md$/i, '') + '.pdf';
  }

  // 渲染 markdown → 拼出正文 HTML（顶部标题 + 目录 + 正文）
  async renderBody(file, md, settings) {
    const holder = document.createElement('div');
    await MarkdownRenderer.render(this.app, md, holder, file.path, this);
    const tocHtml = buildTocHtml(holder);
    let bodyHtml = localizeAppUrls(holder.innerHTML);
    bodyHtml = buildDocTitleHtml(settings.docTitle) + tocHtml + bodyHtml;
    return bodyHtml;
  }

  async openPreview(file, md) {
    if (!file) return;
    const settings = this.loadSettings();
    const bodyHtml = await this.renderBody(file, md, settings);

    const cfg = {
      title: file.basename,
      targetPath: this.pdfPathFor(file),
      settingsPath: this.getSettingsPath(),
      settings: settings,
      footer: FOOTER_TEMPLATE,
      margins: buildMargins(settings.marginMM),
      minPt: 6,
      maxPt: 12,
    };

    const html = buildPreviewHtml(cfg, bodyHtml);
    const tmp = path.join(os.tmpdir(), 'obsidian-cheatsheet-' + Date.now() + '.html');
    fs.writeFileSync(tmp, html, 'utf8');

    const remote = getRemote();
    if (!remote || !remote.BrowserWindow) {
      try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
      new Notice('当前环境无法创建预览窗口（仅支持 Obsidian 桌面版）。');
      return;
    }

    const win = new remote.BrowserWindow({
      width: 1040,
      height: 1020,
      minWidth: 760,
      minHeight: 600,
      title: 'Cheat Sheet 预览 — ' + file.basename,
      backgroundColor: '#e6e6e9',
      autoHideMenuBar: true,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        sandbox: false,
        spellcheck: false,
      },
    });
    win.on('closed', () => {
      try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
    });
    win.loadFile(tmp);
  }

  // 不开预览窗，按当前设置静默导出（批量用）
  async exportSilently(file, md) {
    const settings = this.loadSettings();
    const bodyHtml = await this.renderBody(file, md, settings);
    const cfg = {
      title: file.basename,
      targetPath: this.pdfPathFor(file),
      settingsPath: null,
      settings: settings,
      footer: FOOTER_TEMPLATE,
      margins: buildMargins(settings.marginMM),
      minPt: 6,
      maxPt: 12,
    };

    const target = this.pdfPathFor(file);
    if (!target) throw new Error('找不到库的本地路径');

    const html = buildPreviewHtml(cfg, bodyHtml);
    const tmp = path.join(os.tmpdir(), 'obsidian-cheatsheet-batch-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.html');
    fs.writeFileSync(tmp, html, 'utf8');

    const remote = getRemote();
    if (!remote || !remote.BrowserWindow) throw new Error('仅支持 Obsidian 桌面版');

    const win = new remote.BrowserWindow({
      show: false,
      width: 900,
      height: 1000,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    try {
      await new Promise((resolve, reject) => {
        win.webContents.once('did-finish-load', resolve);
        win.webContents.once('did-fail-load', (e, code, desc) => reject(new Error(desc || '页面加载失败')));
        win.loadFile(tmp);
      });
      await new Promise((r) => setTimeout(r, 250));
      const data = padPdfWhite(await win.webContents.printToPDF(buildPrintOptions(settings, file.basename)));
      fs.writeFileSync(target, data);
      return target;
    } finally {
      try { win.destroy(); } catch (e) { /* ignore */ }
      try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
    }
  }

  async batchExportFolder(folder) {
    const files = this.app.vault.getMarkdownFiles().filter((f) => f.parent === folder);
    if (!files.length) {
      new Notice('这个文件夹里没有 Markdown 笔记');
      return;
    }
    new Notice('Cheat Sheet 批量导出：共 ' + files.length + ' 篇，开始…');
    let ok = 0, fail = 0;
    for (const f of files) {
      try {
        const md = await this.app.vault.cachedRead(f);
        await this.exportSilently(f, md);
        ok++;
      } catch (e) {
        console.error('[cheatsheet-export] 批量导出失败：', f.path, e);
        fail++;
      }
    }
    new Notice('Cheat Sheet 批量导出完成：成功 ' + ok + ' 篇' + (fail ? '，失败 ' + fail + ' 篇' : ''));
  }
}

module.exports = CheatSheetExportPlugin;
module.exports.default = CheatSheetExportPlugin;
module.exports.__test = {
  buildPreviewHtml, localizeAppUrls, buildTocHtml, buildPrintOptions,
  normalizeSettings, computeSheetClass, buildMargins, HL_SCHEMES, HL_SCHEME_KEYS, DEFAULT_SETTINGS, padPdfWhite,
};
