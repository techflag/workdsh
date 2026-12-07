> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业完整插件成员归属复查（2026-09-30）

目标：同一个企业服务器、同一个官方 Web 界面，使用原 WorkDSH 功能插件。登录后由服务端已认证成员建立组合；浏览器提供的 principalId 不决定归属。个人默认 Profile、个人 Home 与 19300 共用数据演示保持不变。

## 当前真实验收范围

| 功能 | 状态与归属 | 文件/运行边界 | 证据 |
| --- | --- | --- | --- |
| 资料库 | 原 Library 正式入口；成员 StorageDomain 保存目录/资产；请求 actor 来自身份服务 | 原件/草稿位于成员 root/library，成员 tools 与 systemPrompt 独立 | 19239 Docker 导入/详情、双向四项操作拒绝及重启通过 |
| 项目 | 原 Projects 正式入口；记录带 organizationId/ownerPrincipalId；状态键含组织/成员 | 企业显式 workspaceRoot=root/projects，个人未传参仍沿用原目录 | 双向六项操作拒绝、不同文件目录及重启通过；个人默认 workspace 单测通过 |
| Skill | 原 Skills 正式入口与官方 registry/filesystem/tool-skill | 成员父 scope 的 skills 键独立；includeDefaultRoots=false；仅成员技能目录；导入/草稿/停用/回收显式成员 Home | 真实双成员导入/管理/重启通过；官方工具调用隔离仅 Node 22 fixture 验证，未模型验收 |
| 连接器/MCP | 原 ConnectorManager 正式入口；成员数据库 Domain，凭据沿用成员 Credentials；相同 ID 仍各自解析 | tools/mcpResources 位于成员父 scope；会话选择由成员 sessionPersistence.stat 验证；不启动默认示例 | Docker 相同名称/ID 私有配置与重启通过；Node 22 官方 MCP 真实 stdio/HTTP manager 测试通过；未做 Docker 外部 MCP 联合调用 |
| 专家 | r28c挂载原Experts/Audit/Access及原Client，成员数据库Domain | 成员独立官方Loader/preset；公开standard声明禁用未支持能力；冻结Skill仅成员Home；官方mount补成员祖先 | Docker私有Skill→草稿/确认发布/官方Session创建/绑定/四项越权/重启通过；未模型验收；TeamTools未挂载 |

成员业务 Domain 使用现有数据库适配器，由服务端成员身份限定访问，不新增第二套库或业务服务。文件归属使用成员根目录；磁盘文件不因此变成数据库记录。插件 scope 是服务组合方式，数据库授权及文件检查才是操作边界。

## 专家下一项必要修复

1. `preset-compiler.ts` 已支持企业includeDefaultSkillRoots=false，仅成员目录与受管Skill快照；个人省略参数保持原行为。执行 guard 应按冻结 revision 配置复用，不能重新回退全局 Home。
2. 官方 AgentPresetRegistry 的 inject 为 loader/sessionProjections，registry、standing preset 与成员 Agent 的父 scope 必须一致。不得在共享 root 注册成员专家 preset，也不能用空的 standard 假装原标准模式可用。
3. 原专家依赖官方Agent Teams/Subagents。已通过生产运行层同进程父子Agent服务继承、Team同ID私有任务与A卸载B有效测试；数据库联合子任务恢复及真实模型仍须验证。此项不意味着部署每用户容器。
4. 复用原审计/访问/会话访问插件，提供成员 StorageDomain；专家发布确认和执行接口不能省略服务端 actor 检查。
5. 验收包含 A/B 专家草稿、发布、同名专家、技能引用和冷重启，随后调用真实专家任务。未通过前保持候选明确缺失，不挂空菜单。

## 部署与限制

企业候选 19239 当前镜像 candidate-20260930-experts-r28c（列表 digest 4dbfa96a764611cf4691dd2c6dfb7e614fac55b6924cf7a0d05ed567cea91c2e）。一个 DSH 容器，不按成员复制容器。19300 仍为共用数据演示，不作为隔离验收地址。未升级官方版本，未修改上游或个人默认交付清单，未迁移个人资源。

本轮未执行完整专家、真实模型、MySQL 联合、个人历史恢复副本验收，不宣称完整企业版完成。已有 peer warning（zustand/use-sync-external-store 与 React 19）仍保留，不能把构建成功等同整个依赖树无问题。

企业Team注册通过成员局部Context根视图复用官方TeamService，原Host根不变。同Session ID/同task ID私有任务及A卸载B有效已测（JSONL fixture）。企业原生命令暂时拒绝：官方workspace-write不是读取隔离，Docker unshare用户namespace被拒；未知/任意stdio MCP程序的OS边界没有验收，不能把数据库归属检查称为任意程序隔离。

2026-09-30 r28c补充：原单专家装配已通过真实Docker创建/发布/绑定及冷重启。上方“下一项必要修复”保留追溯，1/2/4已完成本轮装配；3的团队模型执行及5的实际模型调用未完成。官方TeamTools缺Agent局部inject问题仍待验证，当前不安装；仅六行standard能力启用，不称完整标准能力。个人默认入口不改。

### 官方 TeamTools 企业装配闭环（2026-09-30，r29c）

19239已更新candidate-20260930-team-tools-r29c，manifest list sha256:4d2a5ee2f53f6fda58b8d06d5057d06157d7af6aa8363da79061cb49ecd92384，原state卷保留。原TeamTools正式入口在企业member-experts装配；AgentLoop公开Context.extend的tools/systemPrompt/agents惰性读取保持Agent注册层；官方Subagents continuation owner创建子plugin时丢失注入许可，企业组合用inject agents后extend借用已准入成员factory，官方包未改。之前r29/r29b失败记录保留：重复Team policy、缺Agent上下文服务与continuation owner agents注入，不能以任务列表成功当作队友成功。临时诊断仅修改容器自有组合，最终以全新干净镜像替换，DiagnosticTeam不存在。

真实Docker双浏览器各自原session/prompt→team_task_create→spawn_teammate fresh checker→队友模型计算125+275+600=1000→send_message发回lead，两成员通过。验证spawn工具callId对应成功tool/result，原team/member达到active，team/message/queued的senderId属于该child、targetId属于该lead，对方lead/child projections均null。admin probe-shared-docker-team-tools.mjs为显式模型验收；只读probe-shared-docker-team-results.mjs在冷重启后核验持久回执/结果/外来拒绝，不调用模型。

企业web构建通过，身份运行层22项测试通过，新增官方startContinuable实际activation子上下文准入测试（JSONL及确定性LLM fixture、preset接口为测试桩，非数据库/业务分析验收）。真实Docker原专家管理UI/私有Skill引用/发布/Session绑定/四项越权/重启通过；普通会话10项page/rename/prompt/cancel/fork越权拒绝、自有改名、同ID成员标题分离、重启保存、A退出B有效均通过。

范围：原生团队工具可用且基本真实队友执行已验证，不代表专家团资产配置/SOP长任务/子任务冷恢复完整验收。个人入口/Profile/Home、上游代码及19300未改。未执行：完整个人历史回归、MySQL联合团队模型、可用shell/任意stdio MCP OS边界、全部专家团流程；shell继续明确拒绝，企业AI资源治理后置。下一步按原专家团资产实际召唤核对成员技能引用与任务恢复，不另造运行引擎。

### 子任务浏览器继续入口（2026-09-30，r30）

19239候选已更新candidate-20260930-team-recovery-r30，manifest list sha256:9158322176810ed1996b1f365dea5128da1d991cf8572c28ce55195c5ae1d872，原state卷保留。两个企业Gateway装配清单增加已独立安装的subagents服务；个人入口不安装本装配，未修改官方代码。不开放全局服务回退。23项身份运行测试及1项access成员事件测试、access构建通过；新增Remote接收器A/B/撤权/不访问root注册表测试。

真实Docker冷启动后，A经官方session/create幂等恢复parent，再用原subagents/prompt恢复原child ID，新message进入原child日志，B提交该parent/child被拒绝。恢复后模型返回402 QUOTA/Insufficient Balance，没有取得新计算答复；B完整冷恢复模型尚未执行。停止全部本轮模型探针，不把收件成功当成果成功。

原专家团资产验收新增admin probe-shared-docker-expert-team.mjs，原创建/验证/确认发布/绑定接口，配置checker私有Skill与reviewer。第一次只有一个成员被原2～16成员规则拒绝；改两成员后原发布和创建通过，主模型日志明确TRANSPORT失败，未验证角色/冻结Skill挂载和复核成果。后续原子任务402确认模型余额阻塞，未继续请求。不要从单专家旧Skill算例推断完整专家团已通过。

普通Docker会话10项越权、同ID标题隔离、冷重启、A退出B有效复验通过。原Team结果和原单专家Skill结果只读复核另记。个人完整历史、MySQL联合、可用shell/任意stdio MCP OS边界未执行。下一步：模型可用后完成原专家团成员配置/Skill与冷恢复实际成果验收，企业AI治理后置。

### 企业子会话跨成员操作拒绝（2026-09-30，r31）

已部署19239，candidate-20260930-child-auth-r31，manifest list sha256:5a11aa4dabfb0bc7d0f9064fb52fe70a67560f1c02d5db9c3852af9ad1584c9a，保留state卷。首次真实探针发现官方inactive child interrupt对外来ID返回accepted no-op，未执行中断；企业准入不应把此成功回执当授权。仅EnterpriseMemberRemoteContext在调用已准入subagents前，用既有成员数据库SessionPersistence.stat核对parent/child属于该成员，官方仍拥有父子关系与运行生命周期；不修改个人入口、原插件业务或官方代码。

新增admin scripts/probe-shared-docker-child-authorization.mjs。冷启动后A/B各自通过官方durable parent address读取原child历史；对方page、prompt、interruptByParent均返回拒绝，本人inactive interrupt接受，子日志asOfSeq保持不变，两成员通过。没有本人模型prompt，没有模型调用。身份build与24项测试通过，新增测试确认foreign inactive interrupt在原生no-op函数调用前被拒，未调用root registry。不是实际运行中模型中断或完整专家团业务验收。

普通会话十项越权、本人改名、同ID标题隔离、重启保存、A退出B有效复验通过。完整专家团资产角色/冻结Skill/成果及双成员子任务恢复后新模型答复，仍待此前模型402余额阻塞解除后验收；本轮未重试模型。MySQL联合/个人完整历史/可用shell与任意stdio MCP OS边界未执行。

### 2026-09-30 企业品牌 r32
已源码构建并部署 candidate-20260930-brand-r32，manifest list sha256:2454bcefba05ee0b85a54f555030e444ea182cd225a9b3fe66d749bfee984a98，19239 与 state 卷保持。企业客户端构建复用现有 bundle Brand.tsx（workdsh-ui 蓝色 LogoMark），通过官方 sidebar.brand.name/mark Slot 与 ctx.plugin 生命周期显式装配；没有载入个人 bundle Host 或复制业务实现。enterprise-web build、Docker build 与双浏览器 brand/现有侧栏/Settings Appearance 打开关闭/会话隔离/退出 A 返回登录 B 仍有效通过，无模型调用。1440×1000、100% 截图人工检查蓝色标志、品牌、浅色协作页面及设置底部入口。个人代码配置、官方 DSH 未改。

原“缺插件菜单”结论需区分缺功能与管理权限：官方 plugin-manager 的公开类型明确管理整个 Host Profile，安装/启停/卸载会影响全体企业成员，不能直接准入普通成员 Gateway。本轮不装空菜单或伪造只读清单，不开放全局插件安装；插件管理页面尚未交付。下一步需要服务器管理员管理与成员使用的边界方案，复用官方页时必须按方法授权，不能仅隐藏按钮。模型专家团/MySQL/外部 MCP/完整个人历史未执行。
