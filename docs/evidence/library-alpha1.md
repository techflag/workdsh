# 资料库 0.1.0-alpha.1 验收证据

日期：2026-09-16。模块：`workdsh-plugin-library`。范围：D06 / P1-06。

## 已验证闭环

- 五类真实字节样本（Markdown、TXT、文本 PDF、DOCX、PPTX）可导入指定目录；原件、不可变派生 Markdown、SHA-256、`conversion.json` 和位置元数据可复核。
- 目录树支持新建、导入、展开、重命名、移动、删除、目录内创建；原始内容在右侧工作区打开。DOCX/PPTX 通过可选 Office 插件公共预览注册器打开原件，资料库没有导入 Office 内部实现。
- 标题/正文搜索支持类型、来源、日期过滤，结果返回目录、固定修订、来源、转换状态及页/段/幻灯片位置。
- 新对话默认不引用资料；显式文件/目录选择固定修订，有数量及字节上限；停用即时阻断读取，目录选择会排除不可读子项。
- 草稿保留基线，expected revision 防止静默覆盖；发布前展示当前修订和草稿；并发发布冲突；发布产生不可变新修订。
- operationId 相同且输入相同返回既有结果，输入不同报冲突；配额、伪类型、损坏归档、压缩炸弹、路径逃逸和取消不会产生半条资产。转换器意外失败时保留原件并标记不可搜索。
- `library_search` 和 `library_read` 只读取本次任务显式选择的固定修订。真实 DeepSeek 模型已经完成 search → read → answer，结果见 `library-alpha1-real-model.json`。
- 独立 `.tgz` 经两次冷启动、卸载保留 `$DSH_HOME/library`、重新安装和资料恢复验证。

## 验证命令

```text
corepack pnpm --filter workdsh-plugin-library test
corepack pnpm build
corepack pnpm typecheck
corepack pnpm check:plan
corepack pnpm probe:library
corepack pnpm release:library:pack
```

`corepack pnpm check:acceptance P1` 仍报告其他 P1 模块的既有待办；资料库对应的 B03 已单独通过并绑定本证据。开发顺序表仍保持 D04 为当前步骤，因为 D05 的全项目依赖尚未结束，不能据此虚报整个 P1 完成。

## 发布物

发布候选位于 `.artifacts/library-release/`，包含 `workdsh-plugin-library-0.1.0-alpha.1.tgz`、`SHA256SUMS.txt` 和 `release-manifest.json`。本地个人空间、无扫描 PDF OCR、Office 原件预览需要可选 `workdsh-plugin-office`，均在 manifest/README 中说明。

资料库 0.1 不创建派生搜索索引：当前搜索直接读取不可变 `content.md`。因此不存在不可恢复的独立索引状态；未来加入索引时必须把它保持为可从修订重建的缓存。

## 2026-11-22：在线编辑 Word / 表格 / PPT 并保存回资料库（切片 L5 收口）

用户需求：「odoo 文档—客户资料库—盖章件中的 word、表格、ppt，可以在线编辑修改、保存。这个功能是否可以添加到这文档资料库中。」经确认**范围 = B（docx + xlsx + pptx 三件全对齐，含新增 xlsx 资产类型）**，**方式 = 直接改代码**（不另写计划文档）。此前资料库只有 DOCX/PPTX 只读原件预览，且缺「注册到资料库 + 写回语义 + xlsx 类型 + 主导航编辑入口」。本次把缺口补齐，形成「打开→编辑→保存到资料库→生成不可变新修订」的真机闭环；不新建第二套编辑器底座。

### 官方能力复用记录

| 字段 | 内容 |
| --- | --- |
| 任务与范围 | D06 / P1-06，资料库 0.1 切片 L5「修改审阅/Office 工作副本编辑」。本次可验收行为：在主导航「资料库」页内对 `docx`/`xlsx`/`pptx` 原件在线编辑，保存后由资料库生成不可变新修订（rev.number +1），刷新后仍可见；新增 `xlsx` 资产类型。 |
| 官方能力 | 文档：`docs/dsh-v0.2.2-rc.5/subsystems/slots.md`（Slot 增量贡献与 `ctx.slots.inject`）、`docs/dsh-v0.2.2-rc.5/cordis-api/service.md`（`ctx.provide`/`ctx.inject`）、`docs/dsh-v0.2.2-rc.5/cordis-api/registry.md`（注册表 + `ctx.effect` 撤销）、`docs/dsh-v0.2.2-rc.5/subsystems/office-kit.md`（Univer / ExcelJS / pptx-viewer-core 等编辑器底座）、`docs/dsh-v0.2.2-rc.5/cookbook/adding-a-remote-api.md`（自有 Remote 端点）。精确包版本 `@deepseek-ai/dsh@0.2.2-rc.5`（peer 锁定）。原生所有者：Harness 拥有 Session/Conversation/上传/持久日志与运行事实；Office 插件拥有编辑/预览工作副本。 |
| 复用选择 | **直接复用**：官方 Slot（资料库自持 `sidebar.panellist` + `main`）承载页面；`storage-domain` 持久化；官方 Remote transport 挂自有端点。**公开扩展**：contracts 新增客户端编辑器能力面 `LibraryEditorRegistry`（Office 按 kind 注册挂载，资料库不 import Office 内部）与业务写回 `LibraryService.appendRevision`；两插件经 `ctx.provide('workdshLibraryEditors')` / `ctx.inject` + `ctx.effect` 托管注册与撤销协作。**自有业务差异**：资料库拥有资产/修订/授权/冲突检测和字节写回；编辑器只产出字节。 |
| 自有边界 | 仅新增：`LibraryAssetKind` 增 `xlsx`、`LibraryAppendRevisionInput`、编辑器桥 `LibraryEditorInput`/`LibraryEditorHandle`/`LibraryEditorMount`/`LibraryEditorRegistry`；授权沿用既有 `ActorContext` 检查；并发沿用 `baseRevisionId === currentRevisionId` 乐观控制；UI 增「在线编辑/保存到资料库/退出编辑」按钮与挂载容器。仍归官方/Office 的事实：执行事实由 Harness 日志拥有，编辑工作副本由 Office 拥有，资料库只产出/写回字节。 |
| 证据与差异 | 见下「验证」。镜像与锁定版本一致（`0.2.2-rc.5`），无版本差异假设。未用私有实现或子模块。 |
| 验收 | 正例见下三条真机闭环；反例：未知 kind（`pdf`）抛 `资料库尚不支持在线编辑「pdf」原件。`、超 25 MiB 拒绝、并发 `library/revision-conflict`。命令与产物见下。尚未覆盖：只读账号拒绝、触屏真机、> 25 MiB 分支。 |

### 代码改动（19 文件 + 1 新增）

- 契约 [library.ts](file:///Users/apple/Documents/AI-luoji/workdsh/packages/contracts/src/library.ts)：`LibraryAssetKind` 增 `xlsx`；新增 `LibraryAppendRevisionInput`、`LibraryEditorInput`、`LibraryEditorHandle`、`LibraryEditorMount`、`LibraryEditorRegistry`、`LibraryService.appendRevision`。
- Office [runtime.tsx](file:///Users/apple/Documents/AI-luoji/workdsh/packages/plugins/office/src/runtime.tsx)：新增 `mountLibraryEditor(target, input)`，按 kind 分派 `xlsx→mountSpreadsheetEditor`、`pptx→mountDrivePresentation`、`docx→mountDriveDocument`，未知 kind 显式抛错。
- Office [client.tsx](file:///Users/apple/Documents/AI-luoji/workdsh/packages/plugins/office/src/client.tsx)：`ctx.inject(['workdshLibraryEditors'])` + `ctx.effect` 注册 `['docx','pptx','xlsx']`（`--word-only` 只注册 `['docx']`）。
- 资料库 [library-manager.ts](file:///Users/apple/Documents/AI-luoji/workdsh/packages/plugins/library/src/services/library-manager.ts)：新增 `appendRevision(actor, input, signal?)`——`operationId` 幂等、`baseRevisionId` 冲突检测、字节/配额上限、原子 rename 落 `objects/<assetId>/<revisionId>/`、`revision.number + 1`、写失败回滚；`extensionKinds` 增 `.xlsx`，`defaultMediaTypes` 增 xlsx MIME。
- 资料库 [converters.ts](file:///Users/apple/Documents/AI-luoji/workdsh/packages/plugins/library/src/services/converters.ts)：新增 `xlsx(bytes, signal)` 确定性转换（jszip 读 `sharedStrings`/`worksheets`，输出 Markdown 表格 + 工作表位置锚点），空表抛 `library/invalid-xlsx`。
- 资料库 [LibraryPanel.tsx](file:///Users/apple/Documents/AI-luoji/workdsh/packages/plugins/library/src/client/LibraryPanel.tsx)：主导航页新增在线编辑入口（`canEdit` 派生自注册表 `useSyncExternalStore`）、挂载 effect、保存/退出流程；`MAX_EDIT_BYTES = 25 MiB`；分支 `<div>` 加 `key` 避免 React 复用 DOM 造成命令式子节点残留。
- 其余：`connection-api.ts`（append-revision 转发，base64）、`management.ts`（`appendRevision`）、`preview-registry.ts`（`createLibraryEditorRegistry`）、`client.tsx`（`ctx.provide`）、`styles.ts`、`storage/domain.ts`、`runtime-loader.ts`、`spreadsheet/DriveEditor.ts`（`mountSpreadsheetEditor` 容器 `data-testid="office-spreadsheet"`）、`tests/library.test.mjs`、`scripts/probe-library-release.mjs`、新增 `scripts/probe-library-editor.mjs`、根 `package.json`（`probe:library:editor`）。

### 验证

- `corepack pnpm typecheck` 退出码 0；`corepack pnpm build` PASS；`corepack pnpm check:plan` PASS。
- `corepack pnpm --filter workdsh-plugin-library test` **7/7 通过**（含新增 xlsx 转换与 appendRevision 用例）。
- `corepack pnpm probe:library` PASS（真实 `.tgz` 安装 + 两次冷启动 + 卸载保留 + 重装恢复）。
- `corepack pnpm probe:library:editor` `passed=true`：三种分派挂载、未编辑 `save()` 返回 `null`、`dispose` 清空、`acknowledge()` 后不重复导出、docx 编辑后 `word/document.xml` 含新文字、`kind:"pdf"` 被拒、`pageErrors=[]`。
- 真机 UI 闭环（preview）：docx `before b5f22082… → after 5e51685c…`（number=2）、xlsx `before 6553eb77… → after 95e0dd02…`（number=2）、pptx 编辑后保存 `newRevisionCreated=true`（cleanSave 不新增修订）。产物：`.artifacts/library-ui-verify/{edit-save-result.json,xlsx-save-result.json,pptx-save-result.json}`、`.artifacts/library-editor-probe/result.json`。
