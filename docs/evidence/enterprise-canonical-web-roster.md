> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业官方 Web 客户端统一来源证据

日期：2026-10-01。范围：`activeWorkstream=enterprise-profile-convergence` 的官方清单恢复前置，非完整企业 UI 或产品升级验收。

## 官方能力复用记录

| 字段 | 实际来源与边界 |
| --- | --- |
| 官方包 | `@deepseek-ai/dsh-base@0.2.0-rc.2`、`@deepseek-ai/dsh-web-app@0.2.0-rc.2` 已发布包的 `cordis.patch.yml` 与每个客户端包的 `package.json` `dsh.client`/`exports["./client"]` |
| 原生所有者 | 官方 Loader/Profile 与 ClientModules 装载；官方插件拥有设置、会话、右面板页面；未新建 Loader、Host/Client 核心或复制页面 |
| 直接复用 | 客户端制品、配置和 `!!js` 条件来自官方包；源 SHA 进入派生 JSON |
| 企业差异 | 安装浏览器制品与开放 Host 服务分开：共享根只准入审查过的 Node 配套；成员 API、成果操作、市场探测不能借 UI 包名直接开放 |
| 可重复入口 | `scripts/official-web-clients.mjs`；生成与漂移检查 `scripts/review-enterprise-profile.mjs` |
| 边界 | 不改上游、不按成员建 Profile/容器、不默认捆绑企业插件到个人/Desktop；不在本切片开发企业 AI 资源权限 |

## 生成结果

统一来源当前得到 **66 项声明**，而非此前按名称前缀导出的 56 项。53 项已审查共享 Host 配套生成到 `deploy/enterprise/profile.patch.yml`；13 项成员浏览器制品由企业客户端构建从同一来源取得。13 项不是第二套页面列表，分别对应 Typert、Gateway、Remote 事件、Session、Workspace、Files、Jobs、Terminal、Connection、上传、会话导出、成果文件与插件市场探测等官方双面能力的 Host 所有权差异。

原有企业 Host 配置行与环境表达式保留。官方条件也保留；企业对用户要求的 Browser iframe 另加 `disabled: false` 的显式覆盖。该面板不等于浏览器自动化插件或独立 Chromium 服务。动态目录选择器等 Host 子模块不在补丁根声明数量中，需另外验证真实提供方与成员边界。

`profiles/shared/official-web-clients.json`、`profiles/enterprise/current-roster-review.json` 及企业 YAML 的官方行都是生成结果。它们不能独立手工维护，也不表示全部 Fiber 已激活或后端全部可用。

## 已发布 Node 半面审查

逐项读取原 55 个候选共享 Host 包的公开根入口，没有加载它们，也未修改上游。40 个是空 Node 半面；另外 15 个有实际行为。依包名前缀把这些全部当成纯 UI 的初次分类不成立，现已修正：

| 当前准入 | 数量 | 公开实现的实际职责 |
| --- | --- | --- |
| 共享 Host 空半面 | 40 | 空 `apply()`，保留官方配置声明及浏览器元数据 |
| 共享 Host 基础服务 | 2 | ClientModules 与 HMR；负责官方制品装载和更新 |
| 共享 Host 公开配置注入 | 3 | Shortcuts、DocumentPreview、Models Onboarding 的页面 bootstrap |
| 共享 Host 可选设置注册 | 7 | Theme、Locale、Settings、General、Conversation、Chat、Account；注册官方设置元数据不授予成员读写根设置 |
| 保留官方禁用条件 | 1 | ProductAnalytics 实际拥有账号遥测 Remote，官方非 Desktop 条件仍禁用 |
| 移出共享 Host | 2 | Deliverables 拥有成员文件和变更路由；PluginManager 拥有 RegistryProbe HTTP 请求服务 |

`profiles/shared/official-web-host-review.json` 记录当前 53 个根入口的职责与 SHA256。这是安全审查记录，浏览器声明仍从唯一官方补丁及元数据导出。新增包、锁定版本变化或已发布 Node 入口指纹变化都会拒绝自动共享 Host 准入。成员浏览器制品不自动启动对应 Host 服务。

成果模块公开 `apply(ctx)` 依赖 `systemPrompt/connection/sessionQuery/sessionController/workspaceFiles/fs/sandboxPolicy/workspaceChanges`，通过 Connection 注册 `/api/present.host`、`/api/present.open`、`/api/changes.summary`、`/api/changes.open`、`/api/changes.diff`。必须由成员授权上下文提供文件和会话服务；WorkspaceChanges 的 git/子进程执行边界尚未完成，因此本轮不在成员或共享根偷渡启用成果操作，也不返回假成功。

PluginManager 的 Node 半面是官方 `PluginRegistryProbe` Remote Service，会通过 Host HTTP 请求 npm/npmMirror 两个固定 ping 端点。普通成员并不因此获得安装或宿主探测权限；本轮保留其原生浏览器制品，Host 探测服务保持未准入。

官方 Cordis Client Runner 的 Node 半面为空，但浏览器依赖原生 `dynamicCordisRunner` 的 inspect 同步。公开 `@deepseek-ai/dsh-cordis-host-runner` 的 `DynamicCordisRunnerService` 构造仅创建其原生注册表，`syncInspectManifest()` 真正校验并保存 manifest，`inventory()` 读取该实例的原生库存。该能力不能转接共享根的动态代码执行器；候选企业接入限定成员实例与只读 Remote 方法，定义和 Host 执行仍需显式安全方案。此处只记录接口审查，不作为已运行验收。

## 个人入口核对

静态核对 `scripts/install-preview.mjs`：个人安装使用官方 CLI 的 `--from-default-profile web`，随后安装锁定的 `dsh-base` 和 `dsh-web-app`；自研共同功能目录来自 `sharedProfileFeatures()`。未发现另一个维护个人官方 UI 名称列表的安装逻辑。安装器还检查实际版本、官方 required peer、CLI/ConfigEditor 共用 app-boot、AgentLoop/preset 共用 scope 与当前自研制品字节。

本轮未调用安装器升级用户原个人 Profile；静态核对不作为新个人运行验收。18989 的旧版恢复对照及 Desktop 目标版本升级仍未完成。

## 本切片检查

- Node 22 下 `node scripts/review-enterprise-profile.mjs --write-profile` 生成配置与精确依赖。
- `node scripts/review-enterprise-profile.mjs --check`：声明及配置来源一致；所有实际客户端依赖精确锁定；成员 API 没有装在共享根 Host。
- `node --test tests/planning/enterprise-web-roster.test.mjs`：生成字节稳定；官方 UI 缺项恢复；`!!js` 标签丢失识别；误放根 Host 的成员服务移除；企业 Host 配置保留；新 `dsh-client-*` 或已审查实现变化拒绝共享准入。

实际结果：生成命令与 `--check` 均退出 0；上述 Node 测试 **5/5 通过**。以上不包含 Docker 登录/页面截图、设置保存、Office、成果差异/文件打开、终端操作、收费模型或 Desktop packaged runtime 测试，本切片这些运行检查未执行。

## 仍待验收

成员设置与 Browser 按独立真实 Docker 证据验收，不能用菜单存在证明配置属于当前成员；宿主安装/Loader 配置编辑仍需运维权限。Office 成员服务、成果文件打开/差异后端和终端执行边界仍未完成。本轮新清单未据此宣布已部署；当前 Files r40 的有限证据与正在开发的新清单必须分开。完整企业 UI、原个人 Profile 和 Desktop 同步升级均不得标完成。
