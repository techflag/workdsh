> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业服务器下一阶段：Provider 复查与有限计划

日期：2026-09-30。状态：源码与部署组合审查完成；下一阶段准备，不代表多用户安全验收。用户要求先复查 team / isolated，不在本次修改运行代码或部署。

## 复查证据

- library-team、runtime-isolated 的 src/tests 仅为 .gitkeep，无 package.json、加载入口或实际服务。
- identity-enterprise 已有 server、member-services、database-sessions、database-storage、database-credentials 组合：复用官方 Connection、SessionPersistence、Storage 接口；成员 scope 是进程内对象，不是成员容器。它们未接入当前 19300 演示，不能以已有源码当成已交付。
- 当前服务器入口认证后进入同一个 local identity Profile，仍共用演示数据；登录不是数据隔离。
- providers/README 的“当前均为规划骨架”已经过时。identity-local/browser-session/identity-enterprise 有实现，另外三项是骨架。

## 决定与边界

library-team 表达团队资料存储能力，不是企业组织身份，也不是官方 Agent Teams。当前没有必要新建此 provider：先复用资料库业务服务及其公开契约，把服务器持久化、主体与授权接到现有企业适配。只有实测发现资料内容/二进制存储公开契约缺口，才决定是否需要独立资产 backend；不建立第二份资产真源、不直接访问其他插件表。

runtime-isolated 表达执行隔离需求。数据库按组织/成员授权能保护会话与业务对象，不能防止任意 shell、代码、文件工具读取另一成员目录或进程环境。该安全需求必须保留；独立 provider 包是否必要，先通过锁定官方执行接口探针决定，不立即实现通用 worker 框架。一个服务器部署不等于每成员一个 Docker；不预启动成员容器，不在本阶段加入限流/排队系统。若现有公开执行面无法保护某工具，企业候选暂不开放该工具，不把目录分开或 Cordis scope 当成完整执行隔离。

个人默认 Profile、个人 Home、专家/Skill/资料库/MCP 原有行为保持；企业通过显式 Profile/provider 组合接入。禁止自动导入个人资源、全局当前用户、跨成员缓存回退和共享连接密钥。

## 下一阶段顺序与退出条件

1. 接通已有企业服务器组合与真实登录身份。保留官方 Web 与现有插件，仅替换企业 Profile 的身份/持久化适配。记录服务注册、长连接、订阅和缓存归属；不让浏览器指定可信主体。
2. 会话隔离第一闭环。SQLite 测试、MySQL兼容沿用现有数据库接口。A 创建会话，B 列表/搜索/直接ID/事件跟随/修改/删除/恢复/fork 均不能访问；A 退出、成员停用、进程重启后重验。管理员不默认读取私有内容。真实 Docker 登录端到端通过才签收。
3. 插件与文件归属闭环。覆盖项目、专家对象、Skill 内容与资源目录、资料正文/下载/预览、MCP 连接与成员授权；页面与 Agent 工具均检查同一主体。预装公共定义与成员私有配置区分。先核对各插件公开服务/官方 Storage backend 是否足够，不为每插件另造企业版本。
4. 执行隔离最小探针。核对官方文件工具、shell/代码、cwd、环境、子任务和取消接口；以实际跨成员读取/写入反例决定必要扩展。未证明安全的执行能力不对多人候选开放。此项完成之前不能宣称完整企业运行隔离。
5. 显式分享闭环。仅用户选定的内容、原文件和生成文档进入分享；接收方直接查看/下载，不自动 AI 分析。私人会话不会随分享自动开放。

每步记录具体失败与通过证据，不全量反复测试未变化功能。当前 19300 共用数据演示保持，隔离接入先在独立候选验证，验证通过后再更新测试入口。

## 官方能力复用与未执行项

源码依据：identity-enterprise/src/server.ts、member-services.ts 和各数据库适配；官方版本 0.1.7-rc.2。下一步编码前逐项核对发布包 exports/types 与已有真实探针，不复制官方 Remote/Session/Loader/执行器。此次仅文件与源码审查，未运行新的隔离测试、未修改运行代码、未更新 Docker；没有签收 provider 或完整企业版。
