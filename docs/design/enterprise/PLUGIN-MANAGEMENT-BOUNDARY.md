> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业插件管理边界与实施计划

2026-09-30。范围：共享服务器插件清单与管理入口；企业 AI 资源权限继续后置。本文为技术方案，不是已交付页面。

## 结论

复用同一套功能插件，并不意味着每位成员可以安装服务器代码。Skill、专家、资料库内容、连接器定义、项目是业务对象；npm 插件包及 Host Profile 的运行配置是服务器部署对象。两者不能合并成一种权限。

| 身份 | 业务对象 | 服务器插件 |
| --- | --- | --- |
| 普通成员 | 按现有归属和授权使用、创建、修改 | 不开放服务器清单或安装接口 |
| 组织管理员/所有者 | 按明确组织授权管理；不自动获得成员凭据 | 在独立管理后台查看脱敏运行信息；无安装、启停、卸载权 |
| 部署运维人员 | 不因运维身份自动取得业务对象授权 | 用官方 CLI/部署流程安装、升级、回退 |
| 个人单机用户 | 保持原个人功能 | 保持官方个人 Profile 管理方式 |

## 官方能力复用记录

已检查锁定 rc.2 发布包 dsh-client-ui-plugin-manager 的 client/index.d.ts，以及 dsh-plugin-manager 的 index.d.ts。官方 Plugins 页面通过 pluginManager Remote 修改整个 Host Profile，支持安装、启停、卸载、版本豁免。公开 Config 未提供成员级授权或通用只读开关。直接加载此页面并开放 Remote 会改变当前授权边界；隐藏按钮不足以防止调用。

复用官方 Host inventory 获取实际运行事实；不另建插件运行表、安装器、加载器或复制官方页面。首期只实现管理后台只读摘要，因此不需要开放 pluginManager 写接口。正式接入前需逐项核对官方 inventory 输出，制定脱敏映射及固定运维通道。该提供方接口尚未编码，不当成已有 API。

## 实施顺序

1. 保持当前成员 Gateway 服务准入清单，不加入 pluginManager、pluginRegistryProbe、全局 Loader 或 config editor。审计包括 HTTP、WebSocket Remote 和 Agent 工具，不只侧栏。
2. 选择固定服务器到管理后台的认证通道；复用现有认证方式，但运行摘要与成员业务请求分开授权。不允许前端提交任意 Host 地址、服务名或组织 ID。当前只有一个服务器候选，不提前实现多集群。
3. 通过官方 inventory 生成闭合 DTO：包名、版本、启用状态、运行状态、采集时间及数据来源。剔除配置、凭据、路径、环境变量和原始诊断。只显示真实事实，获取失败显示不可用，不回退假成功或静态清单。
4. 独立管理后台增加“服务器插件”只读页，说明由运维部署；用户 DSH 不增加不可用的安装按钮。组织管理员需服务端认证授权；不能将浏览器隐藏当权限检查。
5. 验收成员拒绝、未登录拒绝、管理员只读、不能借此调用写接口、脱敏、退出/撤权与服务不可用。实际 Docker 验收后才宣称页面完成。

## 本轮边界

r32 蓝色品牌已恢复；此方案不更改 Docker、数据库、个人 Profile、原功能插件或官方代码。管理页面未实现，未进行新运行测试。现有 ADMIN-DESIGN 已明确组织管理员不自动等于宿主运维，首期安装使用官方 CLI。下一切片限于运行清单只读提供方与管理员页，不扩展企业 AI 资源策略。

实际采集接线：使用锁定包公开 readPluginInventory(ctx)，每 15 秒通过部署固定 backendUrl/serviceKey 上报 45 秒有效观察；组织由部署环境指定，不从成员浏览器输入。只保留 entries 的包名、meta.version、enabled、fiberPhase，成员 Scope 手工装配对象不冒充 Loader 行。未知版本显示 unknown。生命周期由 ctx.effect 持有，停止时取消定时器与在途请求。

### 2026-09-30 真实服务器运行清单 r33 Docker 联合通过
官方复用：enterprise-web 依赖精确 rc.2 dsh-host-plugin-inventory，调用公开 readPluginInventory(ctx)；通过 ctx.effect 管理 15 秒采集、定时器和在途取消，固定 backendUrl/serviceKey 上报部署指定组织，成员不能选择目标或组织。官方 meta 没有版本字段，版本读取已安装包公开 package.json；失败显示 unknown，不猜版本。只报告公开 Loader 行，成员 Scope 动态装配不冒充 Loader 行。DTO 排除配置、路径、凭据、icon/error/条件表达式。不开放 pluginManager、安装器或全局 Remote。

DSH r33 manifest list sha256:87fb297742ed2fad43ecc9e9977f65089f36203c763b20896c607fab9d3cfaca；管理 Docker candidate-20260930-inventory sha256:5fa6d3706a4ba56528ea577c76906a9f2f056ce7b01e7db89433ccd21bccf1ad，实际静态 Web 源构建随镜像提供。保留原卷/端口，管理19240、用户19239。首次同时启动时后端未ready使DSH连接拒绝并退出；后端就绪后重新启动DSH。部署仍要求后端ready先于DSH，本轮未增加自动重试。

probe-admin-plugins-browser.mjs通过真实 Docker DSH -> Java/SQLite ->管理员浏览器：实际官方版本与 enterprise-web 条目、当前采集时间、闭合脱敏 DTO、普通成员读取403、管理员写方法405、页面表格显示。初次探针选第二页条目但未翻页导致视觉等待失败，改验证第一页真实行后通过，未改变产品授权；诊断时空上报已由下次官方采集覆盖，最终成功证据来自真实官方 Loader 非空清单。1440×1000 CSS viewport、100% 页面截图查看蓝色品牌/菜单/只读表格。DSH双浏览器登录、品牌/设置、本人会话、他人拒绝、退出A/B生命周期回归通过。enterprise-web build、源码Docker两构建、diffcheck通过。无模型调用、个人和官方代码未修改。

45秒过期逻辑已有实现，本轮没有停服等待过期的真实验证；采集生命周期撤销/错误分支单测、MySQL联合、个人完整历史、外部MCP和完整专家团模型仍未执行。只读清单已实际部署，不将此作为所有企业功能最终发布验收。
