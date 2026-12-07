> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业参考项目评审（2026-09-30）

参考 https://github.com/lin-strive/deepseek-harness-enterprise ，只读源码 commit 88ecfa32ffcc8e2f59d7dbdb4dc93399af65a340，未执行参考项目代码、未引入依赖。

README、docs/ARCHITECTURE.md、runtime/company.cordis.yml、src/CompanyHarness.Desktop.Core/Runtime/HarnessProcessManager.cs 已核对。该方案为每员工 Windows 电脑本地官方 Harness + WebView2，独立本地 DSH_HOME；服务器管理身份/激活和 LiteLLM 虚拟 key。不是一套共享浏览器 DSH 的服务器多用户实现，PostgreSQL 管理库不等于集中保存 Harness 会话。其 overlay 也显式禁用模型设置/插件管理，并非全功能无条件保留。

可采纳：完整官方 Web 作基础，只叠加明确企业配置；官方 Runtime 只读与用户数据分离；员工和管理员入口分离；不侵入修改上游。不可照搬：Windows 壳/每机器本地隔离、虚拟 key/限流预算不解决当前共享 Host 的会话及文件授权问题，用户要求先不做模型配额。

当前错误与收敛：手工列举企业 Web 插件遗漏官方 General，造成 Settings 消失，是装配缺陷，不应以“企业不同”合理化；恢复官方 Settings，继续逐项复用现有 WorkDSH 插件，不重写业务页面、不制造空菜单，不将个人磁盘接入企业。后续以公开官方组合为基线梳理缺漏，企业覆盖只管身份、成员数据路由和协作。当前专家/Skill/资料库/MCP 尚未企业装配，不能声称完成。
