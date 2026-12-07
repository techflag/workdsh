# WorkDSH 国际平台推广稿

这三篇分别针对不同阅读场景写作，并非同一篇中文稿的直译。DEV Community 和 LinkedIn 已发布；HackerNoon 已提交编辑审核。

| 平台 | 稿件 | 角度 | 配图 |
| --- | --- | --- | --- |
| DEV Community | [We Had Skills, Experts, Connectors, and Projects. Why Build Plugins?](./01-dev-community.md) | 给开发者解释项目与插件的边界，以及何时值得写插件 | 横版概念封面 + 项目、SkillHub、dsh-market 实机截图 |
| HackerNoon | [When an AI Workspace Needs to Become Software](./02-hackernoon.md) | 产品与架构思考，用设备巡检说明软件记录、状态和规则的价值 | 横版概念封面 + 三张实机截图 |
| LinkedIn | [From AI Projects to AI Applications](./03-linkedin.md) | 较短的观点帖，强调可复用业务操作与近期更新 | 竖版概念封面 + 项目、SkillHub 实机截图 |

DEV Community 发布地址：[We Had Skills, Experts, Connectors, and Projects. Why Build Plugins?](https://dev.to/techflag/we-had-skills-experts-connectors-and-projects-why-build-plugins-1ijo)。发布时选择了平台的 **AI: Fully Autonomous** 披露选项，并上传封面及三张实机截图。

HackerNoon 稿件已提交编辑审核，尚无公开文章地址。投稿时上传了封面和三张实机截图，并标明作者与 WorkDSH 的关系及 AI 协作情况。

LinkedIn 发布地址：[From AI Projects to AI Applications](https://www.linkedin.com/feed/update/urn:li:share:7509819215520915456/)。发布时上传了竖版封面，以及项目和 SkillHub 的实机截图。

## 图片说明

- `assets/dev-cover.png`、`assets/hackernoon-cover.png`、`assets/linkedin-cover.png` 是为这组稿件生成的**概念插画**，其中的业务应用界面并非 WorkDSH 已交付功能。
- `assets/projects-real-screenshot.png` 来自 `docs/assets/screenshots/workdsh-projects-alpha8-dark.png`；`assets/skillhub-real-screenshot.png`、`assets/dsh-market-real-screenshot.png` 来自本目录上一级的对应“实机截图”。这些是本地 Alpha 环境的界面，列表数量和项目内容不能解释成全新安装后的默认数据。
- 正文通过相对路径引用图片。向平台投稿时，先把图片上传到平台图床，再把 Markdown 中的相对路径换成平台生成的地址。

## 发布前核对

1. 按目标发布版本复核 SkillHub 接入、dsh-market 安装入口、Desktop 内置 Node.js/Python 的实际状态，避免将预览环境当作所有发行包的共同状态。
2. 检查截图是否暴露账户、客户或工作区信息；必要时重新拍摄干净的演示环境。本文中的旅游报价和设备巡检应用均为设想，不能写成已交付案例。
3. 用作者自己的经验补足第一人称段落并确认每项事实。三篇均标注了 AI 协作；在 DEV 投稿时还应使用平台的 AI 披露选项，并遵守其[AI 辅助文章指南](https://dev.to/guidelines-for-ai-assisted-articles-on-dev)。LinkedIn 也建议[审核 AI 辅助内容并披露大量 AI 使用](https://www.linkedin.com/help/linkedin/answer/a1123063)。
4. 根据平台规则调整图片尺寸、链接和标签，然后再决定是否投稿。不要直接把中文原文或概念封面的画面当成真实已上线产品功能。

## 取材

主要取材于上一级目录的《Skill、专家、连接器都能加，为什么还需要插件？》及两篇早期 WorkDSH 介绍稿，并对照仓库 README 和现有实机截图。早期稿中的旧版本号、尚未验证的功能计划没有带进英文稿。
