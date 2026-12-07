> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业身份外部插件生命周期与入口拒绝访问

## 企业身份缺失拒绝访问与生命周期（2026-09-29）
发现企业网关仅校验后台成员与grant，未校验成员Host的身份插件是否仍可用。新增反例测试：身份接口404仍返回Host页面200，测试失败，确认真实入口检查缺口。网关增加固定Host的status探测：拒绝缺失/异常响应、个人mode和不匹配principal；未登录的正常企业身份仍可展示登录页。HTTP与launch拒绝503，WebSocket拒绝401，已打开连接的1.5秒定时检查在身份服务失效后撤销该成员网关Session；恢复服务不会复活旧Session。中文不可用提示不泄露内部凭据。仅企业网关改动，个人入口及插件实现不改。

网关成员隔离10项测试通过（session89717），包含个人回退拒绝、异常principal、旧连接撤销/B保持有效及恢复后重新launch；使用可控服务，不能替代真实部署。真实Linux --identity-lifecycle session38739退出0：官方CLI停Host后移除身份外部包；真实Host身份接口404，企业launch503，浏览器回管理登录入口而非个人工作区，未授权私有路由401，B认证和原共享记录仍有效。官方CLI重装后同一成员卷恢复登录、专家绑定、编辑Skill、资料固定revision/正文、MCP选择/ready和私有测试Session；原共享记录可读、退出回登录/旧标签拒绝/所有者非参与方拒绝通过。模型0，维护前后成员文件字节一致（排除依赖/清单/锁和官方操作日志）。

证据 workdsh/.artifacts/linux-plugin-compatibility/identity-removed.json、identity-package-lifecycle.json；identity结果最初写入通用member-package-lifecycle.json，已依据package字段校验后另存identity文件，并修正输出路径。最终网关代码下协作卸载/重装复测session29367退出0，恢复独立member-package-lifecycle.json证据。两个候选镜像均验证不复制成员Profile/Agents/sessions，不含运行令牌或模型密钥环境变量。所有本次容器、卷、网络与依赖镜像清理，语法/Python编译/diff通过。

该证明是企业公开入口的拒绝访问；身份包缺失时内网官方Host仍可启动（本轮实际观测到），尚未增加部署启动前的必需包检查。不能声称Host拒绝启动或默认发行部署已完成。原运行网关、原个人与A/B实例未替换或升级，上游不改。后续继续部署启动检查、完整发行清单审计、真实模型组合新增计数门禁和持久数据库（当前测试H2内存）；企业AI资源权限仍暂缓，Desktop不推进。

## 企业部署启动前必需身份包检查（2026-09-29）
新增可复用部署前置检查 member-enterprise-preflight.mjs，在企业测试入口启动官方DSH前读取官方Profile清单，要求企业身份包作为直接依赖安装、bundle被选中、实际包名正确、公开入口与bundle patch存在且可解析。不导入/执行插件、不写Profile、不调用模型。该检查仅企业部署入口使用，个人入口不接入；身份运行时初始化异常仍由上一轮网关可用性检查拒绝公开访问，本检查不是自建Loader或完整Cordis patch解释器。

测试入口及Dockerfile引用前置检查；两份显式绑定新入口的浏览器/后台网络探针同步挂载helper，避免旧候选镜像中缺文件。新增隔离目录测试覆盖正常安装、不执行插件模块、不改清单、未选择bundle、缺少依赖、入口缺失和patch缺失；与网关隔离测试合计11项通过（session90691）。

首次真实容器运行session79462在基础插件页面阶段被延迟引导弹窗遮挡，未进入卸载，不能算启动拒绝成功；改为点击专家菜单前正常关闭已知引导，并对短暂遮挡有限重试，不强制点击。最终 --identity-lifecycle session49898退出0：官方CLI停Host后移除身份外部包；A在前置检查退出非0，错误为必需身份包未安装/未选中，没有启动官方DSH Host，也没有生成bootstrapURL。A/B各自原两条官方测试Session消息仍可恢复，跨成员Session ID拒绝。重装审核tgz后同一成员卷正常启动、登录、专家私有绑定、编辑Skill、库固定revision/正文、MCP选择/ready和原共享记录均恢复；退出回登录/旧标签拒绝/管理员非参与方拒绝复测通过。维护文件字节一致（排除依赖、清单锁及官方操作日志），模型0。

当前证据 workdsh/.artifacts/linux-plugin-compatibility/identity-package-lifecycle.json 的 missingIdentityHostStartupDenied=true；上一轮“内部Host启动但网关拒绝”的证据另存 identity-gateway-package-lifecycle.json，identity-removed.json仍代表上一轮网关拒绝，不能混作本轮入口运行结果。临时容器、网络、卷、依赖镜像按本次所有权清理；语法/Python编译/diff通过。

原个人/原A/B实例、原运行网关未替换，上游未修改，也没有发布新的企业部署镜像。本轮仅完成测试部署入口的启动保护及真实卸载重装验证；正式部署集成、完整个人/企业发行清单边界审计、真实模型组合新增计数门禁、持久数据库仍未完成。企业AI资源权限仍按用户决定暂缓，Desktop不推进。
