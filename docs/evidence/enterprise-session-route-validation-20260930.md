> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业会话技术路线验证 — 2026-09-30

## 结论

锁定官方0.1.7-rc.2公开服务可以承载已受测的成员授权适配：官方HTTP RPC、WebSocket mux、生成Remote、SessionController、原生Client状态及SQLite Query均实际运行。现有企业适配通过子类/注册接口/成员上下文实现受测范围，不修改上游。本轮仅接口级验证，不签收正式共享服务器、多用户完整Profile或MySQL持久恢复。

## 本轮执行结果

- identity-enterprise build、access build：成功，当前源码重新编译。
- identity-enterprise/tests/*.test.mjs：19/19通过，包括并发身份、HTTP/fallback/upgrade、Remote迭代与撤权。后台使用测试服务，不能当真实Java验收。
- probe-enterprise-network-client：真实官方HTTP/WS传输、生成Remote、原生Client/HostController；跨成员projection、匿名HTTP、异源请求拒绝，成员事件分离/撤权通过。身份、进程cookie和部分构造依赖为fixture，Client为VM加载官方模块，不是完整浏览器Profile。
- probe-native-session-dispatch：官方Controller与Gateway实际派发，跨成员follow/read与prompt/rename/selectModel/updateQueue/cancel/create/fork拒绝；构造前置使用fixture，未验证真实数据库持久化。
- probe-enterprise-sqlite-search：真实官方SQLite内存backend与live Session；列表/搜索、批量标题/谱系、exact reads、事件读取和跨账号cursor拒绝通过。身份与归属fixture，未验证冷重启恢复。证据 .artifacts/enterprise-shared-host 下对应JSON。
- probe-enterprise-global-events：全局ready保留，私有事件不广播，旧socket撤权后不能重新接入，B不受A影响；认证/Connection admission为fixture。
- probe-enterprise-agent-lookups：官方Registry默认及覆盖resolver均检查成员，跨组织/撤权/结果期间主体变化拒绝。身份/resolver为fixture，真实工作区文件路径包含关系未验证。
- probe-personal-legacy-session-errors：调用缺少snapshot/profile/output必需参数，参数断言失败，未执行个人历史恢复验收；不计为产品故障或通过。

## 实施落点及剩余门槛

现有identity-enterprise/server + member-services提供成员Context与数据库SessionPersistence/Storage；access会话授权适配保护Controller、Query、Typert lookup和事件。普通官方Connection默认仍是operator，不自动提供成员语义，必须显式装配企业身份派发。此轮只证明已测接点可用，不保证新装配覆盖所有官方服务。

下一步先在独立候选装配真实Java登录、数据库和完整官方Web Profile，复验列表/搜索/ID读写/取消/fork/恢复/事件流/登出/停用/冷重启。删除、导出、子会话和后台任务须明确真实路由清单及负例。SQLite与MySQL需完整组合持久化验证；个人兼容须在恢复副本有明确参数时验证。尚未验证的能力不能按接口探针推定安全。

未改运行源码（仅重建既有制品与记录证据）、未改上游、未部署Docker、未访问用户个人Home、未发起模型调用。19300仍是共用演示数据，不具有本轮适配证明的隔离能力。

## 追加真实Docker候选组合复验

现有19239用户入口 → workdsh-dsh-candidate（candidate-20260930-ui-r17官方CLI/Web企业组合）→ workdsh-admin-candidate真实Java/SQLite；未重建或替换镜像，运行中候选与当前源码证据分别记录。两个独立Chromium context使用已有测试账号真实登录，不使用身份fixture。

workdsh-admin/scripts/probe-shared-docker-browser.mjs通过：真实创建私有原生会话，列表及projections不泄露对方会话，A退出回登录，B继续有效。新增probe-shared-docker-session-authorization.mjs通过：双向page/rename/prompt/cancel/fork共10个负例，错误需为资源不存在而非参数验证失败；本人rename成功。无模型调用。测试产生仅候选数据库中的随机测试会话。

初次扩展误把“创建与另一个成员同名ID”也要求拒绝，实际创建成功。当前成员持久化按成员命名空间；create不是读取别人的会话，不能以共享ID假设判为越权，也不能仅凭这一点证明同名会话无碰撞。已从跨成员已有资源操作负例中移除create，后续须单列同ID命名空间与引用/缓存碰撞测试。

仍待：最新源码与候选镜像一致性、完整WorkDSH功能插件装配、真实事件流撤权、搜索/导出/删除/子会话、冷重启恢复、MySQL组合、个人历史副本验收。当前19300未更新，仍共用演示数据。

## 冷重启回归发现（2026-09-30）

新增管理仓库probe-shared-docker-session-recovery.mjs，真实19239候选两成员创建相同ID但不同标题，运行期列表各自标题可见、对方标题不可见，通过。重启仅workdsh-dsh-candidate后，冷列表未恢复本人标题，回归失败；未签收恢复。首次未提供cwd，补齐成员工作区cwd后仍复现，排除仅无cwd导致冷列表省略。

公开已发布SessionController.list的冷会话摘要仅读取sessionProjectionCache.cachedSnapshot/cachedPredecessorTitle；现有成员组合安装SessionTitle/SessionProjection，却没有安装成员专属sessionProjectionCache。这解释标题展示缺失的候选原因；尚未直接验证数据库title事件，不能称数据已丢失或原因已最终确认。官方projection-cache需要storageDomain，并带Cordis约4.0.4公开peer，当前工程4.0.3，接入前需精确依赖兼容验证。不能把根缓存共享给多个成员。

下一步：检查数据库事件与官方projection cache公开生命周期，按成员安装并通过现有数据库StorageDomain保存缓存，验证冷列表标题/归属/恢复；修复后再签收和部署。此轮未改运行源代码或更新镜像，只新增回归脚本并重启独立候选。19300及个人版不变。

### 官方能力复用记录：冷列表缓存修复

复用已发布@deepseek-ai/dsh-session-projection-cache@0.1.7-rc.2根exports及公开inject(storageDomain/sessionProjections/sessions)，仅在企业成员API scope显式安装，独立sessionProjectionCache服务键。持久化沿用已有enterprise-member数据库StorageDomain，不使用根服务或个人Home。安装官方缓存补齐冷列表projection列，官方Session/日志/Controller不改。直接peer/dev精确锁定，offline install、access build通过；peer Cordis差异由现有覆盖保持4.0.3，本次只能以实际构建/安装/运行测试验证兼容，不称满足原发布peer范围。

### 缓存接入真实失败与回退

构建candidate-20260930-cache-r18并在19237独立候选实装后，成员进入失败。诊断仅候选Host记录StorageError: Enterprise row snapshot backend requires single layout。官方缓存domain要求per-record，而database-storage.ts显式拒绝此布局。该错误来自数据库backend契约能力不匹配，不是上游DSH故障；不能强行把per-record改成single当作兼容。数据库title事件内容本次仍未单独确认。

已恢复r17候选、保留原测试卷；删除企业API中的未验证缓存启用代码，官方精确依赖与试验镜像保留供后续验证。需要先补齐企业数据库Backend per-record支持/事务/并发及双成员测试，再重新装配官方缓存。19300与个人默认Profile未更新。未签收冷恢复。

## 冷重启恢复修复及真实验收（2026-09-30）

进一步检查确认Java MemberStorage已经接受single/per-record描述符，并在成员数据库事务中执行put/delete/global；阻断来自Node EnterpriseDatabaseStorage的旧single限定。修复保留调用方layout并校验合法值，默认仍为single，不改个人StorageBackend。官方per-record表示记录契约，不要求数据库创建每记录文件；现有数据库仍按成员/单位保存JSON快照，未优化大规模缓存写入。

enterprise-session-api只在成员scope安装官方ProjectionCache，并隔离sessionProjectionCache键；使用原企业StorageDomain，不改官方SessionController/日志实现。官方复用及Cordis peer差异见前节，本轮未升级基础运行时。新增database-storage.test.mjs协议测试覆盖per-record描述符、双成员同key读写删除、撤权拒绝、另一成员继续有效。identity-enterprise/access build和身份20项测试通过。

打包实际源码并部署独立候选r19：workdsh-enterprise-shared:candidate-20260930-cache-r19，镜像列表digest sha256:c6c0c39ed89ece674019bb0f904c985d7af66bffa463cec57bed65960c4de244。保留19239入口、真实Java/SQLite及原测试卷。probe-shared-docker-session-recovery.mjs连续两次通过；第二次补齐重启后的10项双向page/rename/prompt/cancel/fork拒绝与本人改名正例。运行期/冷重启后相同Session ID不同标题各自可见；本人会话projection恢复，外人成员会话不可读/不在列表；A退出B保持登录。未调用模型。

本轮修复并证明上述会话路径恢复和授权，不代表整个企业版完成。19300仍为原共用数据演示（projects镜像）；个人Profile、个人Home、上游和默认插件交付清单未修改。完整WorkDSH插件成员装配、搜索/导出/删除/子会话、真实事件流撤权、MySQL联合和个人历史恢复副本均未执行，继续保留待验。

## 原有资料库成员装配：官方能力复用记录

当前用户要求接入完整原有插件；先验证资料库，其他插件保留待验。复用官方Cordis isolate/plugin、dsh-tools、dsh-system-prompt和既有LibraryManager/Connection/Tools，企业Web提供方只负责Profile组合，不新增资料库或存储实现。企业成员Agent父scope预留独立tools/systemPrompt，API安装官方服务，避免功能工具闭包进入全局共享注册表。access提供可选装配回调；个人入口不调用，默认发行清单不改。Library服务和文件根独立，数据库沿用成员StorageDomain。验收要求真实Docker双成员UI、导入/读取/修改负例、重启恢复；编译不能代替验收。专家/Skill/连接器/项目需各自服务键和官方依赖检查，不能把全部默认bundle直接挂入共享根Context。

### 项目装配复用记录

沿用原ProjectManager、Connection和官方WorkspaceController；发现ensureProjectWorkspace默认DSH_HOME为共享进程目录，企业组合需显式workspaceRoot=成员目录/projects。新增可选Host配置，不改变个人默认路径；项目插件服务键隔离、StorageDomain沿用成员数据库。真实验收需列表/get/archive跨成员拒绝、成员目录内创建workspace和重启恢复。原四插件配置引用尚未装配时不得宣称任务能力链已完成。

### Skill 成员装配官方复用记录

复用锁定 0.1.7-rc.2 的 dsh-skill 默认注册服务、dsh-skill-filesystem 公开 Config（includeDefaultRoots/customSkillDirs）和 dsh-tool-skill 工具入口，复用 workdsh-plugin-skills 正式入口及显式 dshHome/agentsHome/importRoot。成员父 scope 预留 skills 服务键；不读取服务器全局或个人 Home；管理数据、导入暂存、停用与回收目录使用成员根目录。验收要求 A/B 私有导入、加载、停用、资源越界拒绝及重启。此处登记接口方案，尚未验收。

### 资料库和项目真实 Docker 验证

r22 资料库双成员导入/读取、四项跨成员操作拒绝和冷重启通过。r23 项目正式插件与 UI 双成员创建，返回的 ownerPrincipalId 等于认证成员；目录不同，六项跨成员 get/archive/restore/ensure-workspace/add-work-item/link-task 拒绝，重启持久通过。项目默认单机工作目录测试通过。探针位于管理仓库 scripts/probe-shared-docker-library.mjs 与 probe-shared-docker-projects.mjs。未进行模型成果或 MySQL 联合验证。19300 演示及个人 Profile 不更新。

### Skill 实际候选验证与连接器复用记录

r24 已部署独立候选；管理仓库 probe-shared-docker-skills.mjs 验证原 UI、双成员私有导入/详情、跨成员暂存提交及停用/资源读取拒绝、Docker 重启通过。Node 22 下显式 Home、官方 registry scope、HTTP selector 三项测试通过（系统默认 Node 首次 upload fixture 失败，Node 22 复验通过）。尚未模型调用。连接器将复用原 ConnectorManager 和官方 dsh-mcp-resources、dsh-mcp-client；成员父 scope 预留 mcpResources，沿用私有 credentials/tools/storage，禁用自动示例，session selection 必须由成员 sessionPersistence.stat 验证。定义归属与 MCP 运行隔离分开验收，不声称任意 shell 执行沙箱。

### 专家 Skill 扫描修复复用记录

复用官方 dsh-skill-filesystem@0.1.7-rc.2 公开 includeDefaultRoots 配置与官方 AgentPresetRegistry 注册/冻结声明。ExpertsManager 增加可选 includeDefaultSkillRoots，默认保持个人扫描；企业 false 的配置参与不可变 preset ID/输入摘要，防止复用旧的全局扫描声明。只修复原插件编译入口，不伪造 standard 或新增执行器。验证原默认行为、独立模式冻结、恢复及官方 registry 实际扫描结果；Docker 专家完整组合尚未验收。

专家扫描修复构建与 preset-authoring 测试通过；实际官方 filesystem provider 在 false 下即便给出外来默认 Homes 也拒绝 foreign-only，能读取 member-only 快照。官方 web-app package exports `./presets/*.patch.yml`，standard.patch.yml 是真实标准声明来源，后续沿用公开配置，无需复制源码或伪造空 standard。此次未部署专家。

### 官方成员 preset 归属探针（2026-09-30）

scripts/probe-member-preset-ownership.mjs 使用同一 Cordis root/process、官方 createScope、Loader 与 AgentPresetRegistry，两个成员隔离公开服务键；安装相同 member-route-probe ID 的非空 persona 声明。Node22 真实发布包验证两份 registry/Loader 不共享实例，不泄漏到 root；A/B readDocument 各自只包含自身 persona；A-only preset 对 B 拒绝；A dispose 后 B 可继续查询。探针采用专用 ID，不冒充 standard，不使用第二套 Loader 实现或每成员进程。首次调用未借用 inject 的 loader 报错，按公开 inject 契约修正；resolve 不返回显示 name，验证改为正式 list/readDocument。最终通过。

边界：此探针没有启动模型、子 Agent、数据库登录或 Docker。它只证实官方成员 Loader/preset 组合可行，不能据此签收完整专家。现有企业19239维持r25。下一项是把该组合接到真实成员父 scope，同时核对官方 standard 声明中的 bash/jobs/plan/subagent/web 依赖；不能安装空 standard、在缺依赖时显示成功，或启用共享 shell 而声称文件操作隔离。

### 成员运行层专家服务预留（实施前记录）

复用锁定0.1.7-rc.2官方scope、Agents、AgentLoop、Loader、AgentPresetRegistry以及Subagent/Team服务公开入口。将loader/agentPresets/subagents/agentTeams的隔离key提前放到成员Agent父scope，避免后续API子scope安装服务但原生子Agent仍继承服务器服务。验证使用实际enterpriseMemberAgents和官方Agent创建/子Agent创建；数据库网络以明确fixture替代，不冒充Java/Docker验收。该前置不启动标准preset中的shell，不修改个人Profile。

实装结果：成员父scope预留loader/agentPresets/subagents/agentTeams；enterprise-web通过正式ctx.plugin装配官方SubagentRuntime和in-process spawn/fork，仍为一个服务器进程。新member-agent-runtime.test使用生产运行层及官方AgentLoop/JSONL明确fixture，通过同进程A/B原生父子Agent继承、两个成员spawn/fork提供方不同、外来parent拒绝。Loader/preset/Team使用标记服务仅验证继承；未测试实际子任务模型执行。身份模块21项通过、enterprise-web构建通过。

实际Team安装失败：发布包TeamService注册投影时使用ctx.root.sessionProjections.register；直接在API成员scope安装不能得到成员投影注册点。已撤回未通过的Team装配，没有伪造服务让产品通过。下一步须用公开生命周期组合明确注册投影归属，实际双成员Team任务测试通过后才装专家。标准声明还含shell/搜索/指令祖先目录等执行边界，不能用成员Skill根代替全工具隔离。首次测试fixture重复注册、依赖不足、缺inject/代理对象比较等问题已修正，最终21项通过。

本轮Docker候选19239已更新r26（workdsh-enterprise-shared:candidate-20260930-subagents-r26，manifest sha256:5b09962501981426692c830e60ca15ca2e5b4602f4e90ad749e8b171a0116491），复用现有state卷。真实A/B浏览器Java登录→共享DSH→SQLite的会话创建/列表/投影及10项越权拒绝、各自改名、冷重启恢复、A退出B有效均通过。该复验未调用模型/实际spawn任务，不代表专家可用；19300和个人Profile未改动。

### Team公开装配适配验证（编码前记录）

锁定@deepseek-ai/dsh-experimental-agent-team@0.1.7-rc.2的公开TeamService/Context.extend。只给此插件传入Context根视图，将sessionProjections借给当前成员注册表；其他根能力保留原对象，不改变服务器根、不修改官方包、不复制投影定义。验证实际原生父/子Agent、成员Team任务、跨成员拒绝、A卸载后B投影仍可用。若借用根视图失败则不产品安装。shell另核对官方SandboxProvider和Linux部署：公开SandboxPolicy的workspace-write约束写入，不等同读取隔离。

企业命令执行前置策略：官方0.1.7-rc.2本地沙箱约束文件effects，读隔离不在workspace-write保证之中；当前Docker uid10001且unshare -Ur true返回Operation not permitted、bwrap未安装。当前候选不启用shell。企业父scope预留shell/subprocess/sandbox/sandboxPolicy/jobs避免继承宿主；仅企业组合注册官方tools/pre-execute拒绝原生命令及shell搜索，阻止未来standard误装时静默无沙箱运行。此为明确不可用失败，不是已实现OS读取隔离；stdio MCP等任意本地程序尚需同一执行边界核对，不能宣称任意插件代码已经安全隔离。个人组合不装此策略。

Team成员根视图适配验证通过：实际官方TeamService安装、A/B相同父/子Session ID和同task ID，各自私有subject、双向外来Agent拒绝、A卸载B任务及投影继续可读、共享root无投影服务且原Team标记不变。shell策略实际tools.execute分发对普通/提升/danger-full-access参数均返回拒绝，工具body写文件未发生；个人未装策略的同名工具实际成功分发。22项身份运行测试通过。这里的持久化是公开JSONL明确fixture，未把它称为Java/SQLite Team冷恢复。首次缺types/inject、代理对象比较测试失败已修正。

部署：19239企业候选更新candidate-20260930-team-r27，manifest sha256:e930fcea03d4eb445ca29f3cc2554519d288860775a4511b9d127eb50dda4b0b，原state卷保留。真实Docker双浏览器登录/原生会话/10项越权拒绝/各自改名/同ID标题私有/冷重启/A退出B有效复验通过；此复验不是Team真实模型/数据库联合子任务验收。19300及个人默认Profile未改动。下一项原专家装配仍未完成，企业shell为明确拒绝保护，不是可用沙箱。

### 原专家成员装配（编码前记录）

复用原workdsh-plugin-experts正式Host/Client及Audit/Access/SessionAccessBridge，官方Loader1.0.5/AgentPresetRegistry0.1.7-rc.2、公开dsh-web-app/presets/standard.patch.yml与include entryListSchema。不另建专家Manager/Session/执行器。企业standard保留官方声明，但明确禁用尚无成员安全服务的命令、搜索与其他未装配子系统；启用persona、guarded tool-fs、成员SkillFiles/tool-skill、present和todo。shell限制已由用户获知，个人声明不变。成员Domain保存对象/修订/绑定，冻结文件在成员Home；确认发布沿用原trusted UI过程。验证A/B草稿/发布/使用/冻结Skill/重启以及原UI。

## 原专家正式装配结果（r28c）

镜像candidate-20260930-experts-r28c，manifest sha256:4dbfa96a764611cf4691dd2c6dfb7e614fac55b6924cf7a0d05ed567cea91c2e。实际19239双浏览器登录，在同一DSH服务的私有成员Domain中导入各自Skill、创建/发布各自专家、原UI显示、官方Session创建及verify-binding成功。对方expertId get/prepare-execution/request-publish-confirmation/set-availability均拒绝；Docker重启后各自ready且列表不显示对方对象。原生Session授权探针十项负例通过。无模型请求，不代表专业成果或Skill模型调用完成。

修复过程：r28父绑定冲突；r28b官方TeamTools访问agent.ctx.systemPrompt缺inject；借用raw prompt服务又产生team:policy同scope重复注册，已撤回。当前企业不安装TeamTools；禁止以Team服务安装成功替代团队执行验收。生产成员factory在setup后确认scopeChain仍有member key；企业官方registry subclass在public mount后为它自己创建的generation补member祖先。Loader、preset解析/挂载和AgentLoop仍全部官方实现。最终冷启动镜像已包含修复，热诊断改动未进入最终镜像。

Node22: experts-manager/preset-authoring及member-runtime合计27测试通过；最终identity-enterprise全部22项通过。企业Web/identity构建通过。个人默认Home/Profile未写入，完整个人历史回归未执行；MySQL/模型/可用命令执行/外部任意MCP OS读取边界未执行。支持的标准插件行：persona/tool-fs/skill-filesystem/tool-skill/present/tool-todo，其余发布standard行disabled。

r28c重新打包镜像session-recovery通过，同Session ID标题独立、冷重启恢复、跨成员读取拒绝及A退出B有效。测试脚本均走19239入口→共享官方DSH→实际Java/SQLite。

## r28c 真实模型 + 私有 Skill 结果（2026-09-30）

管理员仓库probe-shared-docker-experts.mjs新增显式WORKDSH_VERIFY_EXPERT_MODEL=1分支，默认仍不调用模型。同一个企业DockerDSH、两个独立浏览器身份：各自创建带私有随机回执的Skill并发布引用它的专家，调用官方session/prompt；prompt只有技能名称/任务，没有金额或回执。两成员均实际读取技能，返回125+275+600=1000及各自回执。原专家管理UI、四项跨成员专家操作拒绝和重启后ready继续通过。

只读probe-shared-docker-expert-results.mjs重启后验证：tool/call.name=skill，callId匹配tool/result.message.toolCallId，tool/result包含回执，assistant/message包含同回执和1000，对方projections=null。两成员均通过。首次只读检查错用message.callId，依据官方tool/result形状改为toolCallId后复验成功；产品未改。不将计算fixture当作专业分析全面验收。

镜像未更换，仍candidate-20260930-experts-r28c（列表digest4dbfa96a764611cf4691dd2c6dfb7e614fac55b6924cf7a0d05ed567cea91c2e）。本轮无个人Profile修改、无上游修改。未执行：专家团模型执行、可用shell/任意stdioMCP OS边界、MySQL、个人完整历史回归。

## TeamTools Agent上下文装配复用记录（2026-09-30）

锁定发布包dsh-experimental-tool-agent-team@0.1.7-rc.2的install直接使用agent.ctx.tools/systemPrompt；Cordis4.0.3公开Context.extend保留属性描述符，reflect.get公开文档明确无需inject并按读取Context追踪service。候选仅在企业AgentLoop组合提供惰性getter：由读取的Agent上下文取自身已隔离service；不能捕获固定成员proxy（会使所有Agent共享注册层）。不复制Team工具、不改Agent.ctx、不改官方代码。先以生产member-runtime+JSONL fixture验证两个成员父子Agent注册/卸载，再允许Docker装配；fixture不是数据库验收。需复验原会话/专家和实际团队工具；无OS任意执行隔离声明。

### 官方 TeamTools 企业装配闭环（2026-09-30，r29c）

19239已更新candidate-20260930-team-tools-r29c，manifest list sha256:4d2a5ee2f53f6fda58b8d06d5057d06157d7af6aa8363da79061cb49ecd92384，原state卷保留。原TeamTools正式入口在企业member-experts装配；AgentLoop公开Context.extend的tools/systemPrompt/agents惰性读取保持Agent注册层；官方Subagents continuation owner创建子plugin时丢失注入许可，企业组合用inject agents后extend借用已准入成员factory，官方包未改。之前r29/r29b失败记录保留：重复Team policy、缺Agent上下文服务与continuation owner agents注入，不能以任务列表成功当作队友成功。临时诊断仅修改容器自有组合，最终以全新干净镜像替换，DiagnosticTeam不存在。

真实Docker双浏览器各自原session/prompt→team_task_create→spawn_teammate fresh checker→队友模型计算125+275+600=1000→send_message发回lead，两成员通过。验证spawn工具callId对应成功tool/result，原team/member达到active，team/message/queued的senderId属于该child、targetId属于该lead，对方lead/child projections均null。admin probe-shared-docker-team-tools.mjs为显式模型验收；只读probe-shared-docker-team-results.mjs在冷重启后核验持久回执/结果/外来拒绝，不调用模型。

企业web构建通过，身份运行层22项测试通过，新增官方startContinuable实际activation子上下文准入测试（JSONL及确定性LLM fixture、preset接口为测试桩，非数据库/业务分析验收）。真实Docker原专家管理UI/私有Skill引用/发布/Session绑定/四项越权/重启通过；普通会话10项page/rename/prompt/cancel/fork越权拒绝、自有改名、同ID成员标题分离、重启保存、A退出B有效均通过。

范围：原生团队工具可用且基本真实队友执行已验证，不代表专家团资产配置/SOP长任务/子任务冷恢复完整验收。个人入口/Profile/Home、上游代码及19300未改。未执行：完整个人历史回归、MySQL联合团队模型、可用shell/任意stdio MCP OS边界、全部专家团流程；shell继续明确拒绝，企业AI资源治理后置。下一步按原专家团资产实际召唤核对成员技能引用与任务恢复，不另造运行引擎。

只读单专家旧结果探针首次遍历到新增原生子会话，以普通地址读取被官方 durable-parent-address 门禁拒绝。按公开 SessionSummary.origin/parentSessionId 排除子会话后复核原单专家记录，未修改产品或绕过子会话授权；团队结果走独立探针。

## 复用记录：官方子任务浏览器Remote继续
锁定dsh-subagent@0.1.7-rc.2公开SubagentRuntime.prompt与SubagentPromptRequest，官方session/create恢复parent、SessionAddress(kind=subagent)读取child。WorkDSH只扩展企业已准入Remote服务清单，原Gateway/队友生命周期/inbox/Session都由官方所有；不新增transport、运行表或调度器。验收区分准入回执、持久消息、真实模型成果；新增明确模型验收开关，失败尽早停止。

### 子任务浏览器继续入口（2026-09-30，r30）

19239候选已更新candidate-20260930-team-recovery-r30，manifest list sha256:9158322176810ed1996b1f365dea5128da1d991cf8572c28ce55195c5ae1d872，原state卷保留。两个企业Gateway装配清单增加已独立安装的subagents服务；个人入口不安装本装配，未修改官方代码。不开放全局服务回退。23项身份运行测试及1项access成员事件测试、access构建通过；新增Remote接收器A/B/撤权/不访问root注册表测试。

真实Docker冷启动后，A经官方session/create幂等恢复parent，再用原subagents/prompt恢复原child ID，新message进入原child日志，B提交该parent/child被拒绝。恢复后模型返回402 QUOTA/Insufficient Balance，没有取得新计算答复；B完整冷恢复模型尚未执行。停止全部本轮模型探针，不把收件成功当成果成功。

原专家团资产验收新增admin probe-shared-docker-expert-team.mjs，原创建/验证/确认发布/绑定接口，配置checker私有Skill与reviewer。第一次只有一个成员被原2～16成员规则拒绝；改两成员后原发布和创建通过，主模型日志明确TRANSPORT失败，未验证角色/冻结Skill挂载和复核成果。后续原子任务402确认模型余额阻塞，未继续请求。不要从单专家旧Skill算例推断完整专家团已通过。

普通Docker会话10项越权、同ID标题隔离、冷重启、A退出B有效复验通过。原Team结果和原单专家Skill结果只读复核另记。个人完整历史、MySQL联合、可用shell/任意stdio MCP OS边界未执行。下一步：模型可用后完成原专家团成员配置/Skill与冷恢复实际成果验收，企业AI治理后置。

r30最后冷重启后：A/B旧Team spawn成功回执及child返回1000、跨成员拒绝；A/B旧单专家skill call/result关联及私有回执/1000、跨成员拒绝，两个只读脚本均通过，未调用模型。

## 复用记录：企业原生子会话 Remote 归属准入（2026-09-30）
锁定dsh-subagent@0.1.7-rc.2公开prompt/interruptByParent；官方对非活跃目标interrupt返回accepted no-op，不能据此认定外国成员可操作，亦不应把它作为企业授权回执。企业Remote接收器在调用成员原生服务前，用既有成员SessionPersistence.stat核对parentSessionId与childSessionId存在于该成员数据库视图；仍由官方验证父子关系/生命周期，无新运行表或注册表。公开SessionAddress读取接口不改。验收需要本人冷历史读取、本人inactive interrupt、外来page/prompt/interrupt拒绝及日志seq不变；确定性unit先行，Docker双成员随后。个人入口不使用EnterpriseMemberRemoteContext。

### 企业子会话跨成员操作拒绝（2026-09-30，r31）

已部署19239，candidate-20260930-child-auth-r31，manifest list sha256:5a11aa4dabfb0bc7d0f9064fb52fe70a67560f1c02d5db9c3852af9ad1584c9a，保留state卷。首次真实探针发现官方inactive child interrupt对外来ID返回accepted no-op，未执行中断；企业准入不应把此成功回执当授权。仅EnterpriseMemberRemoteContext在调用已准入subagents前，用既有成员数据库SessionPersistence.stat核对parent/child属于该成员，官方仍拥有父子关系与运行生命周期；不修改个人入口、原插件业务或官方代码。

新增admin scripts/probe-shared-docker-child-authorization.mjs。冷启动后A/B各自通过官方durable parent address读取原child历史；对方page、prompt、interruptByParent均返回拒绝，本人inactive interrupt接受，子日志asOfSeq保持不变，两成员通过。没有本人模型prompt，没有模型调用。身份build与24项测试通过，新增测试确认foreign inactive interrupt在原生no-op函数调用前被拒，未调用root registry。不是实际运行中模型中断或完整专家团业务验收。

普通会话十项越权、本人改名、同ID标题隔离、重启保存、A退出B有效复验通过。完整专家团资产角色/冻结Skill/成果及双成员子任务恢复后新模型答复，仍待此前模型402余额阻塞解除后验收；本轮未重试模型。MySQL联合/个人完整历史/可用shell与任意stdio MCP OS边界未执行。

### 企业品牌装配官方复用记录（r32）
锁定 rc.2 官方 sidebar.brand.name/mark Slot，复用现有 bundle Brand.tsx 与 workdsh-ui LogoMark；企业客户端组合显式注册，官方 Sidebar/Settings/Conversation owner 不替换。官方 dsh-client-ui-plugin-manager 的公开 client/index.d.ts 说明其调用 pluginManager 对整个 Host Profile 安装/启停/卸载，非成员私有管理。当前成员 Gateway 不准入该服务，本轮不开放服务器插件写权限，不伪造插件清单。验收：A/B 蓝色品牌、官方设置/现有导航、插件管理 Remote 拒绝与退出。个人装配不变。
