> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 个人/企业设计审查：保留单机个人行为

日期：2026-09-28。审查对象：[边界设计稿](PERSONAL-ENTERPRISE-BOUNDARIES.md)与当前集成源码。用户要求：企业适配可以改造预装插件，但不能破坏现有单机个人使用。本轮只修改文档，未修改/启动/升级 DSH 或插件，未执行实现回归。

## 结论与范围

一套功能插件、企业扩展外置、成员运行隔离的方向可保留。原稿不能直接作为兼容承诺：它缺少已有个人数据升级规则、实际路径清单、企业包安装边界与每步回归门槛。相关修正已写回设计稿；具体生产隔离实现仍为 Proposed。

“相同功能包”不表示在个人 Host 打开企业开关就变成安全企业 Host；“个人兼容”不表示企业操作可以绕过授权。首期先复用成员隔离实例内的私人功能，再独立讨论组织共享 AI 资源，不为当前登录协作阶段全面重构四类插件的数据模型。

## 已确认的问题

### R01 [P1] 安装企业身份包与转换个人 Host 未分开

当前企业包的 patch 插入企业身份服务；README 要求替换本地身份，而实际 patch 并没有完整声明个人组合转换和回退过程。其 Client 无条件贡献 onboarding，并在显示时隐藏官方工作区。设计只写“外置”不能保证安装后个人组合不受影响。

证据：`packages/providers/identity-enterprise/cordis.patch.yml:1`、`src/client.tsx:62`、`:95`；`identity-local/cordis.patch.yml:5` 固定本地主体；`identity-local/src/index.ts:182` 检查持久身份配置冲突。

处理：企业安装及升级落在新的、显式企业运行组合，不改个人 Home patch、既有 provider、默认入口或 bundle 列表。确需在个人设置提供企业登录入口，应是可选入口适配，不替换个人 workdshIdentity；启动企业空间是独立可信路由。同一 Host 只装配一份明确的 IdentityService。官方 Loader、Profile、HMR 和 Slot 生命周期继续拥有加载/卸载，不自建插件管理器。

### R02 [P1] 同一 Host 的个人回退与重启身份无法保护原数据

企业 provider 的 personalMode/loginToken 是进程状态，个人组织/主体随机生成；切换并未同步切换官方会话、文件或插件存储。客户端 sessionStorage 的选项是展示偏好，不能证明服务端当前运行属于同一账号。原稿指出风险，但需要明确已有数据不能重新归属或被企业失败时采用。

证据：`packages/providers/identity-enterprise/src/index.ts:36`、`:38`、`:43`、`:76`；`src/client.tsx:64`。现有本地持久身份见 `identity-local/src/index.ts:179`。

处理：保留个人旧主体/组织和原数据；企业登录进新运行边界。企业服务失败不降级个人身份操作企业数据。旧演示中的个人模式数据仅以明确迁移/保留规则处理，不自动删库、批量改 owner 或每次创建新主体。浏览器授权按具体连接/空间核验，不使用 Host 级登录 token 代替所有浏览器的认证。

### R03 [P1] Profile 与 Home 分开仍不足以证明所有插件路径隔离

DSH Profile 是配置层组合；Home 级 patch 仍参与叠加。Skill 默认还扫描用户 Agents Home 与项目根；Storage Domain 路由和成员工作目录需单独核对。不同 Profile 名不能改变已配置的绝对路径或共享服务账号。

官方发布包证据：`node_modules/@deepseek-ai/dsh/README.zh.md:37`、`:41`；`dsh-skill-filesystem/README.zh.md:44`、`:70`；`dsh-storage-domain/README.zh.md:60`。

处理：企业 Profile 显式设置成员持久卷、Session store、领域后端、Skill 根、受控 cwd/临时成果目录和凭据；不可读写用户原个人目录。个人 Profile 保留当前默认根、顺序、模型与连接配置。仅在企业配置中限制扫描路径，不在插件默认配置全局禁用用户 Skill。生产还需验证真实 shell/工具/符号链接/外部连接边界，运行 ID 或 isolation 字段不是隔离证明。

### R04 [P1] 个人回归不能排在登录协作完成之后

原稿把发行及插件兼容放在阶段三，容易让个人破坏直到后期才被发现。兼容不是 fresh Home 启动成功，而是旧个人数据仍可使用。

处理：改为前置基线与每步门槛。保持个人原生工具首次绑定规则；企业创建与恢复授权单独实现，不通过修改公共默认规则来要求旧个人会话登录企业。现有 SessionAccess 和 ToolAccess config 见 `packages/plugins/access/src/index.ts:381`、`:407`、`:498`；企业全入口覆盖仍不是已通过事实。

### R05 [P2] 新增空间概念不能再形成一个业务大核心

现有 RuntimeBinding、SessionOwnerBinding 已有执行与归属契约。部署需要成员到运行环境映射，但不能再维护一套 Workspace、Session registry、资产数据库或企业执行器。原稿 workspace binding 提法容易与官方 Workspace 混淆。

处理：优先复用既有契约及成员运行注册，明确部署注册与单 Session owner 生命周期不同。确需补充映射仅放部署提供方；不更换专家 preset、Skill registry、MCP transport、会话 renderer 或 Storage Domain 所有者。

### R06 [P1] 资料库页面不能以缓存 profile 代替当前授权

`packages/plugins/library/src/remote/connection-api.ts:10`、`:22` 从同步 profile 构造 actor；企业 provider `src/index.ts:160` 返回缓存，`:175` 的 resolve 才检查登录及重新解析成员。资料库管理器按主体取记录，但没有注入 AccessService，不能据 owner 字段宣称退出/停用已经在所有入口生效。

处理：企业启用前覆盖当前请求的可信认证与撤权，优先在官方 Connection/既有 resolve 契约边界补齐；保留个人持久身份、原 manager 调用和文件语义，不引入资料库直连 Spring 的依赖。完整认证网关可以承担运行访问校验，但必须防止绕过原始 Host，并证明 HTTP、下载、流及工具均覆盖；资料库缓存不单独构成该证明。

### R07 [P1] Desktop 受管 Profile 覆盖会破坏外置安装持久性

另仓 `dsh-ssh-desktop/dsh-plugin-desktop/src/workdsh-main.ts:110` 每次启动从随包目录覆盖目标 Profile 的 package.json、patch 与锁文件，`:127` 将 node_modules 链到发布树。直接在该受管目录安装企业或个人第三方包，尚不能保证重启/升级保留，也不应把写入发布树当作用户可写安装方式。

处理：实施前明确不可变发行组合与用户扩展层的所有权，复用官方 Profile/Loader 安装机制并验证受管启动兼容；不在本轮修改 carrier。先以旧个人实例可恢复副本验证第三方扩展、停用状态、Home patch 和用户配置持久性。新企业运行组合不能覆盖现有个人 manifest 或设置。

### R08 [P1] DSH Host 认证与企业账号认证不能混为一体

官方 `dsh-client-connection` 发布包 README.zh.md:39—47、:76 指出 Host Cookie 按 authority 认证，请求进入同一个 Operator Peer；官方未提供企业退出操作。企业 UI settings.onboarding 不阻断原生网络入口。现有 Access Bridge 只实现受控 Host 创建/恢复和有 agent 的工具检查，不是所有原生 Remote 的完整认证链；`access/src/index.ts:529` 对无 agent 工具进入 next。

处理：保留原生 DSH Host 认证，企业网关/部署校验连接与固定成员映射，原始 Host 不能绕过。新 HTTP、已有 WebSocket、后台任务、退出/停用分别验收；只拦 connection/request 不会取消已开始请求。不得为企业方案关闭个人官方认证、强制个人登录企业或全局改动 autoBindPersonalSessions。

### R09 [P2，后续资源治理] 专家资产归属不等于使用者会话归属

专家 `experts-manager.ts:1373` 把 expert.owner 存入 ExecutionBinding；`:1518` 的交接也沿用目标专家 owner；`:1569` 读取绑定时按该 owner 校验 actor。本人专家的当前语义成立，但未来 B 使用组织专家不能据此让 B 的会话归资产发布者。`:366` 的默认模板仅在整表为空时创建，多主体共用表也不能自动给每人一份默认模板。

处理：首期用独立成员 Host 保持现有逻辑，不为未来共享重写个人绑定。组织共享专家后议，届时区分资产引用/授权与执行 owner，新增兼容字段或明确版本迁移，禁止批量修改旧会话 owner。冻结 preset 的 Skill snapshot 绝对路径见 `runtime/preset-compiler.ts:45`、`:132`；个人历史路径保持，新企业空间另建自己的修订，不能重编译覆盖旧冻结组合。

### R10 [P2] 现有发行组合及文档成熟度需审计，不能贸然清理

Desktop 的 `scripts/workdsh-package-boundary.mjs:3` 仍验证五个产品包（含 projects），`:11` 的发布包包含 activity/office 等；`prepare-workdsh-runtime.mjs:173` 将支持包改 optionalDependencies，`:181` 仍写入激活 patch。optional 不等于外置。按新的四功能边界需审计包、实际 patch、服务依赖和 UI；不能为此次设计突然删除现有个人项目或 Office 依赖。

Skill README 对本地修订成熟度偏旧：manager 已有 retain/resolve/check/release，而多主体授权未实现。MCP README 的组织上下文描述偏强：当前 manager/RPC 未取得 actor。review 以实际代码区分已实现本地能力与企业目标，本轮不将旧文档当作接口已实现证据。

## 四类插件的最低改动边界

| 插件 | 保留的个人行为 | 当前企业阶段的必要约束 | 后置，不随登录协作改造 |
| --- | --- | --- | --- |
| 专家 | 预装默认专家、草稿/发布修订、不可变 preset、原生 Session/Team、旧 owner 与 Skill snapshot | 成员独立 Storage Domain、Agents Home staging/preset；可信身份替换只在企业组合发生 | 组织共享资产 owner 与执行 owner 分离、多人共享模板 |
| Skill | v1 公共服务、原生注册/解析/调用、根目录优先级、默认导入目标、停用/回收/保留修订 | 成员独立 Agents Home 与 DSH Home，受控项目 cwd；发现根与可写管理根对齐 | 组织目录、发布/下发政策、跨成员资源授权 |
| 资料库 | 原 scope personal、元数据键、原件/派生内容、固定修订引用和预览/成果 | 当前请求认证与撤权覆盖；成员私有 root 与官方 Domain 成对持久/备份 | organization scope、共享后端的新 key 与迁移、团队资料 provider |
| MCP | 原定义及 Session 选择、stdio/HTTP、官方 Credentials 与传输、个人 env 优先级 | 独立 definitions/selections、credentials/cwd/env/进程；不沿用宿主或个人 token | 组织连接分配、共享服务账号、MCP 通用资源与工具的细粒度授权 |

Skill 的 `shared-agents` 是本机 Agents 兼容目录/当前空间内任务可用，不是“全企业共享”。实际写入链：`skills/src/services/manager.ts:164` 定义两个根，`:348`、`:418` 默认导入/发布到 Agents 根，`:757` 保存保留修订；草稿/停用/回收也在 Agents Home。不能只改 DSH_HOME，也不能全局禁用个人默认 roots。企业人工预览不得直接复用读取用户 ~/.agents 的个人预览启动脚本。

MCP 的官方本地凭据优先级是进程 env、DSH_HOME 凭据文件、调用 cwd/.env、DSH_HOME/.env（已锁定 dsh-credentials-local 发布包 lib/index.js:473）；清洁环境和私有 cwd 与凭据文件同样必要。WorkDSH 给 stdio 传 env:{}（connectors/src/manager.ts:149）不表示子进程完全不继承官方筛除后的 parent env。不能修改个人既有优先级来达到企业隔离。

MCP 选择只过滤命名工具（manager.ts:214），不能据此认定通用 list/read resource 已按选择或账号授权；管理 RPC 接收的 Session ID 也不是身份。企业验收必须包含通用资源、原生 MCP 配置、停用与重启、跨成员 token/cwd。官方审批/沙箱继续使用，但不能代替组织 ACL 或 OS 边界。

资料库原件位于 DSH_HOME/library 或显式 root（library-manager.ts:57），元数据位于官方 Domain，备份和恢复需成对完成。当前 stateKey 清洗/截断存在结构碰撞评估需求，scope 只支持 personal；独立成员存储先保留旧格式，未来共享后端不能通过换 key 或把 scope 改为组织来让个人旧库失联。

## 兼容性硬约束

| 边界 | 必须保持 | 企业适配允许的最小变化 |
| --- | --- | --- |
| 发行与组合 | 个人发行/默认 Profile 不依赖企业服务 | 单独企业 manifest、受信部署配置与外置入口 |
| 身份/会话 | 个人原主体、历史 ID 与 owner、原生继续任务 | 新企业实例解析可信成员并授权连接/任务 |
| 插件 API | 现有个人调用仍有效，不新增企业必填参数 | 可选适配或明确版本化的新公共契约；企业不允许授权失败降级 |
| 持久数据 | 不重建空库、不改 owner、不删除历史 | 真正需要 schema 迁移时由领域拥有备份/恢复/回退 |
| Skill | 用户/项目技能发现及既有引用保持 | 企业组合单独控制物化与根目录 |
| MCP/模型 | 个人定义、凭据与原外部账号绑定保持 | 企业实例独立凭据与配置，组织统一分配后议 |
| 业务插件 | 不直接依赖企业后台或其他插件内部实现 | 注入公共服务，使用官方运行能力与 lifecycle |
| 关闭/卸载 | 个人不随企业故障、退出或卸载停用 | 企业拒绝操作、清理订阅并核对在途任务 |

不要把授权服务做成个人默认空实现，也不要把企业依赖不存在解释成企业数据可按本地主体继续使用。个人原链已存在的授权、审计与可信身份保持原行为。

## 最小改造策略

首期先改企业 Profile/部署路由/企业身份与协作适配，核心四类插件在成员独立环境中保持现有个人功能语义。必要的核心改动仅针对已证明的路径、上下文或服务组合缺口，不能预先引入共享组织库、组织模型目录或全局 MCP 权限表。

新增公共接口前列出旧消费者及其 contractVersion（包含现有 Skill v1 与 ConnectorManagementService）；个人原签名保留并明确由本地可信 provider 解析身份，而非让前端新增自报 orgId。不能以新增可选字段加默认值直接声称数据兼容；官方 Domain 打开会校验所有旧记录，需验证原始旧制品数据读取、升级与回退。官方 `domain/changed` 是进程内通知，不用于多个成员共享同一可写领域介质。

## 个人兼容验收矩阵（待实施，不是通过记录）

| ID | 场景 | 必须观察的结果 |
| --- | --- | --- |
| PC01 | 当前旧个人 Home/数据副本升级 | 历史会话、对象及文件可列出/读/续用，主体与归属不变 |
| PC02 | 无企业插件、企业 env 与网络服务 | 四类功能和普通会话正常，页面无企业登录阻断 |
| PC03 | 显式新增企业空间后返回个人 | 原配置、Skill 根、MCP 账号、目录与默认入口不变 |
| PC04 | 企业停用、服务失联、退出、卸载 | 个人继续可用；企业后续访问拒绝、旧连接失效 |
| PC05 | 专家 | 旧专家编辑/发布/选择、原生任务/子代理恢复，Skill 依赖与修订不被新企业策略误替换 |
| PC06 | Skill | 旧用户/项目根、同名优先级、导入/编辑/调用/启停/卸载完整；企业不扫描个人根；页面导入与原生调用发现同一条目 |
| PC07 | 资料库 | 原文件预览、原件/成果下载、引用、修订与冷重启；企业路径不可访问个人文件 |
| PC08 | MCP | 原 stdio/HTTP 配置、敏感输入、账号、选择与工具调用、通用 MCP resource 访问；企业 env 不扩散到个人服务 |
| PC09 | 多页面与多空间 | 同浏览器旧页、两浏览器、个人/企业及 A/B 并行，连接和缓存不随登录变化串号 |
| PC10 | Schema 与接口 | 旧正式制品原始数据、旧消费者、失败中途迁移与可恢复回退；不静默跳过记录 |
| PC11 | 生命周期 | 冷重启、更新与卸载，官方注册/监听/预览/子进程清理，数据不随扩展删除 |
| PC12 | 安装制品 | 个人/企业正式包均满足同一锁定 DSH peer 范围，仓库外安装无 workspace 私有运行依赖 |

使用隔离的测试副本验证，先备份，不能读取/打印明文凭据或修改用户当前真实 Home。身份/授权、API、路径与生命周期检查可无模型运行；实际原生工具/成果闭环与真实模型验收按所需范围另行记录，不把替身测试写成生产通过。

## 本轮证据与限制

核对本地源码、公开类型、已安装官方发布包 README 与历史证据；未访问外网，未重跑应用/真实模型/打包回归。本轮文字修正不会改变运行行为；下一轮实现仍需 PC01—PC12 对应实际证据。

## 个人防冲突补充检查（2026-09-28）

用户仍担心个人与企业冲突，补充核对当前个人制品与已有身份测试。以下是有限检查，不是 PC01—PC12 完整验收记录。

| 检查 | 实际结果 | 证明边界 |
| --- | --- | --- |
| Desktop 缓存的个人 Profile manifest | `dsh-ssh-desktop/dsh-plugin-desktop/build/workdsh-runtime/profiles/workdsh/package.json` 包含 `workdsh-provider-identity-local`，未列出企业包 | 仅证明这份缓存清单；不能推断所有已安装客户端、叠加 patch 或实际运行均相同 |
| 本地身份及存储测试 | Node 22.23.2 执行 `local-identity.test.mjs`、`local-identity-storage.test.mjs`，5 项通过 | 验证现有 dist 的固定可信主体、忽略伪造身份字段、请求取消、冷重启持久身份和配置冲突拒绝；不是四类插件或企业隔离全链路验证 |
| 用户个人环境 | 测试使用自行创建并清理的临时目录，未启动/升级应用，未修改用户实际 Home 或运行配置 | 保留当前环境；未读取/打印模型与 MCP 明文凭据 |

后续企业实现的准入顺序不变：先在可恢复副本中完成旧个人数据基线，再建立独立企业成员运行环境。禁止在现有个人 Host 原地替换身份，禁止企业安装改写个人 manifest/Home patch，禁止企业退出或故障以个人身份继续访问原企业数据。复用功能包的改动必须保持个人默认和公共调用，并以同一套个人用例逐步复验；不能以本次 5 项身份测试替代该门槛。
