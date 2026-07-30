# Article Reading

一个仅供个人使用的本机中英文文章阅读与高亮整理 Web 应用。

MVP 的核心闭环是：

```text
粘贴文章
→ 保存到本地文章库
→ 阅读并高亮单词、句子或其他片段
→ 自动分类与归集
→ 从高亮返回原文
→ 导出或恢复本地数据
```

## 当前状态

- Article Reading MVP 已完成并通过 M0–M5 验收。
- 单元/集成测试、生产构建，以及本机 Chrome、Edge 完整端到端流程均已通过。
- 当前没有 Git 仓库、在线部署、外部 API、后端或独立运行服务；这些后续事项需要另行规划，不会因 MVP 通过而自动启用。
- 最准确的实施进度和接续步骤见[项目状态](docs/02-execution/project-status.md)。

## 已确认的 MVP

- 以本机启动的 Web 应用运行，支持桌面端 Chrome 和 Edge。
- 界面使用简体中文。
- 通过粘贴导入中文或英文文章，保留受支持的基础排版。
- 可保存多篇文章，按最近更新排序，并按标题搜索。
- 正文保存后只读；标题、来源 URL 和语言可以修改。
- 可高亮单词、句子或其他单段文本，系统自动分类，用户可以纠正。
- 当前文章侧栏和全局页面自动整理高亮。
- 点击整理结果可以回到原文位置。
- 文章、高亮和设置保存在浏览器 IndexedDB。
- 支持带格式版本的 JSON 完整导出和整体恢复。

## MVP 不包含

- URL 自动抓取、爬虫、浏览器插件或批量导入。
- 图片、PDF、EPUB、OCR。
- AI、翻译、词典、备注、标签、全文搜索或自定义颜色。
- 账号、后端、云同步或多人协作。
- 移动端、PWA、安装包或在线部署。
- Git 初始化、Issue、PR 和 CI；这些在 MVP 验收通过后另行规划。

## 技术基线

- Node.js 24、pnpm 11。
- React、TypeScript、Vite、React Router。
- Tiptap/ProseMirror：结构化文章、文本选区和位置。
- Dexie：IndexedDB 适配器。
- DOMPurify：粘贴 HTML 清洗。
- CSS Modules 与全局设计变量。
- Vitest、Testing Library、Playwright。

## 本机运行

前置环境：Node.js 24、pnpm 11，以及当前稳定版 Chrome 或 Edge。

```bash
pnpm install
pnpm dev
```

然后打开 `http://127.0.0.1:4173`。

生产构建和本机预览：

```bash
pnpm build
pnpm start
```

常用检查：

```bash
pnpm typecheck
pnpm test
pnpm test:e2e
```

文章和高亮保存在当前浏览器配置的 IndexedDB。清理站点数据、使用隐私模式或更换浏览器配置前，请先在“数据备份”页面导出 JSON。

MVP 核心流程不调用外部 API。未来增加 AI、翻译、词典或抓取等能力时，选型优先级为：

```text
已接入的同一家中国厂商 API
> 其他中国厂商 API
> 其他 API
> 需要单独部署维护的本地服务或模型
```

## 页面

| 路由 | 用途 |
| --- | --- |
| `/articles` | 文章库与标题搜索 |
| `/articles/new` | 粘贴、预览并保存文章 |
| `/articles/:articleId` | 阅读、高亮与当前文章高亮侧栏 |
| `/highlights` | 全部高亮的分组与分类查看 |
| `/data` | JSON 导出与恢复 |
| `/` | 跳转到文章库 |

## 文档入口

- [项目文档导航](docs/README.md)
- [需求与范围](docs/01-planning/requirements.md)
- [技术规划](docs/01-planning/technical-plan.md)
- [数据模型](docs/01-planning/data-model.md)
- [里程碑与验收](docs/01-planning/milestones.md)
- [项目状态与接续说明](docs/02-execution/project-status.md)
- [验收标准汇总](docs/03-control/acceptance-criteria.md)

## 推进方式

```text
规划 → 执行 → 控制
 ↑             ↓
 └── 调整规划 ─┘
```

每次只实现范围明确、能够验证的任务。任务完成后同步状态和控制记录；不满足验收标准时返工或调整规划。
