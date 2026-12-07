# From AI Projects to AI Applications

![Conceptual illustration of AI capabilities becoming a reusable application](./assets/linkedin-cover.png)

*Cover illustration; the application shown is conceptual.*

One detail of WorkDSH changed how I think about AI products: **the Projects page is itself a plugin**.

A user creates a project to keep a task, its materials, and its history together. The Projects plugin gives the software the ability to create and manage those projects. The first organizes one piece of work. The second adds a function that everyone can reuse.

![The actual WorkDSH Projects page in an early Alpha workspace](./assets/projects-real-screenshot.png)

*Actual WorkDSH screen; its projects are local data, not preinstalled content.*

Skills, expert configurations, and connectors can make a project much more useful. A skill supplies a method, an expert adds specialist guidance, and a connector reaches an existing system. Many tasks need nothing more.

But imagine a team that sends formal quotes. Every price must be confirmed, low margins need approval, and the exact version sent to a customer must remain available after later edits. The team can describe those rules to an AI assistant. It still needs software that stores the quote's state and checks the rules when someone sends it.

If an existing business system already does that, connect it. If the operation needs to live in WorkDSH and be used across many projects, it is a reason to build a plugin. **The quote application is an example, not a feature WorkDSH currently ships.**

That is the difference I care about: a project preserves the context of one task; a plugin can add reusable records, screens, and rules to the product. A plugin can also bring skills, experts, connectors, and a library into the same operation.

Our latest Alpha work makes the ecosystem easier to explore. The Skills view connects to [SkillHub](https://github.com/Tencent/skillhub). The independently maintained [dsh-market](https://dshmarket.com/zh/) can be installed as a DSH plugin to browse community extensions inside WorkDSH. Catalog entries are not all preinstalled or reviewed by WorkDSH.

![The actual SkillHub catalog inside WorkDSH](./assets/skillhub-real-screenshot.png)

*Actual local Alpha view; the installed count is specific to this profile.*

Desktop previews also bundle the Node.js and Python runtimes needed to start WorkDSH. We are still in Alpha; the [repository](https://github.com/techflag/workdsh) has the current release details.

WorkBuddy has its own Buddy Apps approach to industry scenarios. WorkDSH is exploring an open-source route through DeepSeek Harness plugins. Which repeated operation would you make part of the software, rather than leave as a rule people must remember?

*WorkDSH is independent of WorkBuddy, SkillHub, and dsh-market. Drafted with AI assistance from WorkDSH source materials.*
