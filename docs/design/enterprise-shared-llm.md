> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

> 已退役（2026-10-02）：用户确认删除旧自动注册企业模型方案。现行方案是官方自定义模型 API 连接管理后台内部网关；下文仅为历史设计记录，不作为实施清单。

# 企业统一大模型配置技术方案

状态：待用户审查，2026-10-02。仅方案，未实现。以现有官方 DSH 0.2.0-rc.2、成员进程部署为基线。不改变个人配置，不要求 Kubernetes，不增加每用户容器，不开展限流/配额项目。

## 1. 需求与明确边界

公司购买一个 DeepSeek API 账号，管理员配置一次，同组织启用成员使用。成员可以选择获准模型，不能查看或修改公司的 API key。A/B 共享外部模型账号，不共享 DSH 会话、文件、项目或插件配置。个人仍在完整官方设置中配置个人模型。企业账号同时支持成员个人模型配置与公司配置，两者使用不同provider路由并列存在；不以隐式优先级覆盖或回退。企业统一模型配置是新授权范围，不等于启动企业全部AI资源权限工程。

同一官方版本、Web页面、Agent loop、模型适配器以及自研功能插件；企业差异是额外的组织provider、身份授权及密钥代理；原官方个人provider保留。公司key不进入员工进程环境、目录、前端、官方模型设置返回值或任意shell可读配置。

## 2. 已核对的公开官方能力

已安装发布包：dsh-llm的LlmRuntime公开listProviders、registerConfigurableProviders、registerModelDiscovery、registerAdapter等生命周期；dsh-llm-deepseek提供baseURL/models/streamIdleTimeoutMs等参数；dsh-llm-deepseek-api-key用credentials.resolve(credentialRef(apiKeyEnv))获取凭据，注册deepseek-official route。

公开registerDeepSeekProvider(ctx, provider, dependencies)允许明确注册不同provider ID并复用完整官方DeepSeekAdapter。官方API key插件自身硬编码deepseek-official，不能简单重复安装它来生成第二条路由；官方pi-ai插件也支持按provider ID组织多个配置。LlmRuntime拒绝重复provider ID（DUPLICATE_ADAPTER）。

当前官方协议是DeepSeek支持的Messages协议族，官方鉴权头为x-api-key，并涉及Files API。不能未经验证改为OpenAI chat/completions；代理应原样转发当前官方协议。上述是发布包类型/实现核对，不是企业接线已通过证据。

原生模型页面与首次配置引导的“已配置”判断、官方credential写接口，以及动态配置更新的公开扩展面仍需最小验证。保留官方页面不能替代这些服务端控制。

## 3. 推荐结构

```mermaid
flowchart LR
  ADM[管理员 / 管理后台] --> CFG[组织模型配置服务]
  CFG --> DB[(现有 SQLite 或 MySQL
元数据 + 加密密钥)]
  A[A 官方 DSH 成员进程] --> P[同一 ECS 内的模型代理]
  B[B 官方 DSH 成员进程] --> P
  P --> CFG
  P --> API[公司的 DeepSeek API]
```

DSH内部仍由官方Agent调用官方DeepSeek适配器。企业装配将适配器baseURL指向内部代理，并提供仅用于内部代理的成员授权值。代理核验可信成员身份和组织配置，在服务端剥离内部授权、加入公司key，再连接管理员固定的上游地址。公司模型回复沿官方流式通道返回原成员Agent，日志仍由既有会话持久化负责。

代理归现有服务器root控制进程生命周期，可与现有成员数据bridge一起部署于同一个DSH服务器容器，无需新的每成员容器/进程。管理后台仍为既有独立服务，不把Java后台改成Agent执行器。

## 4. 企业插件和部署归属

建议新外置包packages/providers/llm-enterprise（尚未创建）负责：官方配置/凭据服务适配、组织模型目录同步、受管配置写入保护和诊断。代理实现随同一包提供服务器专用入口，由可信服务器启动；不在员工UID内运行持有公司key的代理。

管理后台新增组织模型配置模块。沿用已有认证、组织授权、SQLite/MySQL迁移和加密设施；不要把现有member_secrets改成无成员限制的共享密钥表，也不要借用MCP成员secret接口返回公司key。数据库基础设施复用，组织模型领域记录新增。

企业Profile显式安装新包；个人Profile/默认Desktop不引入。现有专家、Skill、资料库和MCP功能插件不改模型调用业务实现。

## 5. 身份与密钥

- 管理员设置key走后台专用write-only输入；读取配置只返回hasKey、掩码、修订等非敏感元数据。管理员也不能通过读取接口获取明文。
- 密钥加密保存；加密主密钥留在可信服务环境，成员进程无权读取。备份必须包含数据库和受控密钥恢复流程，不能仅备份密文而承诺可恢复。
- 每个成员运行实例取得独立、不含公司key的内部授权值。服务器登记绑定organizationId/principalId/runtimeGeneration/期限；请求身份由服务器登记推导，忽略客户端自报成员头。
- 代理入口只在服务器内部可达。复用已验证的UID/端口保护；同组织B不能使用A的入口或授权值。令牌即使被本人的shell读取，也只能代表该成员使用组织模型，不能解密公司key或取得其他成员数据。
- 每次新模型请求检查当前成员启用状态、组织、配置启用状态及model允许范围。官方模型目录是发现机制，不能当作唯一访问控制；手工填写模型ID也由代理检查。
- 停用成员/配置撤销后拒绝新请求。已有流按明确策略取消，返回中断；远端已消耗的费用不能回滚。仅退出某浏览器不等于取消其他登录或后台任务，沿用现有成员生命周期，不绑定单一浏览器cookie。
- 请求体不可信，不允许它指定上游URL、组织、真实key或任意转发头。剥离cookie/authorization/x-api-key等入站敏感头后重建允许头。

## 6. 存储与接口草案（不是已存在API）

organization_model_configs：id、organization_id、provider_kind、base_url、display_name、model_catalog_json、default_model、enabled、revision、updated_by、updated_at。

organization_model_secrets：configuration_id、organization_id、encrypted_key、key_version、revision。加密关联组织与配置，禁止跨组织解密复用。

model_invocations：request_id、organization_id、principal_id、configuration_id、config_revision、model、started_at、ended_at、status、usage_json（可空）。实际请求身份可信；sessionId只有核对绑定后才能记为已验证会话关联。首期不是计费真源，不用估算token冒充上游结果。

后台草案：GET/PUT /api/admin/model-config，POST /api/admin/model-config/test；PUT含expectedRevision，空key表示保留现有，清除必须显式操作。测试调用说明是否会消费真实token，返回脱敏结果，不返回secret。

成员目录草案只读：企业模型展示名称、模型、默认项、启用状态、revision；没有key值。root代理调用后台的专用内部组织模型解析服务，通过受保护的service身份和明确组织用途授权；全局service key不下发员工。

## 7. 协议和上游文件隔离

第一阶段先核对该锁定版本实际请求路径、流式SSE、工具调用、推理内容和文件路径，再定义代理白名单。未知路径拒绝，不能做任意HTTP正向代理。

原样保持官方Messages请求/响应，不重建模型SDK或推理循环；支持流式背压、客户端断开取消、上游超时和脱敏错误。不能缓存聊天响应或混合用户流。认证失败不重试；上游重试由官方适配器负责，代理不再额外叠加自动重试。

共享公司key意味着上游Files属于同一个外部账号。必须记录上游文件ID的组织/成员归属；上传成功后登记，读取/引用/删除及配额清理按归属验证。不允许A拿到B文件ID后访问，也不允许官方“清理旧文件”跨成员清理。映射未完成前不宣布文件/图片兼容通过；不得静默降级现有功能或仅靠随机ID隔离。上游服务未提供的多媒体能力按官方能力目录展示，不伪造支持。

## 8. 个人模型与企业模型并存（2026-10-02修订）

此前“企业只能使用公司配置”的限制撤回。企业成员个人模型与公司模型不冲突；不改个人官方设置的所有权。

| 来源 | provider ID示例 | 配置入口 | 凭据 | 使用位置 |
| --- | --- | --- | --- | --- |
| 成员个人DeepSeek | deepseek-official（保留官方ID） | 原官方模型设置 | 成员自己的credentials | 同一官方模型选择器 |
| 公司DeepSeek | workdsh-enterprise-deepseek | 管理后台 | root代理持有公司key；成员仅有内部授权值 | 同一官方模型选择器 |

成员可以继续在官方设置里添加或修改自己的模型（包括官方pi-ai支持的其他provider），公司模型作为独立路由增量注册。两条路由可以使用相同的远端model ID，但(provider, model)组合不同，不能仅按model名称缓存、存储或路由。示例名称“DeepSeek（个人）”“DeepSeek（企业）”；企业插件不修改官方个人adapter的固定ID。

企业插件调用公开registerDeepSeekProvider注册企业ID，传入内部baseURL、非敏感目录和内部代理鉴权；复用官方协议实现，不自建SDK或Agent loop。个人deepseek-official仍由官方API-key插件/个人credentials驱动。企业route与个人route各自生命周期、配置修订与凭据引用不同；不覆写个人DEEPSEEK_API_KEY。

成员首次默认选择公司模型（公司启用时）；存在有效会话模型选择时保留。手动选个人模型后由本人key调用，选择企业模型后走公司代理。公司停用、key错误或模型不可用时明确报错，绝不自动改用个人key；个人配置失效也不自动转公司账号。避免意外费用、外发目标和历史上下文发送变化。切换模型沿用官方对话语义，已有上下文可能发送给新选供应商，不能承诺“切换仅影响新增文本”。

官方个人模型设置仍可写；写保护只针对企业route的配置、内部凭据和root管理入口，不封锁全部settings/credential接口。企业元数据可增量显示“企业管理”，公司配置写入仍归管理后台。受保护路径不能由用户patch覆写；即使用户用自己的provider伪造企业显示名，代理仍按真实运行身份/企业model范围鉴权，不把显示名当授权。

首次配置向导需要验证：官方个人provider缺key时，是否因企业route有效仍弹个人key引导。允许关闭该引导并选企业模型；若要自动跳过，须找到公开机制，不为此复制向导、伪造个人API key或修改上游。此UI细节不应变成取消个人配置的理由。

企业route启动配置只有企业代理地址和短期内部授权，不含公司key；个人key仅留在该成员的个人credentials。企业账号里的“个人模型配置”属于该服务器成员空间，和个人单机安装不会自动同步或导入。

配置修订按新请求生效，在途请求固定启动快照。组织配置变化只更新企业route，不重置个人route或会话选择。动态route更换使用公开生命周期能力，具体设置/目录同步与引导行为列为验证项，不宣称已接线。

## 9. 备选与取舍

1. 将公司key复制进员工环境：接线简单，但员工shell可读取共享key，撤销轮换分散，否决。
2. 自建LLM adapter重写模型客户端：可集中控制，但重复官方协议/模型能力，升级负担大，首期不选。
3. 官方adapter + 内部模型代理（推荐）：不改官方模型执行链，集中密钥与授权；新增代理运维和Files归属工作。无需第三方网关平台或Kubernetes。

若公司本身已有兼容当前官方协议的受控模型网关，可使用它，仍需确认成员认证、流式协议和文件隔离。不能只凭“OpenAI兼容”宣称兼容当前DeepSeek Messages。

## 10. 实施与有限验收

G1最小公开接口验证：同进程注册个人/企业两个不同provider并使用同一官方选择器；官方adapter连接测试代理、引导行为、仅企业配置写保护、流式工具/推理协议；其中任何缺口先记录，不开始整套复制实现。
G2后台配置：一条组织配置、加密key、管理员更新与脱敏测试，SQLite/MySQL沿用现有基础设施。
G3外置插件与代理：root生命周期、固定成员授权、官方provider配置、请求白名单、Files归属。
G4五组验收后结束本轮：
- 管理员配置一次，A/B都收到真实流式回复并能重开各自记录。
- 公司key不可在员工配置、环境、错误、RPC中读取；伪造模型/组织/对方文件ID拒绝。
- 成员停用和key轮换生效，在途请求处理符合上述约定。
- 官方工具调用/推理及实际支持的文件请求兼容，不新建Agent loop。
- 企业成员个人/企业两条route分别真实回复，修改个人配置不影响公司配置，公司配置修改不覆盖个人；无隐式失败回退。个人单机原配置继续对话，未默认安装企业插件。

不加入限流、配额、收费、多模型供应商平台、Kubernetes或全部业务插件回归。真实DeepSeek访问需有管理员授权配置的有效key；fixture协议通过与真实供应商验收分开记录。

## 11. 尚未验证

受管官方设置的公开写入拦截和首次向导识别；全部Files API路径和共享key文件权限；模型取消和工具调用完整协议；配置动态生效；生产MySQL迁移；真实供应商key。设计与发布包核对不代表这些项目已完成。

## 12. 并存探针结果

2026-10-02最小验证通过：个人/企业provider在同一官方模型选择器中展示，官方Agent各自调用对应端点/凭据并接收fixture回复。未实施公司代理和管理后台；缺个人key时向导、Files和完整组织授权仍待验证。详情 [验证证据](../evidence/enterprise-dual-llm-proof.md)。
