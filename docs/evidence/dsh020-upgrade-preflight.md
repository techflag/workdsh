> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# DSH 0.2.0-rc.2 升级预检（2026-09-30）

验证源码副本：`/tmp/workdsh-upgrade020-review-20260930`。正式工作区依赖、个人数据与 Docker r36 未修改。

- 副本 20 个 package.json 中官方 DSH 版本统一为 0.2.0-rc.2，Cordis 为 4.0.4；企业 Client 构建版本门禁仅在副本更新。
- 先构建 contracts、企业身份、协作、workbench 以解决干净副本的构建顺序依赖，随后根 `pnpm build` 和 enterprise-web 构建成功。复用功能源文件没有为新 DSH 修改业务实现。
- 第一次全新依赖解析触发 PPTX/EMF 导出不匹配；测试副本锁回当前锁文件中的 pptx-viewer-core 3.14.3、emf-converter 2.0.2 后完整构建通过。因此正式升级必须保留非 DSH 依赖版本，不应重新浮动解析整个依赖树。
- 安装使用 --ignore-scripts --no-optional；可选 LibreOffice 原生包因下载耗时未安装，此结果不是 Office 实际运行验收。
- 未执行历史个人数据迁移、真实模型调用、Docker A/B 完整操作隔离、管理员会话正文查看及 Desktop 打包验收；不能据此替换正式部署。
- 官方说明： https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.0-rc.1 与 rc.2；候选版本，不宣称稳定发布。
- 根 `pnpm typecheck` 通过；新 Cordis 下成员 Gateway RPC/WS 与精确 HTTP 路由生命周期测试 2/2 通过。这是代码及局部运行检查，不等于端到端隔离已验证。

## 第二阶段实际检查

- 新内核下企业身份提供方测试 25/25 通过（包含数据/凭据/登录/成员运行与路由），官方 Gateway Remote 事件探针确认成员仅收到自己的通知，通知投递重新校验登录。这不是浏览器 A/B 全链路验收。
- 通过官方 CLI 在临时 Profile 安装九个产品层与隔离诊断；新内核 Web 实际启动，专家 Host/本地身份/access/audit 读取默认对象，专家在页面尚未加载时创建并绑定真实 Session 成功。
- 原先 --no-optional 导致 Loader 缺少 require_builtin 原生依赖；仅在测试副本补装 node-addon-require-builtin-darwin-arm64@0.1.7 后启动成功。
- `probe-upgrade017.mjs` 运行至 Office 文档检查失败：候选数组首项为 workdsh-office，第二项为官方 @deepseek-ai/dsh-client-ui-sidebar-documentpreview/office；原断言要求官方候选优先。尚未确定是排序语义变化还是旧探针假设失效，不把它判为迁移数据损坏或已验证编辑故障。需要复核实际文件查看/编辑动作与当前基线。
- 探针失败后按 finally 关闭临时 Web 和浏览器。没有修改正式部署。
- 此次浏览器流程未走到后续资料库/项目/重启恢复验收；历史个人数据、管理员正文与真实浏览器 A/B 隔离仍未验证。不能宣布升级验收完成。

## 第三阶段：纠正探针并完成有限 Web 运行验收

- 0.1.7-rc.2 与 0.2.0-rc.2 的官方 documentpreview/lib/client.js SHA256 完全相同：d8d2b78c89febaef7f1188c7435d01e70693d73494b8f288f09c5c6dedbd7cc5。此前候选排序不应归因于新内核。
- 显式选择官方 DOCX 预览后，页面报告 Office previews are unavailable：测试环境缺少可选 Office 预览服务。此次 DOCX/PPTX/XLSX/XLS 预览与编辑仍未验收；运行探针限缩为 CSV/TSV，不把省略项计为通过。
- 修正测试副本中过期的项目提交 CSS 选择器为可访问按钮“创建项目任务”；补齐旧验收 Profile 漏装的连接器插件，解决 /api/workdsh-connectors 两条 404。未修改功能插件或上游代码。
- 最终临时 Profile 浏览器探针退出码 0、browserErrors=[]：CSV/TSV 查看、资料导入和项目引用、原生 Agent Loop 中项目/资料上下文（本地 fixture 模型）、点击引用查看真实内容、浅/深主题可读性、冷重启任务与精确资料修订恢复、重开任务结果及引用通过。
- 此为合成测试会话的重启恢复，不是用户旧历史会话迁移验收。仍缺真实个人快照迁移、企业浏览器 A/B 完整隔离、管理端正文与可选 Office 服务验收。Docker r36 保持不变。


### 独立企业 Docker 构建（2026-09-30）

已在升级副本生成闭合企业插件装配上下文 `/tmp/workdsh020-docker-validation`，目标镜像 `workdsh-enterprise-shared:upgrade020-validation`。未修改运行中的 19239 实例。第一次构建在 npm 依赖阶段遇到 `@deepseek-ai/libreoffice-kit@0.1.4` ETARGET；宿主直接查询官方 npm 源确认该版本存在。切换官方源并强制刷新元数据后重新构建。该步骤仅为部署准备，尚不代表新内核企业 A/B 浏览器隔离或管理员正文查看已通过。构建日志 `/tmp/workdsh020-docker-build.log`。


### 企业 Docker 独立验证结果（2026-09-30）

镜像构建成功：`workdsh-enterprise-shared:upgrade020-validation`，manifest list `sha256:b80acdd37e951a43c173353778bcb063f9b07eeb2da074698e05cc9307833e4c`。npm 官方源配合 prefer-online 修复缓存 ETARGET。测试网络 `workdsh-upgrade020-validation`；独立复制既有测试 SQLite 和成员文件卷，未挂载原卷写入，未修改 19239。复制前原 SQLite 目录没有 WAL/journal 文件；这不是在线数据库备份方案验证。模型凭据在测试环境替换为无效占位，未进行真实模型调用。

- 测试端口：用户 19339、管理 19340、DSH 19337、后端 TLS 19338。首次启动后端未就绪导致 DSH 激活失败，后端就绪后重启恢复；入口监听端口跟随 public origin，已修正宿主端口映射。
- HTTP 诊断通过：A/B 登录、独立会话创建/查询/列表、互相 projections 为 null、跨账号 page/rename/prompt/cancel/fork 共 10 项拒绝、本人 rename、退出 A 后 B 仍可用。日志 `/tmp/workdsh020-rest-diagnostic.log`。诊断脚本明确跳过实时错误断言，不能视为完整浏览器验收通过。
- 管理端浏览器通过：登录、成员会话列表、只读正文抽屉及 `session.content.viewed` 审计。读取恢复的测试数据，没有验证新内核生成的真实模型聊天正文。日志 `/tmp/workdsh020-admin-sessions.log`，截图 `/tmp/workdsh020-admin-sessions.png`。
- 完整浏览器验收未通过：`/api/remote.mux` WebSocket 握手连接关闭；用户入口观测上游 ECONNRESET。日志 `/tmp/workdsh020-session-authorization.log`。同配置换回旧 r36 镜像也复现，日志 `/tmp/workdsh020-baseline-control.log`，因此不能判定为 0.2 升级回归。待定位原生 Gateway 运行时路由注册及注入上下文。
- 诊断期间只在独立容器暂时增加自有适配层日志/试验改动；没有修改官方代码、原仓库业务代码或原部署。试验没有解决问题，已撤销，不能采纳为正式修复。

结论：镜像可构建，企业 HTTP 数据授权与管理端现有正文浏览通过；完整实时浏览器兼容仍不通过。不得升级 19239 或宣称整体升级完成。


### 实时连接真实浏览器对照与修复（后续结论）

真实浏览器以 A/B 分别登录 19239 与 19339，界面/设置按钮/身份接口可用，但修复前均无 101 握手，12 秒内各发生约 7 次 socketerror。结果不能归因于新内核或测试端口；当前部署本身也存在问题。

根因：企业 `member-gateway-routes.ts` 的 WebServer facade 使用 Object.defineProperties 定义方法，遗漏 configurable 时默认 false。官方 Cordis 服务追踪会包装方法函数，触发 Proxy invariant TypeError（registerUpgrade 非配置、只读数据属性返回值不一致），原生 Gateway 的 mux 路由注册失败。此前 exporter 未输出该运行时错误，所以仅看启动日志遗漏问题。添加临时自有插件 logger exporter 后取得明确错误。不是协作业务或官方 WS 协议实现问题。

修复仅在企业身份 provider 为 register/registerUpgrade/registerFallback 设置 configurable:true；方法仍只走成员鉴权与路由分发，未修改上游、授权规则或个人 Profile。不采纳此前猜测的 Remote get/服务扩展改动。临时诊断和 fixture 在独立容器验证结束后均撤除，恢复干净构建镜像。

验证：
- 现有 DSH 0.1.7-rc.2 已打包为 r37 `workdsh-enterprise-shared:candidate-20260930-realtime-r37`，manifest list `sha256:606ccac01daa60ff766057ca8eed3a2a8eed5c92a10c09edb3d9d54ef2dc81fd`；沿用原卷/env/network，仅更新当前 19239 所用 DSH 镜像，未升级内核。
- 新内核干净镜像 `workdsh-enterprise-shared:upgrade020-realtime-validation`，manifest list `sha256:29df5455758c15764b68c540c025e913bdaec3c61ab2bf1ea2c2fbf9d1e1b78a`，留在独立 19339。
- 两个地址 A/B 各有 WS 101 握手、实时数据帧、零 socketerror/页面异常。可重复无模型检查脚本 `/Users/techflag/project/workdsh-admin/scripts/probe-shared-docker-realtime.mjs`；日志 `/tmp/workdsh-realtime-final.log`。
- r37 与新内核的完整会话授权浏览器检查均通过（不是跳过实时错误的 HTTP 诊断）：本人创建/读取/列表/改名，跨成员 projections 不可见，page/rename/prompt/cancel/fork 10 项拒绝，A 退出不影响 B。日志 `/tmp/workdsh-r37-authorization.log`、`/tmp/workdsh020-session-authorization.log`。
- 独立环境临时固定 LLM 回复：浏览器点击原生 New session、原生输入框 Send message，真实 Agent Loop 产出回复，官方 WS 携带 assistant-stream 与持久 assistant/message，页面不刷新即显示；A/B 各自回复与实时帧，另一方帧不含本方测试标记；刷新后重新打开自己的正文。原生 UI 会预创建草稿，所以不以发送后新增 session 数量判定失败，改从原生 projection 帧取得 sessionId 并核对跨账号不可读。没有真实付费模型调用。结果 `/tmp/workdsh-realtime-conversation-result.json`；日志 `/tmp/workdsh-realtime-conversation.log`；截图 `/tmp/workdsh-realtime-chat-0.png`、`/tmp/workdsh-realtime-chat-1.png`。
- 干净新镜像管理员列表、正文抽屉和查看审计仍通过。
- 新旧身份测试最终均 25/25，当前版 provider build/typecheck 通过。新增的浅层 tracing 单测不能稳定复现完整装配问题，未保留或将其作为根因回归证据；以真实浏览器 WS 断言作为回归检查。

实时连接问题已修复。整体新内核升级仍未宣布完成：Office 可选运行服务、真实个人历史迁移、其他插件激活诊断（临时日志存在 loader 注入诊断）仍需按有限升级范围判断。

### 2026-10-01 旧个人预览数据恢复副本对照
- 数据来源为 `.test-runtime/preview`（实际已有的个人预览数据），另复制 `~/.agents` 技能目录；未修改原存储、原 Profile 或 Desktop。不是全新合成会话探针。
- 排除可重建 session projection cache、Office 文档缓存、cost-meter、旧 Team runs、审计及项目依赖缓存；本轮不验收这些排除项。原目录含大量缓存，整目录复制尝试中止后改为有限复制。
- 对恢复副本分别启动 0.1.7-rc.2 与 0.2.0-rc.2：163 个历史会话 ID 完全一致，逐条读取正文投影均为 161 成功、2 失败，失败对象哈希及错误相同（gateway/internal，Session projection read failed）。这两个为基线已有问题，不能计为升级新增回归，也不能宣称全部历史正文通过。
- 专家列表与资料库列表返回值 SHA256 一致；资料库顶层13项。连接器新旧均4项，但完整返回值摘要不同，运行状态/配置差异尚待核对；未调用外部 MCP。技能文件已复制，技能发现及实际调用未执行。
- 新内核恢复探针初次404来自复用的临时 Profile 缺少官方依赖；仅在临时测试 Profile 补齐候选运行依赖链接后恢复，最终 Host 无未激活警告。此链接修复不是正式安装包验收，不证明发布安装路径通过。
- 证据 `/tmp/workdsh-personal-history-old-result.json`、`/tmp/workdsh-personal-history-result.json`；探针 `/tmp/workdsh-personal-history-old.mjs`、`/tmp/workdsh-personal-history-smoke.mjs`，日志对应 old/new。均未发起模型调用。
- 下一步有限剩余项：连接器差异与技能发现、Office运行服务/既有激活诊断、正式候选安装验证；正式依赖和19239内核仍未升级。

### 2026-10-01 Skill、连接器及 Office 有限对照
- 连接器：新旧恢复副本均4项，逐项 config 接口返回配置 SHA256 完全一致；列表包含每次查询生成的 lastCheckedAt，因此完整列表摘要不应直接作为配置迁移断言。此前“未调用外部 MCP”需要收窄：未执行 MCP 工具，但插件启动及 list 会启动连接并进行健康/资源发现查询。
- 技能：旧预览168项、候选166项，共同166项逐条 detail 可读且 document SHA256一致。旧版额外 browser-skill、ppt-master 由旧 Profile 额外安装的 @wxg-prc-cpg/browser-skill-dsh-plugin 与 dsh-ppt-master 提供，不在候选探针 Profile 依赖/装配中，也不在复制的个人 skills 目录。不能将此清单差异归为个人技能丢失；两个第三方插件的新内核兼容性仍未验收。未执行真实模型技能调用。
- Office：独立19339对应候选Docker内，官方 libreoffice-kit discoverRuntime 识别0.1.4 WASM，引擎createConverter可用。直接 require.resolve('@deepseek-ai/libreoffice-kit-wasm') 失败不能作为引擎缺失证据（包入口问题），实际转换为准。
- 无字体时实际 DOCX render 返回 unavailable: No usable fonts were found。仅候选容器/tmp加入临时测试字体、通过fontDirectories传入后，DOCX/PPTX/XLSX/XLS均真实render成功，输出PDF头校验通过，分别21120/20904/20710/24938字节。测试字体不进入交付镜像；产品应装开放授权字体。
- 本轮只验证转换引擎，尚未补字体镜像与网页officeToPdf服务装配，也未宣称页面查看/编辑通过。未修改正式依赖、19239、Desktop或上游代码。
- 证据：/tmp/workdsh-assets-comparison.mjs、/tmp/workdsh-assets-comparison.json、/tmp/workdsh-upgrade-assets-office-result.json。下一步为正式候选Profile安装路径及上述第三方插件装配核对，再处理Office部署/页面验收；不增加企业资源权限。

### 2026-10-01 正式安装路径与第三方插件兼容门禁
- 通过候选副本现有 scripts/install-preview.mjs 在 /tmp/workdsh020-formal-preview 创建全新 Profile，完整脚本退出0。官方 CLI/Profile 安装、required peer closure、CLI/ConfigEditor同一app-boot、AgentLoop/preset同一scope及Host/Client构建字节一致门禁全部由安装脚本实际执行通过；不使用上一轮手工依赖链接。候选路径保留精确0.2.0-rc.2/4.0.4依赖。
- 从旧安装提取第三方原包，分别打包0.3.0浏览器插件与6.1.0 PPT插件。官方 dsh plugin add 同时安装时因浏览器插件声明的 DSH peerDependencies ^0.1.0-rc.6 而拒绝0.2.0-rc.2，官方安装器回滚manifest/lock/node_modules。未执行allow-version或修改第三方版本声明。第一次CLI误选全局pnpm11产生store版本冲突，改为工程PATH里的pnpm10.34.5后得到上述真实兼容门禁结果；未改全局配置。
- 单独通过官方CLI安装PPT插件6.1.0成功。真实浏览器启动全新Profile，167项技能（166个共同技能+PPT）、ppt-master可发现、Settings按钮存在、零pageerror、零Host未激活警告。此验证覆盖发现/页面载入，不宣称浏览器插件执行或PPT实际生成通过。
- Office部署修复：企业Dockerfile补开放授权fonts-dejavu-core与fonts-noto-cjk；同一候选基础镜像增加相同字体包后构建成功，临时独立容器用官方libreoffice-kit默认字体发现，DOCX/PPTX/XLSX/XLS均render为有效PDF，不再依赖手工测试字体目录。候选镜像 workdsh-enterprise-shared:upgrade020-font-validation；当前19239容器未替换。网页Office装配/查看/编辑仍未验证。
- 证据 /tmp/workdsh020-formal-install.log、/tmp/workdsh020-third-party-install.log、/tmp/workdsh020-ppt-install.log、/tmp/workdsh020-formal-web-result.json、/tmp/workdsh020-formal-web.png、/tmp/workdsh020-font-build.log、/tmp/workdsh020-font-runtime.log。Dockerfile为本轮唯一功能源变更，未修改上游、个人Profile或Desktop。
- 升级结论：基础WorkDSH正式安装可用，但用户当前额外安装的浏览器插件被官方版本门禁拒绝。因此暂不将现有完整个人Profile或19239正式测试内核切到0.2；需要该第三方插件提供兼容版本或用户明确选择不安装它，不通过风险豁免冒充兼容成功。本次关闭“正式安装路径/第三方兼容是否通过”的验证任务，并保留清晰阻塞，未宣布整个升级完成。

### 2026-10-01 用户决定卸载第三方浏览器技能插件
- 按用户明确要求，通过官方 dsh plugin remove 卸载 @wxg-prc-cpg/browser-skill-dsh-plugin：个人 ~/.dsh/profiles/web 和 WorkDSH .test-runtime/preview/profiles/preview 两个实际安装的 Profile。
- 使用各 Profile 原有包管理器store版本（web pnpm11、preview pnpm10.34.5），保持其余依赖；未修改全局pnpm配置。官方移除后，两处依赖、bundle与node_modules均不再包含该插件，其他原个人/preview Profile 扫描无目标依赖。源码预装配置无该包引用，不删历史验证文档。
- 官方浏览器能力、PPT插件、个人Skill目录与数据均未修改。未重启用户正在运行的进程；已加载插件的旧进程可能需重新启动才能卸载运行实例。19239本就未装该包，不需要为此重建Docker。
- 浏览器插件造成的0.2版本门禁阻塞已由用户决定移除，不代表整体升级/Office页面验收完成。卸载日志 /tmp/workdsh-browser-plugin-remove-preview.log、/tmp/workdsh-browser-plugin-remove-web.log；清单检查通过。

### 2026-10-01 0.2 正式主工程构建与 Office 页面验收
- 正式安装的隔离 Profile 在真实浏览器中完成 DOCX/PPTX/XLSX/XLS 官方预览，并通过打开方式切换 DOCX/PPTX/XLSX 现有编辑器；无浏览器异常。该结果覆盖个人完整 Web Profile，不声称企业装配已经启用 Office 页面。证据 /tmp/workdsh-upgrade020-review-20260930/.artifacts/upgrade020-office-formal/result.json。
- 主工程 19 个活跃包清单、pnpm 锁文件、企业客户端/打包版本门禁升级到 DSH 0.2.0-rc.2、Cordis 4.0.4。主工程 build/typecheck、企业额外包 TypeScript 检查通过；企业身份 25/25 测试通过（先前误用系统 Node21 的 zstd 导出错误，改用要求的 Node22 后通过）。版本门禁 565 个 DSH lock entries 通过。
- 显式补齐新官方依赖的精确 override，并固定 LibreOffice kit 0.1.4，避免闭包打包从残留旧安装目录发现 0.1.1。Docker 使用开源字体包；联网安装阶段优先刷新官方 registry 元数据，避免旧缓存 ETARGET。
- 企业新镜像正在构建，19239 尚未切换。旧 r37 镜像保留；成员卷已只读打包到 /tmp/workdsh-r37-state-before020.tar.gz，权限仅所有者可读。未修改上游或 Desktop，未升级原个人 Profile。

### 2026-10-01 企业 Docker 内核升级部署验收
- 原 19239 入口对应共享 DSH 容器已更新为 workdsh-enterprise-shared:candidate-20261001-dsh020-r38（sha256:8fd0220be7bde862e50bb885f2e3a5740e197724e054d1454f290f493d696999），容器内直接检查 DSH 0.2.0-rc.2、LibreOffice kit 0.1.4。沿用原网络、环境、端口和成员数据卷；管理后端及前端未替换。r37 旧镜像与升级前数据备份保留。
- 真实 Docker A/B 登录、各自创建/查询原生会话、相互查询无正文通过。跨成员 page/rename/prompt/cancel/fork 共10项拒绝通过，自己的 rename 可用；A退出回到登录页且B继续可用。
- 19240 管理后台实际登录、成员会话列表、只读正文抽屉和 session.content.viewed 审计通过。日志 /tmp/workdsh-r38-authorization.log、/tmp/workdsh-r38-admin-sessions.log；截图 /tmp/workdsh-r38-admin-sessions.png。本轮未调用收费模型。
- 地址保留：用户 http://127.0.0.1:19239/；管理后台 http://127.0.0.1:19240/。未升级原个人 Profile 或 Desktop，也未新增企业 AI 资源权限。个人完整 Office 网页验证在独立 Profile 完成，企业 Office 页面装配不在本次完成范围。历史恢复副本的两个旧会话异常与升级前一致，未宣称修复。
- 原19239实际浏览器A/B官方WebSocket均101握手并收到实时帧，零socket/page异常；Settings入口存在。证据 /tmp/workdsh-real-realtime-result.json、/tmp/workdsh-r38-realtime.log。上述有限升级验收完成，可在原地址继续人工测试。
