> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业与个人模型并存最小验证

2026-10-02，官方DSH 0.2.0-rc.2。临时Profile只装官方base/web，以只读链接复用已安装官方制品，新增临时验证插件。未改个人18989、企业Docker、上游代码或正式功能包。实验进程已停止。

## 最终通过

1. 保留官方个人deepseek-official；通过公开registerDeepSeekProvider新增workdsh-enterprise-deepseek，无重复注册或覆盖。
2. 原生模型选择器展开Model目录后同时显示DeepSeek、DeepSeek（企业），模型ID相同仍属不同provider。截图与实际DOM核对。
3. 个人凭据用官方credentials/set写入；官方session/selectModel选择个人路由，真实官方Agent经过官方DeepSeekAdapter接收PERSONAL_REPLY。
4. 企业使用同一官方DeepSeekAdapter helper，独立端点与测试授权，原生Agent接收ENTERPRISE_REPLY。
5. 本地Messages SSE fixture记录两条路由各自端点/鉴权匹配；目录和响应检查通过。

说明：请求还包括官方标题生成，因此fixture每条路由有两次调用，不是两个员工进程。

## 发现与纠正

- 官方API-key包的route固定deepseek-official，新增企业route需公开helper，不重复安装该包。
- 官方Profile条目ID是llm-deepseek，不是插件导出name llm-deepseek-api-key。第一次测试patch目标不正确导致个人请求没有进入本地fixture；使用无效测试凭据的官方请求返回401，未使用真实key，纠正ID后全部请求进入本地服务。
- 原生选择器的Model是menuitem，需要点击展开；仅打开根菜单不能判断企业模型缺失。
- 官方session/prompt没有model字段，模型选择通过session/selectModel；最终使用正确接口。
- 环境提供的DEEPSEEK_API_KEY在官方credentials中只读，credentials/set明确拒绝遮蔽。最终移除该环境值并走官方设置对应credentials API，因此企业不能挤占个人凭据名。

## 明确范围

此为真实官方Agent/adapter + 本地测试供应商协议，不是真实DeepSeek回答。企业测试授权由临时插件提供；公司root代理、加密密钥、后台配置与组织鉴权未实现。没有验证配置修改互不覆盖、企业失败不回退、Files API归属、缺个人key时首次向导或原生企业设置展示/只读保护。不得据此宣布这些项目通过。

最终onboarding=false是在个人测试key已经配置的条件下，不证明缺个人key的向导问题解决。

证据 .artifacts/dual-llm-proof/result.json、selector.png、probe.mjs、run.mjs。

结论：推荐个人官方provider与新增企业provider并存；无需第二套官方界面、模型SDK或Agent loop。下一步实施范围为后台组织模型配置与外置企业provider/root代理，按技术方案独立审查。
