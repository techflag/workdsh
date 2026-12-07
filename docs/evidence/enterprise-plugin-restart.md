> 历史记录：本文针对已退役原型或早期候选，不作为当前实施约束或本轮验收。现行需求见 [ENTERPRISE-REQUIREMENTS](../ENTERPRISE-REQUIREMENTS.md)。当前只保留单ECS按账号官方进程和后台内部API手填，不维持旧路线兼容层。

# 企业浏览器插件恢复验收

2026-09-29，浏览器专项。只使用显式安装企业身份/协作插件的临时 A/B Profile，独立 Linux 成员容器与数据卷；不修改个人配置、原 A/B 实例或上游。该测试镜像不是默认产品交付。

## 发现与修复

连接器输入入口在 `snapshot.blank` 时无条件保存空选择。刷新或重启后打开尚未发送消息的会话，会擦掉用户已选的 MCP。已改为从业务服务读取持久选择：新会话因无选择记录仍为空，已有记录按会话保留。管理服务及工具授权逻辑未改，不加入企业条件分支。

修复包 build/typecheck 通过；独立个人 Home 的 MCP 工具、资源、模板、示例目录查询、停用/启用、多实例、默认空选择及会话工具隔离探针通过。此处不是完整个人浏览器恢复证明。

临时 Linux 安装包 SHA256：`926323036fef77df2414f5205bc614e5c4246acff0eb96218e3fb70f3e8639c2`，包名 workdsh-plugin-connectors，0.1.0-alpha.4 本地候选（未发布）。测试镜像 ID `sha256:ac55ac85b09be3ffa2a5d6ec5e3851ceb5b84961c3e26065aae02494f39b2198`。278 个官方 DSH 包实例均为 0.1.7-rc.2。原镜像及原实例未升级。

## 验收范围

测试通过正式 Connection 和原生浏览器创建专家会话、编辑/启停测试 Skill、导入库资料并选固定 revision、保存 MCP 选择。随后重启两成员 Host 与跟随其网络命名空间的入口容器，在全新浏览器中重新登录，核对业务对象、实际资料文本和 B 的访问拒绝。

完整重启结果以 `.artifacts/linux-plugin-compatibility/restart-result.json` 和管理仓库 STATUS 的实际运行回执为准；首次运行中入口未随 Host 重启导致网关启动失败，已修正测试编排。后续旧包运行再次观测到 MCP 选择清空，不能记为成功。

未执行：正式个人安装后的浏览器刷新/重启回归、Linux 插件完整卸载重装、生产数据库部署、完整发行清单审计。布局和颜色没有变化，不据此宣称视觉验收。企业 AI 资源权限仍不在本轮范围。

最终 session3680 退出0，`restart-result.json` 所有上述恢复/隔离项为true，模型调用0。原生资料库页面在恢复后可见，截图 `enterprise-restored.png`。恢复阶段之后的退出、旧标签拒绝、另一成员继续有效、后台成员材料与管理员非参与方拒绝检查也通过。临时成员容器、网络、数据卷已清理。

## 个人浏览器恢复与外部包独立生命周期（2026-09-29）
个人浏览器探针 session94064 退出0：独立合成测试Home /private/tmp/workdsh-experts-package-nUetNo，Profile未安装企业插件；原生空白Session默认无MCP，明确选择后刷新、Host冷重启及全新浏览器均保留选择。4项通过，modelCalls=0；证据 workdsh/.artifacts/connectors-personal-browser/result.json。原个人配置和历史数据未升级或迁移。

独立Linux维护容器通过官方CLI分别移除、离线重装企业协作和企业身份两个外部包：包路径及bundle移除、其他直接依赖不变、重装恢复恰好一个bundle。session41038通过后证据复制路径错误，容器已清理，因此重新完整执行session92650退出0并成功保存 workdsh/.artifacts/linux-plugin-compatibility/external-package-lifecycle.json。没有成员卷、凭据或网络，模型0；测试容器已清理。这仅为包安装生命周期，不代表已认证Host入口撤销或成员数据保留验证。

协作client服务回归5项通过，包括身份缺失不暴露工具、身份不匹配拒绝、dispose撤销工具；使用测试HTTP服务，不能替代真实后台的卸载验收。CLI help曾在默认Home初始化空的lifecycle测试Profile，已核实空依赖并仅清理该新建目录；原个人数据未改变，但不能宣称默认Home完全零文件操作。

下一步仍为已认证企业Host的外部插件卸载/重装与成员数据保留；正式发行清单审计、真实组合新增计数门禁、持久数据库部署未完成。个人/企业AI资源权限保持暂缓；Desktop不推进。

## 已认证企业协作插件卸载与重装闭环（2026-09-29）
新增 --plugin-lifecycle 专项。仅临时A/B成员容器、真实测试后台、独立卷和同地址网关；原个人及原A/B实例不升级。先完成专家/Skill/库/MCP业务及冷重启基线，再停止临时A Host与入口，使用无网络、无运行令牌的维护容器，通过官方plugin CLI移除协作包。依赖镜像独立替换，成员继续使用同一私有数据卷；B保持运行。恢复使用原审核tgz经官方CLI重装，不自建Loader、不修改上游。

首次session43815、52960维护失败；补充仅维护期间的离线artifact目录映射。session86917确认为 pnpm store 路径不一致，显式采用镜像原有/root/.local/share/pnpm/store/v10后session4155完整退出0。加入镜像无成员数据/无运行或模型凭据环境变量，以及重装后A菜单和原共享记录直接断言；最终session43934完整退出0。

卸载后A仍可正常认证，协作菜单和materials接口移除（404）；B仍可读原共享记录。重装后A协作菜单恢复、原共享记录可读；专家绑定、编辑Skill、库固定revision与正文、MCP选择及真实子进程ready恢复。两个成员通过官方Persistence恢复原两条测试消息，对方Session ID不可读；退出回登录、旧标签拒绝、共享CSV/DOCX下载及所有者非参与方拒绝复测通过。维护前后成员文件字节一致（仅排除依赖目录、artifact映射、package.json、pnpm-lock.yaml和官方.plugin-manager/logs）。全程模型0。

证据：workdsh/.artifacts/linux-plugin-compatibility/member-package-lifecycle.json、lifecycle-removed.json、restart-result.json；重装A共享记录断言见session43934回执。临时容器、成员卷、网络和两阶段依赖镜像按本次所有权清理；docker查询无本次残留。脚本语法、Python编译及diff检查通过。

范围限制：这是企业协作外部包的真实卸载/重装证明；企业身份插件移除后的企业拒绝启动/禁止回退个人模式尚未验收，不能据此宣称整个身份插件生命周期完成。工具注册直接枚举未新增，当前撤销证据为协作菜单、HTTP路由及已移除bundle。持久数据库（当前测试后台H2内存）、完整发行边界审计、真实模型组合新增计数门禁仍未完成。企业AI资源权限继续暂缓，Desktop不推进。
