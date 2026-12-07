> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业模型首轮实现验证

日期：2026-10-02。未修改官方 DSH。

- 管理后台 OrganizationModelsTest：SQLite 下加密保存、管理员权限、修订冲突、空密钥保留、停用及内部接口错误服务密钥拒绝通过。此为服务/控制器测试，不是浏览器端完整验收，MySQL 尚未执行。
- 后台 web npm run build 通过。
- llm-enterprise proxy.test.mjs：实际 HTTP 请求验证成员认证、模型白名单、图片拒绝、密钥不返回、上游密钥注入及回复转发通过。
- /private/tmp/workdsh-dual-llm/actual-runtime.mjs 使用实际新增插件、代理、官方模型选择器与 Agent，模拟身份及供应商。个人与企业分别收到回复，端点和认证均匹配。结果 actual-result.json。

尚未完成：候选 Docker 更新与后台联调、真实模型供应商请求、文件和图片支持、运行中停用撤销。模型目录变更目前需成员运行时重启。企业扩展显式安装，个人清单没有默认加入该插件。

## 候选 Docker 联调

- 后台镜像 workdsh-admin-shared:llm-candidate-20261002，保留 SQLite 原测试卷，实际后台入口 http://127.0.0.1:19340/。用户镜像 workdsh-member-server:llm-candidate-20261002，显式 WORKDSH_ENTERPRISE_MODEL=1，用户入口 http://127.0.0.1:19459/，原卷保留。旧 19239/19240 环境本轮未更新。
- 实际后台接口：管理员加密保存测试配置，返回无密钥；A、B 请求后台模型配置与 root-only 内部密钥接口均为 403。
- 实际后台页面：配置页加载、密钥输入框为空、浏览器保存停用成功。首次导航探针因菜单 role 选择不匹配超时，改为真实可见文字定位后通过；不是产品登录故障。
- 实际官方用户页面：A、B 的 llm/listProviders 及模型选择器同时含个人与企业入口。官方首次引导遮罩需正常完成后再操作菜单。
- 保存停用后，两个已运行成员的 root 代理对 config 和 Messages 新请求均拒绝 503，没有模型供应商调用。首次验证读取旧登录凭据得到 403，改用当前有效登录后验证停用状态。
- 测试配置为无效临时密钥并已停用，未使用真实公司 API Key；真实供应商聊天正文验收仍未执行。模型目录更新仍需成员运行时重启；运行中请求撤销、图片/文件支持仍未完成。
- 证据 .artifacts/enterprise-llm-docker/。本轮不修改个人 Profile 或 Desktop，不修改上游。

- 候选用户端重启后 A、B 重新登录：企业 provider 不再注册，deepseek-official 个人 provider 仍存在，两项通过。

## 后台变更同步修复
- 原因：原插件在首次加载得到 503（尚未启用）时直接返回，之后后台保存不会注册模型。
- 改用官方公开 DeepSeekAdapter 与 LlmRuntime.registerAdapter/handle.replace，定期读取无密钥配置，生命周期由 ctx.effect 管理。官方 adapters-updated 通知驱动共同选择器；不复制官方页面或修改上游。供应商认证仍由 root 代理负责。
