# Article Reading

一个仅供个人使用的 Android 中英文文章阅读与高亮整理 App；桌面 Web 保留为开发和测试入口。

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
- Android App 封装、本地 IndexedDB、剪贴板历史导入兜底、纯黑底白色 AR 图标和 1.2 Debug APK 构建已完成；等待真机覆盖安装验收，不使用在线网页托管、账号、后端或跨设备同步。
- AI 翻译密钥由用户在 App“设置”页面填写，Android Keystore 加密保存；APK 和 JSON 备份不包含预置密钥。
- 单篇文章可预览并打印或保存为 PDF 阅读副本；文件直接从标题和正文开始，保留高亮编号，并在正文后紧凑、完整地保留批注和已追加的 AI 翻译。
- 最准确的实施进度和接续步骤见[项目状态](docs/02-execution/project-status.md)。

## 已确认的 MVP

- Android App 使用适合手机的单列布局和底部导航；可生成 APK 安装。
- 界面使用简体中文。
- 通过粘贴导入中文或英文文章，保留受支持的基础排版。
- 可保存多篇文章，按最近更新排序，并按标题搜索。
- 正文保存后只读；标题、来源 URL 和语言可以修改。
- 可高亮单词、句子或其他单段文本，系统自动分类，用户可以纠正。
- 当前文章侧栏和全局页面自动整理高亮。
- 点击整理结果可以回到原文位置。
- 文章、高亮、批注和设置保存在 App 本地 IndexedDB。
- 支持带格式版本的 JSON 完整导出和整体恢复。
- 支持把单篇文章、分类高亮和完整批注导出为 PDF 阅读副本。

## MVP 不包含

- URL 自动抓取、爬虫、浏览器插件或批量导入。
- 图片、PDF/EPUB/Word 导入和 OCR；当前只支持把单篇文章导出为 PDF。
- AI 总结/问答、词典、标签、全文搜索或自定义颜色；上下文翻译和高亮批注已经实现。
- 账号、后端、云同步或多人协作。
- iOS App、应用商店上架、账号或跨设备自动同步。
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

文章、高亮、批注和设置保存在 App 私有的 IndexedDB。关闭或重启 App 后仍可读取；使用相同应用 ID 覆盖安装新版 APK 时继续保留。卸载 App、清除应用数据或更换手机前，请先在“数据备份”页面导出 JSON。

## Android 构建

需要 Android Studio、Android SDK 和 API 24 及以上的模拟器或实机：

```bash
pnpm android:sync
pnpm android:open
pnpm android:apk
```

Debug APK 生成在 `android/app/build/outputs/apk/debug/app-debug.apk`，审核副本位于 `output/apk/article-reading-1.2-debug.apk`。如需保留旧版数据，请直接覆盖安装，不要先卸载。正式对外发布仍需单独配置发布签名。App 关闭和重启不会清除数据；卸载 App 或清除应用数据前，请先导出 JSON 备份。

阅读页的“导出 PDF”会先打开阅读副本预览。打印文件直接从标题和正文开始，不显示应用标识、文章元数据、来源 URL、批注栏目标题或文档落款；正文保留三类高亮和编号，随后紧凑列出完整批注。点击“打印或保存 PDF”后，在 Android 系统打印界面选择“保存为 PDF”。JSON 仍然负责数据恢复，PDF 只作为在其他阅读器中查看的阅读副本。

首次使用 AI 翻译前，打开“设置”，粘贴自己的 DeepSeek API 密钥并保存。设置页只显示配置状态，不会回显密钥；卸载 App 或清除应用数据后需要重新填写。点击“AI 翻译”时，划线文字及其前后文会发送给 DeepSeek。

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
| `/articles/:articleId/export` | 预览并打印或保存包含高亮、批注的 PDF 阅读副本 |
| `/highlights` | 全部高亮的分组与分类查看 |
| `/data` | JSON 导出与恢复 |
| `/settings` | DeepSeek API 密钥安全配置 |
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
