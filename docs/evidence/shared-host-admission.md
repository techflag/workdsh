> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 单 DSH 服务成员认证接入核验（2026-09-29）

### 企业共享 DeepSeek 模型复用记录（2026-09-30）

范围：在现有单 Docker DSH 企业候选 Profile 中接入官方 DeepSeek API-key 模型；不改变个人 Profile，不把成员私有凭据当成全企业模型密钥。当前优先级来自用户明确要求先完成浏览器登录与组织协作闭环。

官方能力：锁定的 `@deepseek-ai/dsh-llm-deepseek-api-key@0.1.7-rc.2` 公开 `apply`/`Config`/`resolveAdapterOptions`；发布包对 `@deepseek-ai/dsh-llm`、`@deepseek-ai/dsh-llm-deepseek`、`@deepseek-ai/dsh-credentials` 的 peer 版本同为 rc.2。适配器注册 `deepseek-official` 模型发现/调用；`apiKeyEnv` 是 credential-ref，默认 `DEEPSEEK_API_KEY`。在无 root `credentials` 服务时，官方实现从启动环境读取该明确引用；有服务时先通过服务解析，不应假定会回退到环境。Profile 装配沿用官方 Loader/Cordis，不造新模型路由。

自有差异与边界：企业 Profile 只指定 `WORKDSH_DEEPSEEK_API_KEY` 引用，企业部署独立注入密钥；成员数据库 CredentialProvider 继续只处理成员自己的凭据，个人 HOME、个人 Profile 和个人凭据文件不被企业容器挂载。企业固定模型作为共享服务资源，不在 A/B 的 Session 或前端传递 API Key。

验收：Profile 依赖闭包包含官方适配器；无密钥启动仍可明确诊断，不能宣称模型可用；有企业密钥时 A/B 分别完成真实模型问答且会话互不可读，退出 A 不影响 B。真实密钥和模型调用必须在隔离的候选部署验证，不能用既有 cli-smoke 测试代替。

实际候选验收：r8镜像构建成功并替换19237共享DSH候选容器，旧r7容器停止保留。`probe-shared-docker-model.mjs`通过19239两账号真实浏览器登录，使用官方`session/create`、`session/prompt`与`session/page`，各自持久`assistant/message`含各自提问的随机标记；对方`session/projections`为null、列表不含他人ID。完成后原浏览器登录/退出探针复跑通过。密钥仅候选私有600 env文件，未进入镜像构建文本文件；此处不记录值。未检验生产密钥生命周期、模型并发上限或长任务撤权。

范围：实际已安装并锁定的 @deepseek-ai/dsh-client-connection@0.1.7-rc.2 公共导出 HostConnectionService。运行 scripts/probe-shared-host-admission.mjs，证据 .artifacts/enterprise-shared-host/admission.json。

结果：在真实Cordis Context注册第一个 /api interceptor 成功，再注册第二个明确抛出 `already has an interceptor`。同一个Connection的operator Peer对象固定。未启动Host、未读用户数据、未调用模型。首次探针误用了不存在的fiber.init，删去该调用后验证通过；不将首次失败当作能力证据。

公开类型的ConnectionRpcHandler参数为endpoint/payload/signal/peer，无原HTTP登录Cookie参数。官方Gateway在初始化占有 /api interceptor；invoke可供内部调用，但不能由此外推浏览器所有请求已认证或流已按成员过滤。Connection.fetch支持exact route，仍不是可叠加的全局成员授权中间件。stream升级和Host广播也必须独立核对。

这证明原计划“额外注册RPC拦截器包住现有官方Gateway”不可直接实施；不证明所有多租户架构都不可能。不能用业务list/inspect单元测试证明官方默认原生入口安全，也不能只移除两个容器合并Home。

需补齐的接入能力（接口候选，不当作现有API）：可信入站认证上下文贯穿RPC/Fetch/Upgrade与持续流；Session/Workspace/Agent上下文解析按该主体授权；官方列表/搜索/推送过滤及文件根约束；长任务继续使用创建时主体，退出/撤权取消或拒绝后续交付。企业身份与资源边界只在企业组合启用，个人Profile不受管理服务依赖。

下一步先核对锁定发布包是否有其它公开策略/provider支持以上能力。若不存在，需通过官方兼容扩展或正式版本支持满足；禁止修改本仓库固定上游代码或复制第二套Remote/Agent。当前多用户单Host未部署，仍保留旧验收运行环境。

## 后续公开WebServer包装探针

找到并实测另一条可用路径：enterpriseWebAdmission继承公开WebServer的route注册函数，先认证再调用官方handler，保留HTTP/RPC原owner。真实HTTP和升级连接测试通过，证明认证上下文可进入handler；单RPC拦截器限制仍成立，但不是实现前置HTTP认证的绝对阻塞。此后不再把该限制当作全部工作阻塞。会话授权集成、按主体持久资源和实时流过滤仍待；当前原型没有生产插件入口。

## HTTP与会话ACL组合验证

2026-09-29 tests/integration/tool-access-bridge.test.mjs新增真实官方WebServer HTTP + AccessManager官方Storage持久归属 + SessionAccessBridge组合验证。并发A/B列表分别只含本人记录，双方直传他人ID均404，私有正文读取调用次数保持0；伪主体header不改变身份，A登录撤销401不影响B。7项文件内用例通过。SessionController正文/列表是fixture，认证是服务端fixture登录表；不是完整DSH原生Remote/浏览器或数据库登录证明。下一步连接正式登录验证和官方SessionController，不把fixture结果作为Docker替换批准。

### 真实组织后端认证组合验证（2026-09-29）

新增 `scripts/probe-shared-backend-auth.mjs`：从私有测试配置仅在内存读取 A/B 登录参数，对正在运行的 Docker 用户入口 19104 创建独立测试登录。通过官方 WebServer + enterpriseWebAdmission + enterpriseBackendAuthentication 的同一个服务并发处理 A/B，服务端 `/api/auth/me` 返回的身份不同，客户端伪造主体头无效。撤销本次 A 测试登录后 A 返回 401，B 保持 200；结束时撤销本次两个测试登录。没有撤销其他浏览器登录、修改个人目录或调用模型。

证据：`.artifacts/enterprise-shared-host/backend-auth.json`。首次脚本断言将 logout 成功码误写 200，按后端 204 修正并重跑通过。该验证没有启动完整 DSH Profile，也没有访问原生 Session；不证明完整多用户隔离或当前 Docker 已更新。

## 正式认证后端 + 官方WebSocket成员通知（2026-09-29）

probe-member-backend-websocket使用19104现有真实认证服务，创建/清理独立测试cookies，接内部企业WebServer与官方Gateway Remote mux；两个账号只收本人通知、退出拒绝旧流/新upgrade、重新登录不复活旧socket、伪造主体header无效通过。未登录upgrade 401。Connection trust仍fixture，SessionOwner为测试表，不等于完整原生浏览器或持久文件隔离；证据member-backend-websocket.json。部署拓扑未变、无模型调用。

### 资料库工具和上下文成员选择：官方复用记录（2026-09-29）
复用锁定rc.2公开dsh-tools defineTool/ToolRunContext与system-prompt/assemble，沿用LibraryService和原业务方法。增加可选可信Host选择器，选择实际Agent对应actor/library并在操作前后核验；个人默认入口不传选择器。验收要求类型检查、既有个人回归和成员工具/上下文验证；完整Profile与Docker仍待验。

2026-09-29 enterprise-agent-loop联合现有资料库公开Manager/工具/上下文入口，真实官方Loop/Tools/Storage与Skill共同运行。并行成员模型上下文只含本人资料、B保存成果只在B库、A撤权保存无资产通过。身份和owner仍fixture，非正式Profile/Docker交付。

### 成员官方StorageDomain装配复用记录（2026-09-29）
锁定rc.2根公开exports提供DomainFacility/Config，Cordis ctx.storage.mount与effect管理生命周期。将已实测成员domain安装方式收敛到内部enterpriseStorageDomain组合；调用方仍须先隔离storage/backend/storageDomain并安装官方backend，不另造存储层。实际双成员LibraryManager/Loop联合测试改用此模块核验。

2026-09-29 真实Docker认证联合资料库：实际backend身份+单官方WebHost/AgentLoop/LibraryManager/JsonStorage，退出A拒绝资料工具写入，B成果仅B库，两模型上下文私有通过。证据backend-agent-loop.json三个Library标记true。模型I/O替身、route探针，fullProductProfileIntegrated/dockerSharedDshDeployed=false，不据此宣称部署完成。

### 专家管理工具成员服务选择复用记录（2026-09-29）
沿用rc.2公开defineTool/ToolRunContext与现有ExpertsManager；可选Host selector根据实际执行Agent提供actor/manager/verify，前后验证且拒绝会话不匹配，个人默认入口不传selector。保留原工具schema/授权确认流程；fs及原生导出工具仍须由企业Host统一隔离，不以此选择器宣称完整沙箱。

### 专家页面成员请求复用记录（2026-09-29）
复用现有Connection fetch三路由及ExpertsManager，不新增传输。可选可信selector提供actor/manager/verify，每请求前后验证，导入流逐块重验；默认个人入口保持。需要核验原管理/导入导出回归和请求身份失效场景，完整企业执行仍待装配。

### 专家执行校验成员选择复用记录（2026-09-29）
沿用官方agent/created、agent/pre-step、Persona及SkillFilesystem，执行guard可选Host selector为实际Agent提供IdentityService/ExpertsManager/agentsHome/verify；保留官方Team父关系与专家固定修订校验，无企业依赖，个人默认保持。验收执行既有原生专家Loop/技能停用回归，完整企业装配仍待验。

### MCP连接器页面成员选择复用记录（2026-09-29）
复用Connection fetch和ConnectorManagementService，加入可选可信Host manager/verify/authorizeSession选择，阻断选择他人会话；个人默认不传selector不变。不修改官方MCP传输，实际MCP工具/凭据隔离仍需正式Host组合。

### MCP Manager成员scope复用记录（2026-09-29）
保留官方McpClient/Tools/Credentials，通过通用ConnectorManagerOptions控制示例预装、实际Agent归属判断和会话授权。成员Manager只能为接受的Agent修改选择权限，会话选择读写授权前置，默认个人无选项保持。需要实际Manager/Storage生命周期核验；正式工具、凭据scope与Docker仍待验。

### 成员MCP工具公开scope装配复用记录（2026-09-29）
复用官方Tools.schemas/get/register及Agent ctx作用域，不新造registry/执行器。成员源Registry公开工具定义注册到已admit的Agent scope，定义执行前后调用可信verify，不把成员MCP注册进全局工具。需真实官方Loop两成员同名工具验证；MCP传输/credentials实际联合仍待验。

2026-09-29 installEnterpriseMcpTools实际官方Tools+AgentLoop验证通过，两Host层隔离源注册同名MCP定义到各实际Agent scope，root无工具、A/B各返本人、撤权A拒绝。Agent setup context隔离源catalog未出现，Host层成员source通过；仅定义fixture，不是真实MCP/credentials。安装snapshot动态更新未完成。

### 成员MCP动态同步复用记录（2026-09-29）
使用公开tools/change及schemas/get/register，按定义对象差异增删Agent scoped注册，避免变更事件递归；执行前后同时核验源定义仍为当前对象，启停/替换后拒绝旧执行。生命周期effect撤销全部注册。验证实际官方Tools/AgentLoop动态删除与重注册。

### 真实MCP传输成员联合复用记录（2026-09-29）
锁定rc.2公开McpClient/McpResources与Tools，两个Host成员源分别连接实际stdio测试业务服务，使用同serverName和不同标记，复用installEnterpriseMcpTools注册实际Agent。验证真实协议握手、工具与资源读、停用和身份撤销；服务业务数据是合成测试数据，非外部生产MCP/凭据证明。

### 连接器运行名称注入复用记录（2026-09-29）
ConnectorManager增加可选runtimeServerName(id,configuredName)，传官方McpClient的实际serverName，并同步工具prefix/资源请求/会话restrict；UI定义和credential名称不变，个人默认原名。企业Host可注入稳定成员命名，不让内置插件依赖企业模块。验证类型及个人真实MCP回归、实际双成员Manager同配置名。

### 成员凭据提供方复用记录（2026-09-29）
使用锁定rc.2公开LocalCredentialProvider及createLaunchEnvironmentSnapshot；成员显式canonical root和独立credentials service，提供空环境snapshot防止宿主process/project/user环境回退。官方文件读写、记录和生命周期保持原实现。只供外置企业Host装配，不改变个人默认provider；身份授权仍由入口/Agent admission执行。验证两成员持久化、环境不回退、重启恢复，正式Profile/Docker待组合。

### HTTP MCP成员授权联合复用记录（2026-09-29）
复用官方LocalCredentialProvider、McpClient streamable-http、Tools及ConnectorManager；真实本地HTTP协议服务只按测试Authorization区分成员，验证同配置名成员授权独立。已有授权引用丢失时启动必须offline，不发送无授权请求；这也是个人连接器的失败保护，不改变无授权公开MCP。正式Profile/Docker仍未接入。

### 企业数据库授权提供方复用记录（2026-09-29）
锁定公开CredentialProvider subclass+notifyUpdated，将引用resolve/describe/set/unset委托既有企业后端MemberSecrets API，服务端保持数据库加密/成员ACL。身份verify由Host闭包提供，HTTP只发当前成员Bearer加服务间key，禁止客户端指定成员/环境fallback。个人Profile不装入此provider。记录型OAuth/API-key接口需继续实现，当前明确拒绝，不能作为完整替换发布；不假返回空记录。

记录授权续接：复用官方CredentialKey品牌/parse和notifyRecordUpdated，数据库revision CAS及删除墓碑；modify每key串行，变更闭包不自动重放，冲突明确拒绝。后端返回值仅可信当前成员端点；个人默认不接入。

服务器成员服务组合复用记录：使用已验证BackendMemberVerifier+EnterpriseMemberIdentity及官方CredentialProvider，将浏览器入站认证捕获为不可变服务端闭包，成员背景服务不读取可变request headers；同一个入站身份同时拥有身份与数据库授权scope，不安装全局企业credentials，不改个人Profile。真实Java/SQLite/MySQL联合探针改为此组合验证。

## 2026-09-29 企业数据库 KV 存储
官方复用：锁定 dsh-storage 0.1.7-rc.2 公开 StorageBackend/KvFacet/KvUnit 与 dsh-storage-domain DomainFacility；不复制 Domain/Session 实现。业务差异：企业后端以服务端登录组织/成员划分 KV 单元，数据库复用现有 JDBC，MySQL/SQLite 共用业务逻辑。先实现原子读写与版本校验，之后接官方 backend；个人 Profile 不改变。验收要求：相同单元名 A/B 数据分离、原子记录更新、停用拒绝、单元版本冲突；正式 Profile/Session 持久化尚未接入。

## 2026-09-29 企业 SessionPersistence 数据库接入
公开入口：dsh-session-persistence@0.1.7-rc.2 的 SessionPersistence/SessionHandle 与公开 materializeCreateHeader/materializeAppendBatch/assertContiguous/validateStoredEvents；Session log 保留 append-only，禁止以业务KV快照替代日志。后端仅存不透明header/events与单写者租约；组织成员取自后台登录，不从请求body取owner。先实现服务器事务数据面，再用官方validator/Service装配；验收需双成员私有、并发单写者、连续seq、冷恢复与撤权。个人JSONL提供方不变。正式Profile/Docker仍需后续验证。

## 2026-09-29 官方 AgentLoop 使用数据库会话
公开AgentFactory说明ownerCtx携带调用fiber/scope，官方AgentRegistry.create/resume必须从已验证member ctx调用，使sessionPersistence在factory读取时已选择（不能等setup之后再换）。复用同一AgentLoop，新增Host内部准入facade只校验成员/父Agent并包装官方setup/commit，不实现loop/registry/恢复算法。验收：真实官方loop生成会话日志入SQLite/MySQL，后台与官方冷resume回放、成员拒绝跨会话。正式Remote/Profile装配仍需补齐。

实际公开包运行证据修正：单root AgentLoop的create/resume从其runtime.ctx解析sessionPersistence，caller ownerCtx只拥有生命周期；member caller scope不能切换该provider，真实HTTP验收无数据库session snapshot（失败）。不用patch上游或全局current-user代理；在同一Host进程内每个已准入登录scope按需实例化官方Agents/AgentLoop服务对象，并隔离agents/agentLoop service键，使用既有成员sessionPersistence。不是独立容器/进程；factory/loop代码仍全部官方。默认个人root组合不改。普通SessionController/Remote必须选该已准入scope。

### 数据库会话实时事件接线（2026-09-29）
锁定 rc.2 的公开 SessionPersistence/SessionHandle 没有通用 writer 插件导出；发布包 JSONL provider 的 install 自己监听公开 session/event、session/flush、session/disposed，AgentLoop 仅处理发布前后缀。本数据库 provider 需要实现相同公开事件契约的数据库接线，不复制 JSONL 缓冲/文件算法。监听安装在已认证成员的 Scope，写入只交给该 provider 已拥有的 SessionHandle；禁止全局按 session ID 分派。验收为实际官方 AgentLoop -> Java HTTP -> SQLite/MySQL 的消息保存、恢复及跨成员拒绝。

验证结果：身份插件构建通过；启用 WORKDSH_NODE_BIN/WORKDSH_ROOT 的 DatabaseCredentialsHttpTest 实际执行 1 项（无跳过），原生 AgentLoop 并发 A/B 会话消息落 SQLite 后原生恢复成功，跨成员 stat/resume 拒绝。临时 Docker MySQL 8.4 的 MysqlEnterpriseTest、DatabaseCredentialsMysqlHttpTest、MemberStorageMysqlTest 全部通过，独立测试容器清理，现有部署未改变。此证据仅覆盖已认证 Host 内部服务组合，不代表正式浏览器 Remote/Loader/Profile 已上线。

### 浏览器登录运行服务生命周期（2026-09-29）
官方复用：公开 Cordis Fiber/ctx.effect 与 dsh-scope createScope，原生 AgentLoop/Agents 及 SessionPersistence。需补企业差异：同一登录的并发 HTTP/WebSocket 请求复用一份成员服务，凭浏览器登录 cookie 的服务器端摘要索引，不能用客户端 member ID 选服务；不同登录不可共用可变身份；注销/账号停用/Host teardown 撤销登录 Scope 和运行服务。这里只缓存服务对象，不创建进程/容器，不实现调度器。接入后续官方 Remote 请求选择器；当前验收真实 Java 鉴权、并发 admission、缓存身份、退出拒绝和 B 保持有效。

登录 Scope 验收：插件 build 与 14 项单元/HTTP 基础测试通过。启用实际 Node 子进程的 SQLite HTTP 集成及临时 MySQL 8.4 三项集成测试均执行通过，无跳过。同一登录两个并发 pool.get 返回同一 Runtime；注销 A 后 pool.get 拒绝并销毁 A Scope，原 reader 返回官方 SessionHandleClosedError，B 的 pool.get 返回原 B 对象且数据仍可读。正式浏览器 Remote 与部署入口尚未接入，不能据此宣称 Docker 闭环。

### 原生会话服务成员装配（2026-09-29）
公开面：dsh-session 默认 SessionStore、dsh-session-projection 默认 projections、dsh-agent 默认 registry、dsh-agent-loop 默认 factory、dsh-session-query-sqlite 官方 :memory: 派生索引。成员隔离的是同进程服务对象和数据库认证，不是新执行器。官方 SessionController 直接调用 ctx.agents.create/resume，不能绕过原 wrapper 后丢失身份 setup，所以把 admission 放到成员官方 registry 子类的公开 create/resume；facade 仅初始化并调用它。成员 SessionStore/projections 也独立，禁止根 live registry 被多成员读到。query 将后续装配到同一成员 Context，以数据库 persistence 为唯一 durable session source，内存 SQLite 仅为可重建搜索索引，个人默认 Profile 不改。验收含同 ID 两成员 live registry 独立和真实数据库恢复。

原生 registry/查询装配验证：在真实 Java 鉴权+数据库下，两个成员创建相同 logical session ID，调用官方 registry create（非外层 facade）和原生 Loop，独立 SessionStore/Agents 中只包含本人对象；root live store 不含成员会话。冷 query、:memory: 官方 FTS 查询只含本人的消息。异成员 parent Agent 拒绝。SQLite HTTP 1 项、MySQL 8.4 三项集成实际执行通过，14 项身份测试与 build 通过，现有部署未改。Scope 子 Fiber 隔离依赖失败通过公开 ctx.extend 保留已注入成员服务实例修复，未编辑已发布包。正式 controller/gateway 的 dispatch 仍待装配。

### 官方 Gateway 成员接收对象选择（2026-09-29）

本轮实际执行 SQLite HTTP 1 项与临时 MySQL 集成通过。测试使用官方 SessionController/Typert 生成描述符与 Gateway.invoke，保留已注入公开 Context，list 返回本人会话，异成员 projections 返回 null，未认证调用拒绝。workspaceRegistry 等非历史依赖是探针替身；仅证明 Host 内部 receiver 分派，不证明真实 HTTP/WebSocket 或产品 Profile。个人配置与现有 Docker 部署未改。
官方公开面：Cordis Context.extend/get、dsh-api-gateway TypertGatewayService 使用已注册生成描述符并从 Context.get 解析 receiver。普通 session namespace 没有 wire Context 参数，不能凭 session ID 选择用户。业务差异：服务器 admission 先 pool.get(cookie)，AsyncLocalStorage 保存该操作的成员 Context；Gateway ctx.get 仅对显式成员服务 key 返回该成员实例，其他基础依赖保持原 Context。call-derived invocation 传到成员 Context，严格类型、RPC 编解码、WebSocket mux 仍完全由官方 Gateway 负责。每个成员 Remote 方法调用前后验证固定登录；流每帧验证；请求作用域关闭后不能继续选择对象。未认证请求无 root 业务服务回退。正式 SessionController 各依赖还需装配，先用真实数据库 SessionQuery 和官方 Gateway 验证 receiver 选择，不把测试 Remote facade 当产品入口。

### 2026-09-29 Remote 流生命周期补强
公开面仍为 Gateway 返回的 AsyncIterable 和 Context.get，不改变协议。发现 run 在返回异步流时立即关闭登录调用作用域，实际消费帧发生在返回之后，无法继续成员 receiver 选择。修正为每次 iterator 拉取/关闭恢复已准入 AsyncLocalStorage 上下文，拉取前后重新验证登录，完成、异常或取消时关闭作用域并释放 iterator。验收包含 A/B 并发流、调用返回后的消费、撤权后的下一帧拒绝和取消释放；这些单元测试不能代替真实 HTTP/WebSocket 联调。

真实官方 follow 补充：Gateway 对 stream 描述符同步取迭代器，企业 receiver 包装不可统一改为 async 函数；现从公开 typert.local 描述符判定 mode，流保持同步返回 AsyncIterable，验证发生于消费。SQLite HTTP 探针已使用真实官方 SessionController.follow + Gateway.stream 读取同 ID 两成员数据库日志，首帧只含各自 SAME_ID_PRIVATE 内容并主动取消。身份插件 build、16 项测试通过。其他 Controller 依赖仍为测试替身；物理 HTTP/WebSocket 接线尚未完成。

### 2026-09-29 企业 WebServer 与成员 Remote 上下文连接
复用公开 WebServer.register/registerFallback/registerUpgrade 和现有 enterpriseWebAdmission，不新增 RPC/mux。新增可选 admitted-operation 回调；登录池在回调内确定不可变成员并装配该成员 API Context，再由 EnterpriseMemberRemoteContext.run 覆盖实际路由和 socket event 生命周期。认证失败不进入业务 handler。先在真实 Java/SQLite 后端联合探针中把官方 Gateway mux 的 follow 接到两个成员 Context；Connection 的 Peer admission 仍须正式装配，不把测试替身认作生产验收。

SQLite 实测结果：新的 enterpriseMemberWebAdmission 已用于真实 TCP HTTP 与 WebSocket 两个登录；官方 Gateway mux + SessionController.follow 从后端数据库得到各自首帧，无登录/已退出登录升级 401。先通过旧 socket 尝试新的 follow（未先发 HTTP 清理请求），A 返回 error、B 返回 item，证明旧 socket 不能继续取得数据；之后 HTTP 401 清理 A Scope。Controller 依赖替身及 Connection operator admission 替身仍明确保留在探针中，不是正式产品安装项。

同一新增 HTTP/WebSocket 探针已在临时 MySQL 8.4 完整执行通过；MysqlEnterpriseTest、DatabaseCredentialsMysqlHttpTest、MemberStorageMysqlTest 各 1 项，无失败/跳过。临时容器清理，现有部署未重启。身份插件 build 与 16 项测试通过，改动相关 diff/脚本语法检查通过。

### 2026-09-29 官方 Connection 正式接入前置
复用 dsh-client-connection@0.1.7-rc.2 公开 apply/HostConnectionService/OperatorPeer 与公开 CredentialProvider。官方 Connection 初始化需要持久 browser-session 签名记录，此记录属于整套服务基础设施，不能放入 A/B 私有授权，也不能改写官方 BrowserAuth。企业后端新增仅服务间 key 可访问、固定 client-connection/browser-session 的加密传输记录与 revision CAS；成员端点不暴露它。Connection 私有隔离 Scope 的 CredentialProvider 仅承接这一个基础设施记录，根 Context 不安装此 provider，成员私有模型/MCP授权继续使用已认证成员 provider，无本地或环境回退。验收要求真实官方 Connection HTTP RPC/Host-Origin 拒绝、实际 mux及SQLite/MySQL、服务重装后签名记录不变。个人 Profile 不装此提供方。历史数据库升级仍需后续迁移，当前只更新新建 schema。


### 官方 Connection 真实通信验证（2026-09-29）
已以公开插件入口安装正式 dsh-client-connection，移除探针中的 Connection admission 替身和自定义会话查询 HTTP 路由。浏览器传输签名使用独立基础设施 Scope 的数据库 provider，根 credentials 仍为空、成员 provider 仍独立。真实 /api/session/list RPC 和 /api/remote.mux 的官方 follow 验证 A/B 数据隔离；缺少登录返回 401、外部 Origin 返回 403，伪造成员头不能改变身份。注销 A 后先在旧 socket 新开流得到 error，B 得到 item；后续 A HTTP 返回 401。第二份官方 Connection 安装读取同一数据库签名记录后仍接受既有浏览器 cookie；成员无服务 key 不能读取传输记录，过期 revision 写入拒绝。
验证：SQLite DatabaseCredentialsHttpTest 1 项、MySQL 8.4 MysqlEnterpriseTest/DatabaseCredentialsMysqlHttpTest/MemberStorageMysqlTest 各 1 项实际执行通过，无跳过；身份插件 16 项测试通过。临时 MySQL 容器已由脚本清理，现有部署未改变。SessionController 的 workspace/fs/附件等依赖仍为探针替身；全 Remote 命名空间、正式 Loader/Profile、历史数据库迁移、Docker 单服务和个人完整回归未完成。

### 成员附件服务真实装配前置（2026-09-29）
复用公开 LocalAttachmentStore 插件类、Cordis plugin/inject 生命周期和已有 enterpriseMemberRoot。将企业附件选择器从直接构造服务改为成员隔离 Scope 的正式插件安装，缓存安装 Promise 避免并发重复注册；数据库通信探针将 SessionController 的附件替身换为真实成员 AttachmentStore，以原始字节保存/读取和跨成员引用拒绝验证。文件系统、上传 Controller 和工作区仍另行装配，不能把此项算作全部附件/工具授权完成。个人默认 Profile 不改变。

成员附件结果：access build、附件集成 2 项、SQLite DatabaseCredentialsHttpTest 1 项、临时 MySQL 8.4 联调 3 项通过，无跳过。Controller 的真实官方附件服务按后台已认证成员选择固定目录，原始字节可读，另一成员同引用拒绝。安装中身份变化也拒绝。现有 Docker 与个人 Profile 未变；尚有其他 Controller 依赖替身，不宣称正式整套装配完成。

### 未装配 Remote 服务禁止全局回退（2026-09-29）
公开面：RemoteInvocation.service、Context.extend/get 和 Gateway 接收实例解析。原生 Gateway 最终在带 invocation 的 Context 上取得服务实例；企业成员 receiver 选择器对此处显式检查：未声明成员服务不得调用全局实例。基础依赖查询仍可使用原 Context，不改个人 Gateway，也不另造协议。验收为真实官方 Gateway 的已注册全局测试 namespace 调用被拒绝且方法执行计数为零；现有成员 session HTTP/mux 正常。正式资源服务逐项装配前保持拒绝，不能以此拒绝替代最终功能实现。

上述门禁验证：身份 build、17 项测试通过；SQLite DatabaseCredentialsHttpTest 1 项无跳过通过，实际官方 Gateway 对已注册且绑定可调用全局测试 namespace 在最终 receiver 获取时拒绝，方法执行次数为零，现有成员会话 HTTP/mux 与私有附件继续通过。MySQL 本轮未执行；Docker/正式文件上传等装配未完成。

### 官方 Fetch 路由成员分派前置（2026-09-29）
公开 Connection.fetch.register 由每个 FileUploads 服务注册固定 /api 路径；共享 Connection 中直接安装每成员实例会重复占用路径。新增仅企业装配用的注册协调器：每个路径在官方 Connection 注册一次，按当前服务器准入的不可变登录身份分派已注册成员 handler；不读取浏览器 member ID，不实现 HTTP 编解码/上传算法。成员生命周期撤销自身 handler，最后一个 handler 撤销官方路由；Host teardown 全部释放。该协调器不改变个人 Profile，后续 FileUploads 安装复用它。

Fetch 协调器接线结果：通过公开 ctx.connection.fetch 注册，成员隔离 Connection 视图只替换 fetch 注册表，其余通信能力保留官方对象；同进程每成员官方 Commands/FileUploads/默认模型/附件服务由 Cordis 安装。SQLite 真 HTTP 上传及冷会话恢复成功；同 ID A/B 上传字节、文件引用、回执分别私有，对另一成员唯一会话 ID 的上传拒绝。默认模型服务来自公开 dsh-agent-default-model，不伪造 currentSelection。18 项测试、身份 build、SQLite 1 项和临时 MySQL 三项联调通过无跳过。仍是联合探针装配，fs/workspaceRegistry 替身、正式 Loader/Profile 与 Docker 尚未完成；个人未改变。

### 成员官方 Storage Hub 与 Workspace 装配前置（2026-09-29）
复用公开 Storage/BackendRegistry、storageBackendServiceKey、DomainFacility 及 WorkspaceRegistry。认证成员 Scope 安装独立 Storage，注册现有 EnterpriseDatabaseStorage，生命周期注销/关闭；成员模型/会话/业务域不回退 root backend。Workspace 的官方 spec 使用默认 single layout，可直接复用该 backend，不改变官方数据定义。联合探针将 workspaceRegistry 替身改为实际官方域服务，验证工作区配置和归属存入成员数据库；fs 服务仍需独立成员路径授权。个人 Profile 不安装此组合。

工作区结果：成员独立 Storage Hub 和 readiness key 已接入实际 admission，backend 由成员 Scope 注册/关闭。实际官方 WorkspaceRegistry 创建 A/B 私有目录记录，对方 get 返回 undefined；重新 admission、重新装配 Domain/Workspace 后恢复 A 标题而看不到 B。SQLite 1 项、MySQL 8.4 三项、18 项身份测试与 build 通过，无跳过，临时容器清理。fs 仍未接入，现有 Docker 未更新，不能将数据库工作区可见性等同于文件执行隔离。

### 成员文件服务边界前置（2026-09-29）
公开 LocalFileSystem 是 cwd 解析默认值，不是权限边界。企业专用子类在 resolve/每次实际 IO 检查固定已认证成员目录、真实路径与自身签发的 FsTarget，不接受另一成员目标对象；调用前后及流帧复验身份。仍复用官方本地 IO/版本/原子写实现。此应用边界不是 OS sandbox，外部任意 shell/本地进程改路径竞争另需执行隔离，不能宣称覆盖这些操作。个人仍原 LocalFileSystem。

文件服务结果：access build、成员文件集成测试通过，覆盖签发后目标替换、未拥有目标、越界路径/符号链接、撤权后的流拉取和写入拒绝。联合探针实际安装每成员 FileSystem，移除最后 fs 替身，官方 SessionController 所需服务均有实际实例。SQLite 1 项、MySQL 8.4 三项通过，无跳过；仍使用固定模型探针，无真实 DeepSeek/浏览器 UI/Docker 验收。应用真实路径检查不消除 OS TOCTOU/硬链接和任意 shell 访问，不能宣称执行隔离完成。

### 正式成员 Session API 组合前置（2026-09-29）
将联调脚本重复的 Cordis 装配提取到 access 的显式 enterprise-session-api 子路径。复用官方 SessionController/Typert/Workspace/Commands/附件/模型配置插件入口；提供固定已认证 IdentityService、成员 Agent Context、服务器根目录与官方 Connection 的成员 Fetch 注册表。不依赖 identity-enterprise 内部类型，业务插件无企业依赖。组合仅服务装配，不实现新 Loop/通信/业务功能；不会自动安装到个人默认 Profile。联调改为消费该公开子路径，后续企业 Profile 复用相同入口。

正式组合结果：已实现显式公共子路径并由实际数据库联合探针消费，access build 和 SQLite DatabaseCredentialsHttpTest（1 项，0 失败/跳过）通过。服务装配已不在探针重复实现；仍未部署 Docker，不代表完整 Profile 或操作沙箱完成。

### 企业服务器组合入口前置（2026-09-29）
身份提供方显式 server 子路径组合既有 RuntimePool、Web admission、官方 Connection 和成员 Fetch 路由，按已验证登录缓存成员服务 Context。成员 Session/业务装配通过调用者函数注入，不横向依赖 access 或业务插件。该组合复用官方 WebServer/Connection，不新增监听器或 RPC 协议；个人默认入口不引用它。联合探针将消费此入口，Profile/Docker 仍需接线与验收。

服务器组合结果：身份 build、真实 SQLite DatabaseCredentialsHttpTest 1 项及临时 MySQL 联合退出0，探针消费 EnterpriseServer 公共 server 入口并验证相同登录 Context 缓存。现有 Docker 未更新；官方 Loader/Profile 与客户端资源接入仍未完成。

### Profile 可加载 Host 插件前置（2026-09-29）
access 的 enterprise-host 显式子路径导出 Cordis apply，组合 identity-enterprise/server 的公开入口和 enterprise-session-api；不导入提供方内部文件。企业专用 Profile 才配置后台 URL、服务密钥、成员数据目录、模型及 Web 监听；个人默认 patch 不变。复用官方 TypertRegistry/Gateway/WebServer，未复制 Loader 或 Connection。该最小装配尚不包括业务插件、浏览器静态资源及任意执行隔离。

Host 插件结果：通过真实 Cordis plugin 安装与官方 Connection/Gateway/WebServer 启动销毁验证；修复 inject 外 Connection 获取错误。SQLite 联合1项通过，build通过。尚未验证官方 Loader 配置文件、浏览器资源与 Docker。

### 官方浏览器静态资源装配前置（2026-09-29）
企业 Host 可选 distIndex 交由锁定 dsh-host-frontend-static 公共 apply 挂载；路径由服务器 Profile 确定，不接受浏览器输入。复用官方 Connection index authorization/render，企业 admission 仍在 WebServer fallback 前执行；不复制 HTML 静态服务。公开类型证据来自发布包 index.d.ts。测试使用实际官方前端制品，正式 Loader 的 Client 插件注入另需验证。

前端挂载结果：真实官方前端 index 经官方静态插件在企业Host服务，匿名401，B登录+Connection bootstrap303后200返回HTML；SQLite联合1项通过。Client boot/浏览器/Loader Profile及Docker未验。

### 企业专用 Profile 配置前置（2026-09-29）
使用官方 dsh --profile/--dump-config 和空 bundles Profile，显式加载 llm/systemPrompt/tools/企业Host，不继承 base/web 的本地凭据、JSONL、全局 SessionController/fs/工作区。服务器 env 供部署参数，服务key保持表达式不写入制品。第一份Profile只验证Host组合；官方 ClientModules 读取 Loader 双端条目，手动plugin子服务不会自动形成完整browser boot，须继续处理该公开集成差异。禁止把此Profile配置审计称为完整客户端。

Profile组合结果：实际官方 CLI 临时空 bundles Profile 的 dump-config 通过，明确不加载个人 local credentials/JSONL/fs 或共享 SessionController。环境服务密钥表达式未求值。未启动正式 Profile 或部署Docker；浏览器双端条目仍待装配。

### 企业 Web 双端组合适配前置（2026-09-29）
发布包 ClientModules 只扫描 Loader 双端条目；企业成员 SessionController 等在认证后的 Scope 内，不能为生成浏览器图再创建全局共享 Controller。新增外置 provider enterprise-web：Host 只调用已有公开 enterprise-host；浏览器制品按锁定包 /client 公开入口原样装入 Connection/Gateway/FileUploads/SessionController 的注册模块，再通过公开 Cordis ctx.plugin 安装它们。复用官方客户端 exports，不复制 Renderer、协议或业务逻辑；包内记录来源版本/hash与MIT许可证。该适配包仅企业专用Profile显式安装，个人默认/发行清单不加入。必须验证真正浏览器boot，制品构建不代表可用产品。

双端适配结果：六个公开client制品原样构建成功，实际官方ClientModuleSystem成功导入适配器和所有模块，测试脚本 scripts/probe-enterprise-client-modules.mjs。尚未执行插件apply/浏览器UI；未更新Docker。企业身份peer为optional，个人默认入口无新企业插件。

### Loader 客户端图联合前置（2026-09-29）
真实Java探针以官方Loader公共root.update装载 enterprise-web与client-modules，读取实际graph并获取authenticated index检查__DSH_BOOT__注入及graph资源返回。官方Loader解析baseUrl指向企业提供方包，不加载个人Profile。用实际Connection bootstrap与成员B登录；配置不输出密钥。这个验证不替代完整官方CLI Profile或浏览器。

Loader联合结果：实际官方Loader安装企业包、ClientModules及原生基础UI条目，真实成员B认证index注入__DSH_BOOT__、graph含企业/Session/Conversation，所有batch资源200。SQLite联合1项通过。未执行浏览器视觉/交互，未更新Docker。UI只复用官方owner与发布制品，未改自有样式；视觉对照未执行。

### 真实浏览器启动前置（2026-09-29）
Playwright读取Loader实际生成的官方HTML/boot/script，不替换网络或DOM，使用Java后台B登录及官方Connection cookie。检查原生输入框及pageerror/console启动错误，截图只含测试数据。匿名与其他成员授权仍由已有HTTP探针验证；不将界面出现等同业务插件完整。

### 成员原生 Workspace Remote 前置（2026-09-29）
真实浏览器报告缺workspaces服务，复用官方api-workspace-controller/client与成员Host WorkspaceController。每成员隔离workspaceController，使用已有私有WorkspaceRegistry与明确成员Documents根，Gateway只在认证作用域选择该实例。官方Controller默认Workspace初始化无需个人HOME。根Typert仅注册公开schema，不安装全局WorkspaceRegistry/Controller。检查目录创建路径实际边界仍待单独业务验证。

### Enterprise browser Settings API boundary (2026-09-29)
Published dsh-api-settings-controller exposes SettingsController and public Typert schema. SettingsForms edits the process Loader Profile; mounting it for members would expose/change server composition. Enterprise member API will inherit the official Controller, advertise no editable server Profile and refuse Profile mutation/native document opening. Member preferences remain browser-owned; member model/plugin configuration is not implemented by this boundary. Credentials Controller uses the existing isolated member credential provider. Verify actual browser bootstrap and HTTP refusal, not a mocked describe route.

### Shared enterprise Docker candidate packaging (2026-09-29)
Use the published official @deepseek-ai/dsh CLI and the independent empty-bundle enterprise Profile, with owned packages installed from their actual pnpm pack tarballs. Build context is a closed list of package artifacts, generated dependency manifest, enterprise patch and launch script. No developer Profile, HOME, accounts, cookies or service keys are copied. One image/one shared DSH process serves all members; Java database/admin is separate. This candidate still needs CLI/runtime/real model/business plugin acceptance before replacing current endpoints.

### Official browser connection readiness failure (2026-09-29)
Real browser websocket frames report gateway/service-unavailable for $events. The official Session client refreshes its catalog after the Gateway event-stream generation connects; plain HTTP send worked while readiness never completed. Reuse existing enterpriseGlobalEvents registration (no unscoped facts/events) to supply the official Gateway's supported stream seam. This is deliberately a silent global stream; member notification and approval/question forwarding remain required work, not completed by this fix. Verify sidebar reload/reopen and no cross-member event publication; do not mount the official unscoped Host allowlist on root.

### Native forwarded-event scope review result (2026-09-29)
Published TypertGateway.registerRemoteEvents consumes one producer on registration; broadcastRemoteEvent sends every emit frame to every connected event client of that Gateway. It is NOT a request-local factory despite the source type description. Installing root dsh-api-remotes therefore leaks member notifications. A silent root source eliminates missing-$events faults and initializes catalog, but the real browser sending/reopen test then fails (new blank session selected, prompt request observed, reply not shown). Required next: scope actual official Gateway/event owner per admitted member while multiplexing official RPC intercept and WebServer upgrade registrations on one physical shared server. No per-member process/container; no copied mux implementation; do not use an empty event source as completed functionality.

### Enterprise container non-root directories (2026-09-29)
Actual base image run with UID/GID 10001 fails mkdir /state/members with EACCES. Provision the enterprise-only state and HOME directories during image construction and assign them to the runtime UID; keep installed package artifacts read-only. An externally mounted volume still needs compatible ownership. This changes deployment preparation only, not personal storage or upstream code. Verify with the same base image and runtime UID before claiming startup.

### Member Gateway transport registration seam (2026-09-29)
Use public HostConnectionRpc.intercept and WebServer.registerUpgrade to multiplex registrations from actual per-member official Gateway instances. Selection uses only the already authenticated AsyncLocalStorage identity; request payload never supplies ownership. Preserve handler arguments, official websocket mux and Connection admission. Registrations belong to member scope and are removed independently; the last owner removes the physical registration. This is an adapter of public registration surfaces, not a copied transport or separate member server. Verify simultaneous member dispatch, withdrawal and anonymous refusal before integrating Gateway/event producers.

### Member event producer admission (2026-09-29)
The public api-session Controller emits its notifications without a dispatch receiver. Plain session-id database filtering is insufficient: different members can own the same session id. Enterprise composition supplies the public dsh-scope scopeTarget receiver for api-session emits via a Context extension, and member sources require the exact member ancestor plus database ownership before forwarding native arguments. Untagged global notifications are refused. Real official Gateway retains queue/framing/transport; approval/question and other plugin forwarded events are not implemented by this source. Test identical session ids across members and root emits, then actual browser refresh/reopen; no personal entry changes.

### Official dependency capture correction (2026-09-29)
Fiber.await exposed startup failure hidden by loader.await alone: cannot read webServer without inject. Capture actual Connection, WebServer and route registries inside inject([connection,webServer]); pass captured WebServer with the member registration adapter, rather than dereference plugin ctx later. Member event admission also requires sessionPersistence in its injection declaration; its absence terminated $events after first notification. Browser rerun now shows fixture model reply and reaches reload; remaining reopen selector assumed session-id title and did not match native sidebar. Verify actual title and persisted content before accepting reload.

### Official CLI profile filenames and generated root (2026-09-29)
Published dsh/profile-boot prepareProfile writes cordis.yml on every launch, and loadProfile reads cordis.patch.yml. Docker copied profile.patch.yml under its source filename and denied runtime writes, so the composed Profile would be empty or fail before Host admission. Copy the source to cordis.patch.yml; precreate a runtime-owned cordis.yml while keeping installed artifacts/config root-owned. Verify real official CLI dump in a fresh enterprise-only home and non-root file permissions. Personal HOME/Profiles remain untouched.

### Official CLI startup acceptance is HTTP readiness (2026-09-29)
A fresh isolated enterprise Profile using the actual published CLI and owned Host reached plugin loading but its deliberately short fixture service key was rejected by EnterpriseTransportCredentials. CLI reported an inactive entry and exited zero. This is a failed startup probe, not a successful server launch: require actual HTTP readiness and valid backend transport-record setup; neither CLI exit zero nor dump-config proves a running server. The temporary Profile was removed and no personal HOME was used.

### npm candidate actual CLI required peers (2026-09-29)
Actual Linux r4 Docker launch failed before Profile load: dsh-app-boot imports cordis-plugin-group, which was present only in npm overrides, not dependencies. Published rc.2 app-boot declares group ~1.0.4 and include ~1.0.9 as required peers. Add exact explicit packages matching the published manifest/root resolution; keep personal manifests and upstream unchanged. Acceptance must run the npm-installed container rather than rely on pnpm development peer availability.

### Member-admitted official browser bootstrap entry (2026-09-29)
Shared enterprise deployment needs a login-to-DSH handoff without per-member runtime grants. Register an owned /workdsh/enter WebServer GET route behind existing live backend member admission, revalidate the admitted member and redirect using the published Connection.authenticatedUrl for an explicitly configured public origin. Official Connection owns launch-token exchange, signed cookie and client transport; no copied signing/session protocol. Reject origins outside HTTPS or loopback HTTP, root-path/userinfo/query/hash and mismatched Host. The user-entry proxy must scope its HttpOnly backend cookie to the user origin root; admin authentication remains separate. Verify actual CLI/member handoff to authenticated official HTML and refusal without member cookie before Docker entry replacement.

### Recursive published dependency/required-peer packaging audit (2026-09-29)
Actual r5 Linux imports found missing dsh-sandbox from dsh-tools and dsh-session-query from SessionController. Audit dependencies and nonoptional peers transitively for every included official package using actual installed published package manifests. Explicitly pin discovered required peer versions; reject DSH family mismatches and missing manifests instead of relying on development pnpm peers or npm override installation. Official packages remain published npm artifacts, not copied runtime source. Validate the resulting npm-installed image's public imports and actual CLI boot.

### Actual npm-installed Linux Docker acceptance milestone (2026-09-30)
The recursive peer audit produced r7 and the actual official CLI now starts inside one shared DSH container against separate Java/SQLite TLS and user-ingress containers. Two independent Chromium login contexts reach official UI through the owned entry plus Connection bootstrap. A/B native create and projections/list use database ownership: own projection baseline exists, cross-member lookup returns the documented null value, and lists exclude other member ids. Logout A denies it while B survives reload. No model call or business plugin claim: cli-smoke adapter is not installed, UI remains official English/DSH-branded, and old endpoints/data were not replaced. See /tmp/workdsh-docker-browser-private-sessions.log and both browser screenshots.
