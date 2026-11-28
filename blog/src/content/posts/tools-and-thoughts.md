---
title: 我使用的工具和思考
date: 2026-11-29
tags:
  - 随笔
  - 工具
---

我非常喜欢 notion 的 pitch deck 中说过的一个 slogan：We shape our tools, and thereafter our tools shape us.
我是一个很喜欢折腾工具的人，很多时候，我都在怀疑，对于工具的过度折腾，是不是另外一种对于重要事情的拖延。但是在之后的工作中，那些折腾过的细节，反而变成了给我很多手感和快感的地方。而且从另一个角度思考，所谓风格，就是对同一个理念的反复表达，对于工具的选择和配置，实际上也是你个人美学风格的延展。
AI 时代下，各种工具层出不穷，一方面给喜欢工具的人，带来了更多的选择，另一方面，也让人目接不暇，这里我分享一些我自己常用的工具以及对工具的思考。

## Muse
Meta 的 muse，基本上一推出我就在使用了，在之前我是一直在使用 grok bot，我本身是很喜欢 cursor 公司的调性和设计，过程中 muse 和 grok bot，我其实来回切换使用了很久，现在也会偶尔使用 grok bot，但是最终选择使用 muse 作为主力的 personal agent，主要是感觉 Muse 更适合作为日常生活的助理使用，我实在想不太到为什么我需要创建很多个 agent 来使用，很多时候，如果有单独的事情讨论，我往往希望是有一个单独隔离的 session 就好了，更是想不到为什么会有让一个 agent 和另一个 agent 传话的场景，尤其是作为一个生活助理来讲，但是如果把 grok bot 作为专业的工具，我也觉得还够不到，比如我作为一个软件开发工程师，即使现在早已脱离了 IDE，但是往往也会选择使用 orca，t3code 之类的 ADE 来做软件研发的工作。
另外，从定价方面，我有使用过 Muse 的 free tier，也为了使用 Muse wonder 使用过 power 订阅，不管哪个，我基本都没有触发过使用限制，但是 grok bot，我开通了 permium，包括老的 superheavy 订阅，基本上几个 query 就可以有明显的使用量的上涨，一周的额度明显是不够的。
老马在推特上总是说：亏钱的生意是不长久的，所以 grok bot 会有现在的限额，但是不确定 grok bot 的 token 花费都在哪里，30刀用来购买一些其他的 token plan，以及 e2b 沙盒和 exa 搜索服务，应该也远远超过了 grok bot 给的额度，可能老马把 cursor 内每周 3000 个 PR 无限 token 用量的工程师的人力成本，也算在了你的 grok 订阅计划中吧。
![CleanShot 2026-11-28 at 18.40.49@2x](/images/tools-and-thoughts/cleanshot-2026-11-28-at-18-40-49-2x.png)

## Orca
我自己本职是一个软件开发工程师，从事的工作也是在做一些 Agent 相关的开发，不管是从产品调研，还是自己日常使用，基本上 X 上比较火的产品，我都多多少少用过一段时间，比如：raft.build，multica，lody.ai，t3code，orca 等。
但最终我还是选择了使用 orca，是因为经过一段时间对类似产品的使用，我觉得好的 agent 产品应该包含几个特点：
1. **Harness 无关**，不能绑定某一个特定的 Harness。因为 AI 产品日新月异，今天 claude code 牛逼了，明天 Antigravity 有了一整个元素周期表的模型来竞争，如果切换一个 provider，就需要我重新更改自己的使用流程和习惯，这很痛苦。
2. **需要有一个 session 统领其他 session**，这里的想法可能是类似 Claude Code 的 Project，因为你可以并发启动非常多的 Agent 来处理事情，但是你的注意力窗口会变成系统的短板，你会发现你管理不过来几十上百个并行运行的任务，但是如果你只需要和一个 Agent 来沟通，让他来做管理，就简单很多了，毕竟「Agent 之间沟通的带宽远高于人和 Agent 之间沟通的带宽」
3. **需要看到工作明细**，尽管前面有提到，我的注意力不足以我同时关注几十上百个同时运行的 Agent 进度，但是我也并不放心所有工作让 Agent 黑盒的运行，当我希望可以感知具体中间做了什么的时候，我希望有一个友好的方式可以查看。这也是我不太习惯使用 Raft 的一个原因，虽然 AI Maxing 的人会说你不用管 Agent 如何做的，他可以做的比你好，但是现在状况，往往会遇到 Agent 进入死胡同的情况，maybe not today.
4. **支持 Remote Control**，自从使用过 Cursor 和 Claude Code 的 remote control 后，我已经不太能接受，无法从手机上控制我的 Agent 了，即使作为一个需要到公司上班的工程师，大部分时间，我还是在我的 Macbook 上指挥我的 Agent Fleet，但是偶尔需要远程控制处理一些工作的时候，Remote Control 还是很重要的。
5. **好的 UI 品味**，这个其实还比较好解释，我个人其实偏向于喜欢简单的产品设计风格，虽然最近 T3Code 很多争议，但是他的 UI 和 UX 我还是很喜欢的，简单，但是又可以满足所有的功能。虽然 Orca 的 UI 会偏研发，第一映像会让人觉得有些复杂，但是熟悉之后，你会发现，其实不重要的内容，你可以选择不关注，至少给我们留了一些简化的空间。
   ![CleanShot 2026-11-28 at 18.18.49@2x 1](/images/tools-and-thoughts/cleanshot-2026-11-28-at-18-18-49-2x-1.png)

## ego lite
对于浏览器，其实我也尝试了很多，AI 浏览器从 Dia，OpenAI 的 Atlas，Perplexity 的 Comet，到最近很火的 Aside，和 ego lite，非 AI 浏览器从 Brave，Zen，到 Helium。最终长久用下来，最舒服的还是 ego lite。作为一个工程师，往往需要**基于 Chrome 去做一些 web 页面的调试和适配**，以及一些公司内提供的浏览器插件也是基于 Chrome 的，所以这就为我排除了很多非 Chromium 内核的浏览器。再结合当前的 **agent browser use 能力**，可选范围便更少了，而 ego lite 是在不牺牲传统浏览器的功能下，和 Agent 结合的我认为最好的，另外，我也觉得他很漂亮，我总是喜欢关闭 sidebar，欣赏网页在无边框的 ego 上运行的样子。当然，如果不考虑 AI 能力，我真的很喜欢 Helium，简单漂亮。
![CleanShot 2026-11-28 at 18.28.25@2x](/images/tools-and-thoughts/cleanshot-2026-11-28-at-18-28-25-2x.png)

## Paper
我一直以来很喜欢设计漂亮的软件，但是我自己实则是一个一点儿设计不通的工程师。所幸现在有了 Agent，我也可以尝试去做一些 UI 设计的工作，用来打造一些自己喜欢的工作，或者是在一些工作中，做一些设计相关的内容。
Paper 则是我上手给我惊艳最多的一个软件，简单的链接一下你的 Agent，你就可以描述你的想法，让 Agent 进行发挥，画布上你可以做简单的调整，可以评论，让 Agent 做进一步的优化。
最近也增加了 Remote MCP 的支持，你甚至不需要按照这个 App，也可以把 Paper 连接到远端的 Cloud Agent 上工作，非常喜欢。
另外，我也很喜欢他们制作的 Paper Mono 等宽字体。
![CleanShot 2026-11-28 at 18.31.06@2x](/images/tools-and-thoughts/cleanshot-2026-11-28-at-18-31-06-2x.png)

## 自制小工具
最后，现在时代非常美妙的一个事情，就是我们可以根据自己的喜好去定制一些自己的小工具。甚至基于一些现有的开源软件，我们基本 one or two shot，就可以得到一个符合自己喜欢的软件，比如：我基于 https://github.com/alyssaxuu/omni 的代码，定制了一个自己的 quick switch 的 chrome 插件。
![CleanShot 2026-11-28 at 18.43.39@2x](/images/tools-and-thoughts/cleanshot-2026-11-28-at-18-43-39-2x.png)
这样的事情，变得越来越简单，往往你只需要平衡你需要付出的成本（token 和时间），与现有小工具的定价，就好了。
