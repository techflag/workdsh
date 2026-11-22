## 0.1.0-alpha.13

为资料库提供在线编辑能力（未发布）。证据见 [library-alpha1](../../../docs/evidence/library-alpha1.md) 2026-11-22 节。

- 新增 sessionless `mountLibraryEditor(target, input): Promise<LibraryEditorHandle>`，按 kind 分派：`xlsx`→`mountSpreadsheetEditor`、`pptx`→`mountDrivePresentation`、`docx`→`mountDriveDocument`；未知 kind 显式抛错（如 `pdf` → 「资料库尚不支持在线编辑「pdf」原件。」），不再静默落到 docx 分支。
- `client.tsx` 经 `ctx.inject(['workdshLibraryEditors'])` + `ctx.effect` 注册 `['docx','pptx','xlsx']`（`--word-only` 仍只注册 `['docx']`），随插件生命周期自动撤销；Office 只产出字节，写入与授权由资料库负责。
- `mountDrivePresentation` 修复 pptx 保存竞态：把「记录已保存签名」的基线 promise 提取为 `baseline`，`save()` 首行 `await baseline`，刚挂载即保存不再误判为无改动。
- `mountSpreadsheetEditor` 容器补 `data-testid="office-spreadsheet"`，供编辑器探针定位。
- 保存契约不变：未编辑时 `save()` 返回 `undefined`、`acknowledge()` 推进已保存基线、`dispose()` 释放挂载资源。

## 0.1.0-alpha.12

修复网盘 DOCX 在线编辑只有正文、没有格式工具栏的问题（未发布）。证据见 [drive-plugin-alpha7](../../../docs/evidence/drive-plugin-alpha7.md) 8.13。

- 网盘 DOCX 编辑器（`mountDriveDocument`）改为 `工具栏 + 纸张滚动区` 布局：用 `createRoot` 挂载与实时编辑器同一个 `Toolbar`，字体/字号/颜色/高亮、段落样式、加粗斜体下划线删除线、对齐、行距、列表缩进、表格、插图、查找替换、撤销重做与缩放全部可用。
- 把工具栏状态读取与全部编辑命令从 `createDocumentModel` 抽成模块级共享实现（`readControls`、`createEditingCommands`、`DocumentControls`、`DocumentTableAction`、`EditingGuards`），实时编辑器与无会话编辑器执行同一份命令，不再各自维护一套。
- `Toolbar` 的 props 收窄为 `ToolbarModel`（命令 + `subscribe` + `getSnapshot`），并自带 `useSyncExternalStore` 订阅；网盘侧用轻量 store 在 `transaction`/`selectionUpdate` 后刷新光标格式状态。
- 保存契约不变：仍以 `documentDiff` 判脏、`pending`/`baseline` 两段基线配 `acknowledge()`；`dispose()` 额外卸载 React 工具栏并清空订阅。

## 0.1.0-alpha.11

修复 XLSX / PPTX / DOCX 网盘在线编辑在「保存后再退出编辑」时重复写回同内容（未发布）。证据见 [drive-plugin-alpha7](../../../docs/evidence/drive-plugin-alpha7.md) 第八节。

- 三个 sessionless 编辑器改为「已保存 / 待确认」两段基线：`save()` 只与已保存基线比较并在导出后记录待确认快照；新增 `acknowledge()`，仅在网盘写回成功后推进基线。
- XLSX：比较 `stateFromUniver` 结果与已保存状态，不再固定与挂载时的导入状态比较。
- DOCX：抽出 `toState(json)`，`documentDiff` 与 DOCX 导出共用同一份状态构造。
- PPTX：实测 `isDirty()` 在 `getContent()` 后不会复位，改用与实时编辑器一致的每页内容签名判断；解析完成后记录原始签名作为基线。

## 0.1.0-alpha.10

网盘 XLSX / PPTX 在线编辑写回（消费 `workdsh-contracts/drive` 编辑器桥，未发布）。证据见 [drive-plugin-alpha7](../../../docs/evidence/drive-plugin-alpha7.md) 第八节。

- 新增 `mountSpreadsheetEditor(target, input)`（`src/spreadsheet/DriveEditor.ts`）：`importSpreadsheet(bytes, name)` 解析网盘字节 → Univer 编辑 → `stateFromUniver` → `spreadsheetXlsx` 导出字节。每次保存都与**挂载时导入的原始状态**比较，而非推进内部基线——网盘不回报提交是否成功，推进基线会把失败重试误判成「没有修改」而丢数据。
- 新增 `mountDrivePresentation(target, input)`（`src/runtime.tsx`）：复用 `mountPptx` 原生编辑器，轮询 `getSlideCount()` 至就绪（15 s 超时），`isDirty() === false` 返回 `undefined`，否则用 `getContent()` 取导出字节。
- `mountDriveEditor` 改为按扩展名分派，原 DOCX 实现更名 `mountDriveDocument`；`client.tsx` 注册能力扩为 `['docx', 'xlsx', 'pptx']`（`--word-only` 制品仍只有 `['docx']`）。
- `build-office.mjs` 的 word-only stub 覆盖到 `spreadsheet/DriveEditor.js`，ExcelJS/Univer 不进入精简制品。
- 保真边界：XLSX 往返只保留单元格值与公式，格式、合并、图表、图片、批注在保存时按单元格重建工作簿而丢失；编辑器内新增格式类改动会被 `stateFromUniver` 拒绝并提示撤销。PPTX 由 `pptx-react-viewer` 自身序列化 OOXML。

## 0.1.0-alpha.9

网盘 DOCX 在线编辑（消费 `workdsh-contracts/drive` 的编辑器桥，未发布）。证据见 [drive-plugin-alpha7](../../../docs/evidence/drive-plugin-alpha7.md)。

- 新增 sessionless 编辑器 `mountDriveEditor(target, input)`：直接用 `importDocx(bytes, name)` 解析网盘下发的字节，本地补齐 `blockId`/`runId` 后交给 Tiptap；保存时用 `editorContent` + `documentDiff` 判断是否有改动，再用 `documentDocx(snapshot)` 导出 DOCX 字节返回，**不调用 Host RPC、不读写工作副本**。
- `client.tsx` 通过 `ctx.inject(['workdshDriveEditors'], …)` + `ctx.effect` 注册 `['docx']` 能力；未安装网盘时该注入不生效，与既有 `workdshLibraryPreview` 桥同一模式。写回与修订冲突由网盘执行，office 不持有网盘文件状态。
- 边界：只支持 DOCX；XLSX/PPTX 未提供编辑桥（导出器有，二进制导入侧未接线）。

## 0.1.0-alpha.8

- 适配 DeepSeek Harness `0.1.7-alpha.1`（2026-09-25，并入本未发布增量，不单独 bump）：官方原生预览已支持 XLSX/XLS/CSV/TSV，两处 `documentPreviews.register`（`workdsh-office`、`workdsh-office-csv`）声明 `priority: "builtin"` 退到 builtin 备选位，官方原生预览恒为 `candidates[0]`，WorkDSH 编辑器保留为「打开方式」下拉备选（编辑入口未丢）。
- 客户端样式改用 0.1.7 语义 token 词表：清除 `var(--dsw-*)` 硬编码 fallback；`live/style.ts` 的文档纸色（`.wd-office-paper` 及其正文、表格、图表、图片手柄）保留固定色值——`.docx` 在两种主题下都是白纸，不接语义 token。
- 退出证据：`probe:office:native` 14 条断言全 PASS、`probe:office:word-only` 4 PASS、`probe:office:live` 16 PASS、`test:office:content` 21/21、`test:office:csv` 2/2。
- 合并上游 `0.1.6-alpha.2` 线：适配 DeepSeek Harness 0.1.6-alpha.2，当前会话改为按 `SessionSummary.retainedBy.mainView` 推导。
- CSV 预览并入本线的按需产物：`CsvDocument` 从启动壳移入 `dist/office-runtime.js`，`sidebar.right.tab.document` 的 CSV 槽位改用统一的 `deferred` 包装按需取得组件，启动包继续只保留注册壳。
- `--word-only` 精简制品不注册 CSV 表格预览与对应侧栏 Tab，客户端注册范围与 `release-scope.json` 的 `docx` 声明一致；完整制品不受影响。
- 版本号撞号修复：本线与上游线都发布过 `0.1.0-alpha.6`（内容不同），上游另有 `0.1.0-alpha.7`，合并后重新定版为 `0.1.0-alpha.8`；下方 `alpha.6`/`alpha.7` 记录即合并前的两条线。

## 0.1.0-alpha.7（上游线）

- 适配 DeepSeek Harness 0.1.6-alpha.2：当前会话改为按 `SessionSummary.retainedBy.mainView` 推导；CSV 预览按官方 `DocumentContent` 新增的 `renderer` 变体显式收窄三种内容形态。
- `--word-only` 精简制品不再注册 CSV 表格预览与对应侧栏 Tab，客户端注册范围与 `release-scope.json` 的 `docx` 声明一致；完整制品不受影响。

## 0.1.0-alpha.6 — 2026-09-19（本线）

- 编辑器运行时拆成独立的按需产物 `dist/office-runtime.js`，由插件自己的 Web 路由托管：启动包只保留注册壳（65,204,471 B → 16,677 B），打开文档时才注入脚本并取得模块表导出。
- 旧内联编辑器页面改为按需产物 `dist/editor.html`，同样经该路由取用；URL 不带修订号，故用 ETag 重校验而不是 immutable 缓存。
- 声明 `modules` 客户端注入：懒加载经内核模块表取产物，缺该声明时页面只报 `cannot get property "modules" without inject`。

## 0.1.0-alpha.6（上游线，2026-09-17）

- CSV 文件在右侧文件 Tab 以只读表格打开：单元格网格线、表头与行号、冻结表头/行号列、数字右对齐、超长内容省略并悬停查看，长行不再溢出。
- 解析复用 PapaParse 5.7.0（MIT）的 RFC 4180 能力与分隔符识别；字节解码（UTF-8/GB18030/UTF-16 BOM）与 1500 行/120 列/24000 单元格显示上限为自有业务差异，超限时明确提示仅显示前缀。
- 官方“纯文本”渲染器仍作为回退保留；许可文本随构建自动收集（papaparse 不在缺文本清单）。

## 0.1.0-alpha.5 — 2026-09-15

- 支持从客户 PPTX 模板建立独立工作副本，保留母版、版式、主题、媒体与原文件。
- 修复长任务大文件分块导出和重复媒体膨胀，加入受控模板文字更新与风格预览。
- 原生 DOCX/PPTX/XLSX 隔离安装探针覆盖当前界面；首次安装优先缓存并只放行 `protobufjs` 构建。

## 长任务 PPT 修复（2026-09-14）

- 所有超过 96 KiB 的导出文件走分块官方 bash 写入，修复模板 PPTX 单命令参数过长；保留 SHA 校验、原子链接、目标冲突保护和失败不交付。
- 保存前从当前 PPTX 重新绑定已知临时媒体引用，避免 load 生成的新 blob URL 导致未修改背景被误判并反复打包；支持旧 Host 的已失效媒体句柄。

## Unreleased — PPTX template working copies

- Add `content_import_pptx` using the calling Session Harness filesystem and the existing Office ownership, audit, idempotency and live editor flow; retain original PPTX package and never overwrite the template.
- Add guarded `presentation.updateText` for template text boxes, preserving geometry and native metadata; full text replacement retains the first run style.
- Bound native imports and allow authorized human PPT saves up to 30 MiB without widening ordinary document or Agent edit limits.
- Render named DemiBold/Semibold faces at CSS weight 600 to avoid extra heavy CJK glyph painting; stored font/style remains unchanged.

## Current source candidate — HTML and PDF working copies

- Open self-contained HTML working copies before AI revision updates; sandbox the native preview and retain source/download bytes.
- Add PDF Chinese text and rectangle pages, AI page updates, manual text edits, real PDF.js preview, PDF download and native file delivery.
- Embed the licensed Noto Sans SC static font; no end-user Python, font download or system-font requirement for the PDF workflow.
- Existing arbitrary PDF import, OCR and image editing remain outside this slice. Published archives are unchanged.

## alpha.3 未发布：当前中文 PPT 编辑器集成

- 唯一 PPT 提供方：pptx-react-viewer 3.16.5 / pptx-viewer-core 3.14.3。
- 移除其他 PPT 编辑/预览实现及依赖；保留原生编辑、图表数据、同服务修订保存与中文工具栏。
- PPTX 文件 Tab 直接挂载；服务工作副本采用稳定页 ID。

## 0.1.0-alpha.3 — Unreleased PPT adapter work

- Add a private presentation model and atomic slide/element operations, native Konva10.5.0 canvas interactions and PptxGenJS4.0.1 editable text/image export. Both new components are MIT.
- This is a tested technical slice, not an installable real-time PPT feature yet. Host service, six tools, right-pane UI, text input and independent package lifecycle validation remain pending. PPT commands remain unavailable.
- Word development is paused; published alpha.2 remains unchanged.

## 0.1.0-alpha.2 — Word tables/images preview (2026-09-12)

- Reuse MIT Tiptap TableKit and Image extensions for table insertion, row/column editing, header rows, merge/split, column dragging and native image resize.
- Table/image entry points appear near the start of the compact native toolbar.
- AI tools and human editing use the same validated block model, CAS, receipts and human leases; table/image IDs map after a human commit.
- DOCX working copies retain supported merged tables, column widths, embedded PNG/JPEG images, sizes/alignment and existing text styles; original bytes remain available.
- Semantic comparison ignores DTO property order, preventing endless saving after Host validation.
- Model reads expose opaque image references; the existing content service resolves authorized source images and copies their original bytes into the target working copy. Document understanding stays with the model; no separate agent or reference module is added.
- PNG/JPEG up to512 KiB per image; 1 MiB batch, 2 MiB document, 50×50 grid/500 cells maximum. Nested tables, cell images, floating-layout fidelity, headers/footers and complete pagination remain unsupported.


## 0.1.0-alpha.1 — Word text preview (2026-09-12)

- Independent Harness Host/Client plugin with six shared content tools and a saved semantic document service.
- AI creates and opens the right-hand working copy immediately, then writes in visible committed batches.
- Native Tiptap editing with headings, text styles, lists, find/replace, undo/redo, zoom, autosave and reading follow.
- Download the latest saved working copy as DOCX; AI export uses the native Harness deliverable card.
- DOCX imports create a separate text editing copy, retain original bytes and provide original-layout preview.
- Native `/office` output chips and optional `@` working-copy references with explicit reference/target roles.
- All tool registrations are owned by the plugin lifecycle. Removal revokes menus, tools and previews; reinstallation retains saved documents. Missing-source draft references fail serialization rather than silently sending plain text.
- DOCX copy styling is isolated from surrounding code/file-preview typography. An external source update during editing cannot replace the active copy until editing ends.

- Word-only release packaging excludes experimental Univer/Excel/PPT adapters and their runtime dependencies; bundled dependency license texts are checked before packing.
- Frozen-revision exports have stable content-addressed paths. Retry after a lost write receipt verifies existing bytes; conflicting files are preserved, cancellation prevents delivery, and delivery-only failure exposes the saved path. Optional baseRevision rejects a changed document.

### Scope

Word text working copies only. Tables, images, headers/footers, embedded objects and complete Word pagination are outside the editable semantic model. Text-copy import flattens table paragraphs and clearly warns about unsupported features. Original files remain available. The other seven output types are selectable but their live adapters remain pending.

This is a development preview, not a complete Word replacement or an eight-editor release. Professional layout checks in Word/WPS, OS IME checks, cross-host export recovery and power-loss durability remain separate acceptance work.

## 2026-09-14 PPT 风格预览候选

增加通用/红色各四套真实标题封面预览；通过 Office 持久保存及官方原生提问选择。内置 PPT 不再将红色直接视为红金；具体模板/风格及快速交付跳过选择。卡片不直接提交答案，真实模型完整制作尚待验收。
