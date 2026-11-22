# 0.1.0-alpha.5

- 资料库支持对 DOCX / XLSX / PPTX 原件**在线编辑并保存回库**（对齐「客户资料库」在线编辑体验）：主导航「资料库」页针对可编辑 kind 显示「在线编辑 / 保存到资料库 / 退出编辑」，保存后由资料库生成**不可变新修订**（`revision.number + 1`），刷新后仍可见。编辑器由 Office 插件经公开注册表贡献，资料库不 import 其内部实现。
- 公开契约新增：`LibraryAssetKind` 增 `xlsx`；`LibraryAppendRevisionInput`；编辑器桥 `LibraryEditorInput` / `LibraryEditorHandle`（含 `acknowledge?()`）/ `LibraryEditorMount` / `LibraryEditorRegistry`；`LibraryService.appendRevision(actor, input, signal?)`。写回沿用既有「修订不可变、只追加、乐观并发」模型：`operationId` 幂等（内容不符抛 `library/operation-conflict`）、`baseRevisionId` 必须等于当前修订（否则 `library/revision-conflict`），另有 `library/invalid-operation` / `library/file-size` / `library/quota-exceeded`。
- 新增 `xlsx` 资产类型与确定性转换：`converters.ts` 用 jszip 读 `sharedStrings.xml` 与 `xl/worksheets/sheetN.xml`，输出「工作表 N + Markdown 表格」检索文本，空白表抛 `library/invalid-xlsx`；`extensionKinds` 增 `.xlsx`，`defaultMediaTypes` 增 xlsx MIME。
- `appendRevision` 落盘采用临时目录 + 原子 rename 到 `objects/<assetId>/<revisionId>/`，写状态失败回滚目录；`remote/connection-api.ts` 新增 append-revision 端点（base64），客户端 `management.appendRevision` 配套。
- 修复主导航资料库面板编辑分支因 React 复用同一 `div` 导致预览命令式子节点残留：预览/编辑/草稿分支各加 `key` 强制重建。
- 公开契约兼容：既有导出与调用方签名不变，新增字段与接口均为可选/追加。

# 0.1.0-alpha.4

- 补全 `/api/workdsh-library` 的 `import` 分支：新增 `source`（白名单 `upload` / `task` / `created`）与 `sourceTaskId`（须为字符串）透传，使经 HTTP 接口导入的资料能按调用方声明归入「产出」（`sources: ['task']`）等视图。
- 回落行为：`source` 缺省或非白名单值一律回落默认 `upload`，`sourceTaskId` 非字符串则丢弃，不透传到业务层。
- 客户端 `importFile` 新增可选第三参 `origin?: { source?: 'upload' | 'task' | 'created'; sourceTaskId?: string }`；不传时行为与旧版逐字节等价。
- 公开契约未变（`LibraryImportInput` 本就含 `source` / `sourceTaskId`），服务端 `LibraryManager` 亦已消费这两个字段，本次只补转发层。
- 资料库面板内的普通上传仍不传 `origin`，落库 `source` 继续为 `upload`，UI 行为不变。
- 版本号说明：`0.1.0-alpha.3` 已是线上运行制品，故本增量重新定版为 `0.1.0-alpha.4`。

# 0.1.0-alpha.3

- 适配 DeepSeek Harness `0.1.7-alpha.1`（2026-09-25，并入本未发布增量，不单独 bump）：清除 `var(--dsw-*)` 硬编码 fallback 并改用官方语义变量（`LibraryPicker`、`LibrarySelectionChips` 与 `styles.ts`）。
- 合并上游 `0.1.6-alpha.2` 线：适配 DeepSeek Harness 0.1.6-alpha.2——当前会话改由 `SessionSummary.retainedBy.mainView` 推导；打开会话与资料引用跳转改用官方 `uiWorkspace.openSession`；右栏资料预览继续以官方 `sidebar.right.pane.tab` 注册。
- 版本号撞号修复：本线与上游线都发布过 `0.1.0-alpha.2`（内容不同），合并后重新定版为 `0.1.0-alpha.3`，下方两条 `alpha.2` 记录即合并前的两条线。
- 与 `workdsh-bundle@0.1.0-alpha.50` 需同批安装：组合包自 `0.1.0-alpha.48` 起不再登记「资料库」侧栏行。

# 0.1.0-alpha.2

- 资料库自持侧栏入口：客户端注册 `sidebar.panellist` 行（`id: workdsh-library`、`label: 资料库`、`order: 50`），与它自己的 `main` 面板同属一个插件。
- 修复「有入口、无页面」隐患：入口此前由组合包的工作台登记，只装组合包不装资料库时点击会抛 `layout.selectPanel: main panel "workdsh-library" is not registered`；现在插件缺席就没有入口。
- 与 `workdsh-bundle@0.1.0-alpha.48` 需同批安装：组合包已不再登记该行。

# 0.1.0-alpha.2（上游线同日版本）

- 适配 DeepSeek Harness 0.1.6-alpha.2：当前会话改由 `SessionSummary.retainedBy.mainView` 推导；打开会话与资料引用跳转改用官方 `uiWorkspace.openSession`；右栏资料预览继续以官方 `sidebar.right.pane.tab` 注册。

# 0.1.0-alpha.1

- 建立个人本地资料空间和持久目录树。
- 支持 MD、TXT、HTML、PDF、DOCX、PPTX 原件入库及确定性 Markdown 检索视图。
- 支持列表、关键词检索、读取原件、移动、重命名、递归删除与幂等导入。
- 增加对话资料选择器；新会话默认不选择资料，模型只可搜索和读取本次对话固定的修订。
- 增加 Markdown/TXT 草稿保存、并发冲突检查和用户明确发布新修订。
- 增加搜索过滤、最近资料与任务产物入口、目录移动和页面内“添加到当前任务”。
- 增加 PDF 原件预览、资料停用/恢复及停用后即时拒绝检索和读取。
- 增加真实 `.tgz` 安装、两次冷启动、卸载保留及重装恢复探针。

- 页面改为“一级导航 + 完整目录树 + 原内容工作区”，新建/导入收进目录菜单，文件操作收进行菜单。
- Office 插件通过公开预览注册表贡献 DOCX/PPTX 原件预览；Library 保持可独立安装。
- 搜索结果补充目录、类型、来源、修订、转换状态及命中位置。
- 转换元数据记录页、段落和幻灯片位置；DOCX 保留标题、列表、表格，PPTX 提取备注。
- 增加 5 GiB 聚合修订配额、冲突 operationId 拒绝和转换失败保留原件。
- 目录任务引用仅展开仍可读资料，并强制数量及总字节边界。

- 统一资料库的新建、重命名、删除、停用和移动弹框；Markdown 使用阅读排版，HTML 在隔离 iframe 中保留原始视觉和内联交互。
- 调整 Word 页面宽度、表格换行和 Office 工作区尺寸，减少窄列竖排与无效留白。
