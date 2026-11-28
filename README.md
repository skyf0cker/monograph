# Monograph

Monograph 是一个极简瑞士画册风格的个人静态博客与 Obsidian 一键发布工具 Monorepo：

- **`blog/`**：基于 **Astro 5 + Tailwind CSS v4 + TypeScript** 构建的纯静态博客，面向 **Cloudflare Pages** 部署，严格还原瑞士画廊纸白（`#F7F7F5`）、石墨炭灰（`#1C1D1F`）与冰川蓝（`#73BBDD`）双主题视觉规范。
- **`obsidian-plugin/`**：**Monograph Publisher** Obsidian 插件（兼容 Desktop & Mobile），通过 GitHub Git Data API 将当前笔记与引用图片以**单次原子 Commit** 发布至博客仓库，仅触发一次 Cloudflare Pages 构建。

---

## 目录结构

```text
monograph/
├── pnpm-workspace.yaml
├── package.json
├── README.md
├── blog/                        # Astro 5 静态博客
│   ├── astro.config.mjs
│   ├── public/
│   │   ├── _headers             # Cloudflare Pages 静态缓存头
│   │   └── images/              # 文章图片资源（按 slug 分目录）
│   └── src/
│       ├── site.config.ts       # 站点标题、社交链接、Giscus 评论集中配置
│       ├── content.config.ts    # Content Collections Zod Schema
│       ├── content/posts/       # Markdown / MDX 文章目录
│       ├── components/          # Header, Footer, Giscus
│       ├── layouts/             # BaseLayout
│       ├── lib/                 # Rehype 插件（代码块标头、图注、Callout）、编目编号与阅读时长
│       ├── pages/               # /, /posts/[slug], /about, /rss.xml, /404
│       └── styles/              # 设计 Token、双主题、排版与 KaTeX 样式
└── obsidian-plugin/             # Obsidian 发布插件 (monograph-publisher)
    ├── manifest.json
    ├── styles.css
    ├── esbuild.config.mjs
    ├── src/                     # 插件主逻辑、Markdown 转换器、GitHub API、设置与弹窗
    └── tests/                   # Vitest 单元测试
```

---

## 本地开发命令

需要 Node.js `>= 20` 与 `pnpm >= 8`。

```bash
# 安装全部 workspace 依赖
pnpm install

# 启动博客本地开发服务器 (http://localhost:4321)
pnpm dev

# 构建博客静态产物 (blog/dist)
pnpm build:blog

# 构建 Obsidian 插件产物 (obsidian-plugin/dist & obsidian-plugin/main.js)
pnpm build:plugin

# 同时构建博客与插件
pnpm build

# 运行全仓库类型检查 (astro check + tsc --noEmit)
pnpm typecheck

# 运行插件单元测试 (vitest)
pnpm test
```

---

## Cloudflare Pages 部署配置

在 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** 中关联本仓库，按如下参数配置：

| 配置项 | 填写值 |
| --- | --- |
| **Production branch** | `main` |
| **Root directory** | `/`（留空 / 仓库根目录） |
| **Build command** | `pnpm --filter blog build` |
| **Build output directory** | `blog/dist` |
| **Environment variable** | `NODE_VERSION = 22`（或 `20`） |

部署前建议修改 [`blog/src/site.config.ts`](blog/src/site.config.ts) 中的 `url`、`author`、社交链接以及可选的 `giscus` 评论配置（`blog/astro.config.mjs` 会自动读取 `siteConfig.url` 用于生成 `rss.xml` 和 `sitemap-index.xml`）。

---

## Obsidian 插件安装与配置

### 1. 构建并安装到 Obsidian Vault

```bash
pnpm build:plugin
```

构建后会在 `obsidian-plugin/dist/` 下生成完整可安装产物：
- `main.js`
- `manifest.json`
- `styles.css`

将 `obsidian-plugin/dist/` 整个目录复制为你的 Vault 下的：

```text
<你的 Vault>/.obsidian/plugins/monograph-publisher/
├── main.js
├── manifest.json
└── styles.css
```

然后在 Obsidian 中打开 **Settings → Community plugins**，刷新已安装插件列表并启用 **Monograph Publisher**。

### 2. 创建 GitHub Token 并完成配置

1. 在 GitHub 生成一个 **Fine-grained Personal Access Token**（推荐），仅授权你的 Monograph 博客仓库，权限选择 **Contents: Read and write**。
2. 在 Obsidian 打开 **Settings → Monograph Publisher**，填写：
   - **GitHub Owner**：仓库所有者（用户名或组织名）
   - **GitHub Repository**：仓库名（如 `monograph`）
   - **Branch**：目标分支（默认 `main`）
   - **GitHub Personal Access Token**：上一步生成的 Token
   - **Posts Directory**：默认 `blog/src/content/posts`
   - **Images Directory**：默认 `blog/public/images`
   - **Site URL**：线上站点地址（如 `https://monograph.pages.dev`，发布成功后用于提示直达链接）
   - **Auto-update Frontmatter**：开启后，发布成功自动回写 `slug`、`published: true`、`publishedAt` 到当前笔记，方便后续幂等更新。
3. 点击 **Test connection** 验证仓库读取与推送权限。

### 3. 日常发布流程

- 点击左侧 Ribbon 纸飞机图标，或在命令面板运行 `Publish current note to Monograph`。
- 若笔记尚未设置 `slug` 且标题包含中文等非 ASCII 字符，插件会弹出确认框让你微调 `slug`、`title`、`description` 和 `tags`。
- 插件会自动转换 Obsidian 图片嵌入（`![[img.png|图注]]`）、WikiLink（`[[其他笔记|别名]]`）、清理 `%% 注释 %%`、保护代码块与公式，并通过 GitHub Git Data API 在 **1 次 Commit** 内原子写入文章与所有引用图片。
- 如需撤回，运行命令 `Unpublish current note from Monograph` 即可单次提交删除远端文章与对应图片目录。

---

## 推荐笔记 Frontmatter 规范

```yaml
---
title: 向北过冬与器物的质感
slug: winter-north
date: 2026-11-28
description: 好的阅读页面像一本瑞士画册：克制的纸白、清晰的标尺，以及不打扰文字呼吸的冰川蓝。
tags:
  - 随笔
  - 设计
draft: false
no: 12
---
```

字段说明：
- `title`（必填，插件发布时缺省取文件名）：文章标题
- `date`（必填，插件发布时缺省取当天 `YYYY-MM-DD`）：发布日期
- `description`（可选）：标题下方的简短导语，同时用作 SEO 与 RSS 摘要
- `tags`（可选）：标签数组，文章页元信息条以 `·` 分隔展示
- `draft`（可选，默认 `false`）：设为 `true` 时不会出现在首页目录、RSS 与文章路由中
- `no`（可选）：自定义编目编号（如 `12` 渲染为 `NO. 012`）；留空时按全站已发布文章时间正序自动编号补零到 3 位
- `slug` / `published` / `publishedAt`（Obsidian 插件使用）：仅保存在本地笔记中用于幂等更新与 WikiLink 互链解析，推送到博客仓库的 Markdown 时会自动剥离。
