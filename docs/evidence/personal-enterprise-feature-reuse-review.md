> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 个人与企业功能复用核对（2026-09-30）

本次是源码与装配核对，不是完整功能回归；未新增运行测试，未更新 Docker。

## 已确认

` scripts/build-enterprise-web-client.mjs `直接读取专家、技能、连接器、资料库及项目各包的 `dist/client.browser.js`，原样放入企业客户端组合，并调用各包公开 Client 插件。没有企业专属的这些页面副本。

`packages/providers/enterprise-web/src/index.ts`通过公开插件入口加载同一 Host 功能包。资料库、项目、技能的业务服务没有在 enterprise-web 中复制。企业装配提供成员 Context、路径与权限边界。

| 功能 | 页面来源 | 服务来源 | 企业差异 |
| --- | --- | --- | --- |
| 专家 | workdsh-plugin-experts 同一 Client | 同一 Experts 插件 | member-experts 组装成员 preset/访问桥；标准 preset 部分能力禁用 |
| 技能 | workdsh-plugin-skills 同一 Client | 同一 Skills 插件及官方 SkillRegistry/Filesystem | 指定成员 agentsHome/dshHome/importRoot，禁用默认全局扫描 |
| MCP 连接器 | workdsh-plugin-connectors 同一 Client | 同一 ConnectorManager 与官方 MCP 服务 | 不生成示例连接；注入成员 Session 归属检查 |
| 资料库 | workdsh-plugin-library 同一 Client | 同一 LibraryManager | 成员 Context 与成员 library 文件目录 |
| 项目 | workdsh-plugin-projects 同一 Client | 同一 ProjectManager | 成员 Context 与成员 projects 工作目录 |

## 未对齐与修正目标

1. SkillHub：企业组合额外加载 `skillhub-plugin/client`，其自带 Plugin Plaza 页面与页脚入口形成另一条流程。安装接口来自原版插件；不能因此声称复用了 WorkDSH 同一个技能页面。应由共享技能页面提供可选市场接入，企业装配只提供成员安全的服务，不另保留企业 marketplace 页面。
2. 当前共享 SkillsPanel 源码没有 SkillHub 在线入口，只显示本地技能目录。仓库历史也记录移除 SkillHub 骨架；因此用户个人端可见的版本与当前源码是否相同尚未确认。此前声称企业只需完全沿用现有个人 SkillHub 流程，缺少实际版本依据。
3. 专家企业装配限制标准 preset 能力（包括命令执行未启用），是真实功能差异，需要界面明确说明；不能把它归纳为单纯的数据路径差异。
4. 企业客户端组合手写版本与来源列表，可能随功能包升级漂移。当前同一制品复用已确认，但还需装配版本同步检查，不能以同名包推断所有部署长期一致。

## 用户确认原则

个人与企业使用同一个页面组件、同一个功能插件及同一套业务服务。企业登录、授权、成员数据及运行边界由企业装配/提供方负责；不复制页面或业务管理器，不改上游 DSH。共享资源政策继续待讨论。本次未改变个人默认 Profile。
