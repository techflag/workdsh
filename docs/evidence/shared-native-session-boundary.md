> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 单服务原生 Session 隔离接入审查

2026-09-29；核对已安装公开发布包 `@deepseek-ai/dsh-api-session-controller@0.1.7-rc.2` 的 exports、公开 types 和发布 JavaScript，不修改上游。

## 当前事实

SessionController 是官方 TypertRemoteService，拥有 `session` namespace。当前 SessionAccessBridge 是另一个服务；仅让插件调用它不能保护直接 `remote.session.*`。官方构造器还在 fileUploads 注册独立 Agent resolver，直接调用内部 Agent controller；给公开 resolveAgent 增加检查也不能证明上传路径被保护。

|路径|隔离要求|当前证据|
|---|---|---|
|list|读取前后的可信身份；仅本人归属|Bridge 用例通过，原生 Remote 未接入|
|search|搜索前限制可搜索 Session；结果过滤不等于防止读取|未接入|
|inspect/page/projections/attachment|读取前校验归属；旧账号响应不可交给新账号|inspect Bridge 用例，其余未接入|
|create/fork|服务端绑定新 Session；fork 源检查及新归属|Bridge create 已有；原生 Remote 未接入|
|prompt/selectModel/rename/updateQueue/cancel|每次控制操作校验当前账号和 Session|未接入|
|follow|订阅前检查，持续撤权、断开与后续帧检查|未接入|
|control|按成员过滤 baseline projections/status 及每个更新帧|未接入；接口本身没有 sessionId 参数|
|api-session added/activity/error/removed/status|向每个连接只推本人 Session；不能凭全局广播泄漏摘要|未接入；发布包构造器向 Context emit|
|fileUploads resolver / fileReferences / mediaReferences|不能绕过主 Session 检查；上传路径和文件根须隔离|未接入|
|modelCatalog / initializeDefaultModel|共享模型目录与账号设置分别判断，避免改全局默认影响他人|待审查|
|openWorkspacePath / workspacePathApplications|企业 Web 不开放宿主任意路径，个人桌面能力保留|待接入|

官方 TypertRegistry 公共 local 注册接口提供 get/list/subscribe；register 明确拒绝重复 endpoint。没有在已读 types 中发现通用 invocation 鉴权 middleware。不能靠重新注册同名 Remote 绕开这个约束。公开 SessionController 类可继承，但必须验证官方生成调用会使用子类覆盖方法、内部调用和子服务旁路、以及官方生命周期仍保持。不能复制 SessionController/Remote 实现。

## 下一步验证

在隔离测试 Profile 中使用官方 SessionController 及发布包生成 Typert contribution，验证 subclass 方法是否被 native Remote 分发选中；同时测试 fileUploads resolver 和 control/events 的旁路。接入前统一形成方法与推送覆盖矩阵，未有策略的企业入口拒绝，个人 Profile 继续原官方组件。当前 Docker 双成员环境保留，不用已有 Bridge 或认证探针结果替代原生端到端验收。

## 归属检查实现与原生分发探针

新增内部 `packages/plugins/access/src/enterprise-session-controller.ts` factory，继承官方 Controller，对 inspect/page/projections/attachment 检查读取前后身份与绑定，list 过滤本人。page 实际参数为 SessionAddress；子 Agent 要求父、子均有可信归属，后续需接通官方子 Agent 创建绑定，不允许以知道父 ID 任意读取子 ID。

`probe-native-session-dispatch.mjs` 在官方生成 contribution + Gateway 上调用非本人 page/projections/attachment，均 Session not found；inspect 同样拒绝。当前构造存储依赖 fixture，未证明本人成功读取/真实文件读，也未接入生产。factory 仍继承未加策略的写操作与流方法，因此禁止安装到公开企业 Profile，待矩阵所有路径完成。

2026-09-29：子类增加 prompt/rename/selectModel/updateQueue 与 cancel 归属检查，官方 Gateway 五种跨成员写请求均在官方业务操作前拒绝。cancel 同步检查请求级 profile；其余异步操作返回前重查仅防止向变更身份返回结果，不宣称撤销已经提交的操作或运行中 Agent。access 编译与 7 项 Bridge 回归通过，包含个人历史读取。仍不能公开完整企业 Profile，需继续补创建/搜索/推送/上传与执行空间。

2026-09-29：create 在官方创建前绑定服务端成员，显式 ID 不允许接管他人或未绑定历史；fork 源归属检查，官方复制后绑定新 ID。Gateway跨账号create/fork拒绝探针通过。仍待本人真实创建、workspace/cwd根隔离和fork发布/绑定之间顺序验证；fork不能仅凭返回新ID绑定就宣称通知无泄漏。未安装到Profile。

2026-09-29 正向强化：native-dispatch移除自定义假list结果，使用真实官方SessionStore创建A/B内存Session，原生Controller list via Gateway + inspect 对本人成功，两账号返回各自唯一记录。保留跨账号拒绝。目录sessionQuery/projection为fixture，未涉及磁盘持久化；这比构造/拒绝探针更强，但仍不证明完整浏览器和文件隔离。

## 企业成员通知 Remote 公开扩展记录（2026-09-29）

任务：单服务多成员通知隔离。锁定发布包 dsh-typert-protocol 0.1.7-rc.2 的公开 TypertRemoteService、Remote({mode:stream}) 与 Gateway source discovery；现有成员通知 Cordis 探针已通过。新增内部独立 namespace，不复制传输，不接入个人 Profile。验证官方 Gateway 订阅及撤权；全局 $events 禁用、WebSocket mux 和 Client 消费仍须另验。

官方 Remote 通知实测：内部 factory 使用公开 decorator 和 service binding，官方 Gateway source-mode 识别 namespace 并执行 stream；两个 ALS fixture 主体各收本人，撤权后 A 拒绝而 B 正常。编译及 probe-member-session-remote 通过。身份为 fixture、非 WebSocket/浏览器测试，不证明请求生命周期贯通或原 $events 已替换。没有添加可加载企业入口或改变个人 Profile。

真实 WebSocket 通知验证：官方 mux /api/remote.mux、两个ws连接验证成员流。首次出现升级后ALS丢失，已在企业WebServer接入socket.emit公共边界绑定，不改官方帧协议。旧socket被撤销后重新登录不能复活，B不受影响。成员验证和Connection admit为fixture；完整真实认证、浏览器消费与全局广播退役仍未验证。

## 企业全局事件装配扩展记录（2026-09-29）

公开 API：Gateway.registerRemoteEvents（rc.2）是唯一应用事件源注册入口；官方 api-remotes 的 apply 无配置选项，公开 API_REMOTE_FORWARDED_EVENTS 包含会话、凭据、settings、审批/问题等成员敏感事件。企业组合需替换该事件源装配，不能加载官方全局源再靠前端过滤。内部企业源保持 $events ready/lifetime，仅不广播业务事件，成员通知由独立官方Remote流承担。审批与其他业务事件必须逐项成员化后再开放。个人 api-remotes 不改；没有安装入口/部署宣称。验证真实WebSocket ready无敏感广播、成员流继续工作、重复装配拒绝。

企业事件装配探针通过：真实Gateway/WebSocket $events仍返回ready且不泄漏home，Session/credentials/settings不广播，成员Remote通知继续按owner分发，重复源注册拒绝。该内部装配不接个人Profile。身份/Connection为fixture；审批/问题暂不转发，原生Client仍需消费接入，不能据此部署完整企业功能。证据enterprise-global-events.json。

## 企业客户端通知消费公开扩展记录（2026-09-29）

核对rc.2公开ISessions：refresh与列表含running可供业务贡献，handleSessionStatus/Added等为具体实现transport入口，未在公开/client导出，禁止强转私有方法。新增内部enterpriseSessionClient，使用官方RemoteStream生命周期、每次成员通知调用公开refresh，从Host拉权威列表，不建第二会话缓存或复制事件分发。错误显示回调由企业Client装配提供，审批/Session错误提示尚未补。探针加载发布Gateway真实browser bundle导出的RemoteStream，加官方Host Registry/Gateway成员流，public refresh为fixture，验证各自刷新、撤权错误回调、不再刷新、fiber释放停止，TS通过。未验证实际ClientSessions UI刷新或真实浏览器Profile，不能宣称界面完成。

原生Client Session刷新实测：官方公开/client apply初始化真实会话状态，Host官方Store/Controller通过官方Gateway list分发，A/B实际Client列表仅本人，成员通知后running状态更新。撤权/释放生命周期通过。隔离VM需补公开inject prerequisites与浏览器microtask；client-store漏列运行依赖的发布问题通过测试专用dev依赖+esbuild装配规避，未经个人生产Profile验证，不改变官方包。证据native-client.json；非真实页面、非持久恢复验收。

官方客户端声明生成失败证据：build-enterprise-session-remote生成器探针针对具名自有Remote服务，analyzer识别service与通知method，却无invocations；发布生成器符号归属识别依赖protocol workspace registration，外部npm类型导入未识别。生成器拒绝发布Remote artifacts，无生成成功证据；保留.test-runtime/enterprise-remote-generation/analysis.json和失败命令。具名owner与显式事件types修复通过TS/Gateway/WebSocket回归。不能以SRC Host分发成功推导Client声明/挂载成功。

官方生成问题已取得可行公开组合：WorkspaceCaches公开registration库存补已发布protocol类型归属，导出metadata指向真实.d.ts，WorkspaceAnalyzer+FaceModelEmitter生成严格Host/Client artifacts。没有复制/改官方源码、没有手造反射model。实际Remote返回unknown[]被生成器拒绝，改event/sessionId后type subpath校验通过。官方Client Connection/Gateway/$mount生成贡献+官方原生Session刷新测试通过，carrier使用in-process JSON往返。不能外推正式浏览器或多租户部署完成。证据generated-client.json。

### 2026-09-29 官方 Client HTTP + WebSocket

`node scripts/probe-enterprise-network-client.mjs` 通过。使用真实监听端口、官方 HostConnectionService、官方 HTTP RPC 与 WebSocket mux、官方生成 Remote contribution、原生 Client Session 列表。个人目录和既有 Docker 未修改。

本人 projection 读取成功；跨成员返回失败且观察底层未调用；成员列表各自一条、状态只更新所属客户端；A 撤权 HTTP 与通知拒绝，B 继续；外来 Origin403、无账号401，释放停止。浏览器 bundle 在 VM 运行，cookie 注入是测试 carrier，成员认证与 process cookie auth 为 fixture；查询观察使用 fixture，仅证明边界先于底层调用。此证据不证明真实浏览器页面、正式 Profile、文件工具/OS执行或最终一容器部署。

### 2026-09-29 真实浏览器与真实后台登录

`probe-enterprise-browser-client.mjs` 的 fixture 和显式私有凭据文件模式均通过。输出 browser-client.json / browser-backend-client.json。真实 Chromium 的两个独立 BrowserContext 用 HttpOnly cookies 访问同一个实际服务；浏览器使用官方 HTTP caller / WebSocket，无 Node WebSocket 或 fetch 替换。测试页显示原生 Session store，官方通知消费调用公开 refresh。本人 projection 成功、跨成员失败且观察 query 未调用；A running 更新、B 不受影响；真实后台 logout 后 A 原流失败与 HTTP401，B 正常；释放停止。

测试载入器将已发布 browser-face factory 装配到隔离验收 bundle，仅测试用途，未改上游。首次发现默认 contribution 的 import interop 与 dispose 后服务不存在，已修正探针后实跑。正式产品 ModuleLoader/Profile 尚未接入。process-cookie auth、部分 Host 构造依赖、owner表和观察 query 为 fixture；不证明文件/执行、历史持久恢复、插件数据隔离或单容器部署完成。脚本只创建/退出本次测试后台会话，不打印凭据，不退出用户已有浏览器登录。

### 企业客户端结束登录生命周期复用计划（2026-09-29）

官方公开 ISessions 没有清空全部会话/历史缓存的接口；不能调用具体 ClientSessions 的私有 reset 或自行覆盖 list store。采用官方 Cordis root Fiber.dispose 结束整套客户端（包括官方会话、插件及通知订阅），再由企业入口执行整页登录导航；在释放期间由装配者先遮断旧工作区。该内部贡献只用于企业客户端，个人默认 Profile 不加载。不维护第二套会话缓存，不删除持久数据；需实测退出后真实页面没有旧会话，B 不受影响。

企业客户端结束登录生命周期已实现：enterpriseClientBoundary.end同步锁定、官方root释放、finally登录导航，重入/重复只执行一次；锁失败仍释放/导航，2测试通过。真实浏览器验收页在成员通知终止时应用此贡献。真实后台logout后旧document全量替换，window.probe不存在、登录账号输入可见；同一BrowserContext安装B已验证登录Cookie再载入新Client，原生列表与DOM只含B，跨读A仍拒绝，其他B页面正常。该Cookie复用为测试装配，未验证真实登录表单切换流程；该贡献仍内部未进入产品Profile。

### 文件上传边界公开复用记录（2026-09-29）

rc.2 @deepseek-ai/dsh-client-file-upload 公开 FileUploads upload/uploadStream/resolve/bindPrompt，原生 registerAgentResolver 仅处理 cold Session，live Agent 从 agents map直接取得。因此企业 SessionController.resolveAgent 也要guard，上传两个实际入口还需独立guard。复用官方 FileUploads继承，保留官方HTTP Fetch注册、base64校验、保存、receipts与Agent scope；不另造上传协议或receipt registry。每chunk/member归属重校验，退出后不继续读入，完成前重验。同步receipt读取/绑定只使用已认证request-local profile；后台执行主体传递尚待完整Agent装配。官方attachments的存储根和下载路径仍需隔离，此变更不能单独证明完整文件隔离。个人Profile保持官方服务，不加载企业子类。

官方 SessionController constructor 为 Typert agent/session lookup 与 agent Host Context 注册的是内部 ApiSessionAgentController.resolveAgent，不经过外层公开resolveAgent override。因此再复用公开 TypertRegistry lookups.configure/contexts.configureHost getter 扩展面，在企业注册时包装resolver，实际查找前后核对成员与owner；不是替换resolver、复制Registry或新协议。仅企业组合替换官方Registry为子类，个人继续官方Registry。此护栏需搭配上传guard，避免Remote参数反序列化时提前启动他人Agent。

文件/Agent护栏实测：probe-enterprise-file-uploads使用发布FileUploads本体、公开createScope、官方生成上传TYPERT与Gateway，本人encoded Remote/原生HTTP raw成功，跨成员Remote在lookup前拒绝（官方gateway/lookup-failed包含本地cause，resolver计数不增长）；跨live Agent保存前拒绝、raw连源iterator都不取得、回执不跨Agent/成员，流中撤权后不pull下一chunk、return释放源，B继续。保存/Agent构造fixture，文件引用修正到官方attachmentId/name/bytes形状，未验证磁盘隔离/生成文档下载。

probe-enterprise-agent-lookups使用官方Registry子类公开faces注册，默认/configured agent/session及Host Context均guard，外来主体不调用resolver，主体在resolve后变化不返回、跨组织/撤权拒绝、override卸载后default仍保护。真实浏览器后台探针加载该Registry，原生Session/退出/切B保持通过。Controller公开resolveAgent新增guard只保护该公开入口，冷上传内部resolver与Native Remote查找由上述两项组合保护，不能仅靠此override宣称全面隔离。

成员存储根复用记录（2026-09-29）：官方 attachment-local 的显式 dshHome 配置保留存储实现；企业补充可信 org/member 到独立根的映射，不修改 HOME。先实现 canonical root、哈希目录、防现有符号链接与重启稳定性；不是 OS 沙箱或完整附件提供方。个人默认 Profile 不引用该内部模块。

官方附件接入复用记录：rc.2 attachment-local 公开 LocalAttachmentStore(ctx, {dshHome})，企业内部选择器在 verified identity.resolve/profile 后确定成员根，Cordis isolate('attachments') 保留每个实例服务槽与生命周期。复用官方保存、内容寻址及读取格式；不是新 Storage backend。返回底层实例只供可信 Host 装配，不作为客户端或模型 API；逐操作撤权仍由后续 AttachmentStore 门面完成。

文件操作复用记录：内部文件门面使用已验证成员选择器和官方 saveFile/saveFileStream/readFileStream；捕获初始服务端主体，前后及流每次pull核验，不返回raw store。保留官方编码/持久格式与背压；暂不覆盖图片或同步host path，不声明完整AttachmentStore替代品或产品安装入口。

工作区文件官方复用记录（2026-09-29）：rc.2 api-workspace-files公开类型明确read/readBytes/stat可读workspace外路径，工作区并非读隔离边界；独立workspaceFileScope lookup按SessionId解析header。扩展既有TypertRegistry公开register/configure guard到此lookup，拒绝跨成员在header resolver之前。此仅Session入口护栏，绝对路径/符号链接、Filesystem backend与watch仍待完整成员根约束，不能据此安装公开Profile。

成员路径约束复用记录：官方WorkspaceFiles仍拥有内容读取/分页/编码/观察，内部path guard只实现企业可信成员根与真实路径授权；同时校验header workspace与请求path，lexical和realpath均限定root。支持成员根内cwd/绝对文件路径，拒绝跨根symlink。检查后文件替换竞态/硬链接/任意执行访问仍非本guard可证明，必须另验底层FS隔离。

WorkspaceFiles接入复用记录：rc.2公开WorkspaceFiles子类覆盖read/readBytes/stat/list/changes；每次检查scope.sessionId可信绑定及企业成员root，baseFile先授权后确定相对基目录。原生方法执行前后检查；观察逐帧检查释放源。不复制分页/Remote/FS实现，未声明安装入口。此仅local filesystem部署候选，虚拟执行世界不可用宿主realpath假称隔离。

WorkspaceFiles正向探针复用记录：公开rc.2 LocalFileSystem提供ctx.fs，原生WorkspaceFiles仍完成文本分页/字节读取/stat/list；测试直接构造企业子类并装官方FS，身份/owner为测试fixture，不冒充HTTP鉴权/full Profile。LocalFS cwd只是解析默认值不是containment，必须保留企业路径guard且继续执行隔离。

完整附件服务组合复用记录：公开AttachmentStore子类delegate到官方LocalAttachmentStore，覆盖图片验证/批量保存/读取/request variant及文件读写，部署imageLimits仅复用官方实例解析不要求boot身份；同步host path保留官方基类undefined（无未验证本机路径外泄），不另建存储格式。构造仅配置isolated policy实例，成员选择仍显式root。候选服务无公开安装声明，完整运行/工具path兼容待验。

Skill显式目录复用记录：官方dsh-skill-filesystem已支持dshHome/agentsHome；自有SkillManager尚固定process.env。新增构造options与官方目录配置一致，旧constructor(ctx)保留原env/home行为；options用于可信Host scope，不增加企业identity依赖，也不自动把全局ctx.skills变成多用户registry。验证同进程两Context/目录的list与启停不串及env不变；真实企业请求选scope仍待装配。

Skill请求路由官方复用记录：复用原Connection.fetch三个已注册HTTP端点和唯一SkillManager，registerSkillManagementConnection提供可选Host selector返回manager+verify（不是客户端传actor/目录）。个人不传selector保持捕获原service行为；企业经官方Web admission的request-local身份选择scope，前后核验，响应不跨身份。流式导入stage每次读取再验。服务scope原生Skill provider装配和Agent tool路由后续独立验收；无企业identity插件导入。

Skill生命周期工具复用记录：官方Tools.defineTool/execute与原三个草稿工具保持，新增可选Host ToolExecution selector，使用官方exec.agent可信执行对象供服务端验证SessionOwner，不从args选主体，复用管理服务scope/verify前后。不修改模型schema或Skill指令；个人不传selector保持默认。后台Agent完整identity传递与官方原生skills工具另行验收。

原生Skill catalog/load复用记录（2026-09-29）：官方rc.2 SkillRegistry公开list/get/snapshot接受SkillViewOptions.scope，原生skill工具使用exec.agent作为scope。提供可选可信Host registry selector的官方子类，仅委托现有成员Registry并逐次核验，不复制发现/解析/cache；个人默认入口保持不变。验证同Host原生skill工具读取同名各自正文、成员独有技能不跨成员、撤权拒绝；身份映射仍fixture，不作为Docker完成证据。

企业完整装配入口复核（2026-09-29）：实际发布rc.2 dsh-agent 根入口公开 AgentRegistry.create/resume、CreateAgentOptions.setup、ResumeAgentOptions.setup、AgentSetupCommit.commit，类型明确 setup 在 Session/Agent 发布之前执行，异常须回滚。api-session-controller内部ApiSessionAgentController.composeAgent虽有声明，但根exports仅导出ApiSessionNotFound，不导出该controller，禁止直接引入lib/types/agent私有路径。因此下一装配点选官方AgentRegistry公开create/resume边界，组合调用方既有setup并保持commit顺序；必须覆盖官方API创建/恢复与子Agent，不能仅依赖HTTP请求ALS（request-context.run在HTTP结束将open=false，后台Agent不可再沿用其identity）。成员授权核验须有独立可撤权Agent生命周期能力，继承父Agent需验证真实对象与session owner；模型参数/客户端session id不构成授权。此轮为发布类型/当前代码核查证据，尚未实现该装配、未开放Docker共享Host。

Agent发布前装配实现复用记录：内部enterpriseAgentRegistry继承官方rc.2 AgentRegistry，仅在create/resume公开方法组合原setup。可信Host admission返回prepare、异步verify及同步publication verify；原setup commit仍执行，校验放在其前后。真实AgentFactory负责发布/回滚/生命周期，WorkDSH不替代factory或loop。测试先以官方Registry加受控factory验证调用顺序/跨成员/撤权拒绝，后续须用真实AgentLoop与后台登录验证，不能用factory fixture宣称完整运行。

后台Agent身份复用记录：复用现有IdentityService/ActorContext契约与backend /auth/me核验，不把HTTP ALS scope延寿。内部EnterpriseMemberIdentity捕获首次已验证成员和可信重验callback；resolve每次重验同org/principal/role，失效永久撤销，Agent context卸载须调用revoke。profile只给已绑定身份，不包含cookie/token，不从模型参数建身份。该内部能力须由可信admission创建，首次校验与成员根装配前执行；不替代登录会话或后台账号库。

Agent成员admission组合复用记录：内部admission selector使用公开IdentityService及RuntimeBindingService建立会话owner，官方AgentSetup/context effect拥有成员服务与撤销；WeakMap仅以真实Agent对象选择生命周期身份，不接受模型principal。根Agent由可信登录选择identity，子Agent只能继承已绑定父对象，resume必须已有owner，create不可抢占foreign owner。企业identity提供方与Skill/文件功能均通过注入回调组合，无横向内部import；后台身份重验保持与request ALS分离。验证包含setup失败清理和父卸载后拒绝子继承；真实AgentLoop与Docker组合仍须验收。

真实AgentLoop成员装配验收记录：复用现有skill-runtime helper的官方Sessions/Projections/SystemPrompt/Tools/Llm/AgentLoop、公开JsonlPersistence和原生skill工具，模型I/O仅确定性adapter。使用enterpriseAgentRegistry+admission真实发布两个Agent，scope selector按真实对象identityFor选成员官方SkillRegistry；检查原生model catalog/skill正文、持久恢复、成员撤权、setup失败不发布。身份先为fixture而非后台登录，不能冒充真实Docker全Profile。

真实后台+AgentLoop串联复用记录：官方WebServer接现有Docker19104登录/auth/me/logout，内部backend member verifier在HTTP admission捕获不可变认证，EnterpriseMemberIdentity在HTTP结束后供真实Loop工具重验。按服务端actor生成Session id与owner，根admission装配成员官方SkillRegistry，原生tool/catalog经真实Agent对象选择。确定性模型仅替代网络模型I/O；owner map与业务route为探针组合，最终正式持久绑定、Profile入口与容器尚未验收。

持久child owner身份复用记录：现有AccessManager.bindSession注入IdentityService核验membership，后台子Agent无HTTP request ALS，不能绕过核验或更换共享服务身份。内部enterpriseAgentAdmission新增可选可信bindChild回调，把已验证独立identity显式交给组合层；组合层仅在该持久绑定调用期间使用官方Host业务身份上下文，仍调用原AccessManager与Audit，不新建owner表。个人默认无该装配。真实后台+Loop探针创建子Agent并检查原AccessManager child归属，以及Host冷恢复持久owner。

专家显式目录复用记录：现有ExpertsManager staging及preset compiler均固定env agentsHome，企业同进程会落到个人目录。新增通用ExpertsManagerOptions.agentsHome及compiler/read/register/guard显式目录参数，默认调用保留个人env/home行为，原预设ID/digest/官方PresetRegistry算法不改变。企业Host负责匹配同一成员目录、独立storageDomain/身份/preset服务，不增加企业插件依赖。验证两显式根编译、读取、注册不跨目录和原专家管理回归；不是完整专家共享Host请求路由。

资料库HTTP成员选择复用记录：保留原官方Connection.fetch端点和LibraryService全部业务方法，registerLibraryConnection新增可选可信Host selector返回actor/library/verify，不从payload选成员。每次路由前后核验，返回前撤权拒绝；默认个人仍原profile actor和单library。选择器不增加企业插件依赖，企业必须匹配独立对象root和storageDomain；上下文/Agent工具另须装配，不能由HTTP通过宣称完整library隔离。

资料库同Host实际存储装配发现：同一DomainFacility重复open workdsh_library返回already-open。将storage/backend-key/storageDomain/workdshLibrary隔离后，官方storage-domain.apply嵌套inject在本配置仍报cannot get storage without inject。验证以公开DomainFacility构造、官方storage.mount、明确声明storage/backend inject与ctx.effect(closeAll/unmount)成功；没有复制domain算法/修改上游。该挂载方式目前仅探针，正式成员存储装配需独立公共组合并联合验证生命周期。A/B独立真实JsonStorage及LibraryManager，单Connection route并发同名文档内容/跨asset拒绝/撤权/返回前变化拒绝已通过，HTTP carrier与身份为fixture。
