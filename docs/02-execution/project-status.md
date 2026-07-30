# 项目状态与接续说明

- 状态：MVP 已验收
- 当前版本：0.1.0
- 更新时间：2026-07-30 20:19（Asia/Shanghai）
- 当前阶段：M0–M5 已完成，新增文章页面预览 Header 遮挡优化已完成
- 当前结论：MVP 通过；类型、58 项 Vitest 测试、生产构建以及本机 Chrome/Edge browser channel 的 6 项端到端场景全部通过

## 1. 当前目标

交付一个仅供个人使用的本机 Web MVP：

```text
粘贴中英文文章
→ 保存到本地文章库
→ 阅读并高亮单词、句子或其他片段
→ 自动分类与归集
→ 从高亮返回原文
→ JSON 导出和恢复
```

MVP 以一次完整功能演示通过为完成标准；该标准已在中文和英文样例上达成。

## 2. 已确认且不得重新猜测的决定

### 产品

- 用户：项目所有者本人。
- 主要设备：电脑。
- 运行形式：本机启动的 Web 应用。
- 目标浏览器：当前版本 Chrome 和 Edge。
- 界面语言：简体中文。
- 视觉目标：简洁、舒适、可用，不做品牌化和复杂动效。

### 文章

- 可以保存和管理多篇文章。
- 通过复制、粘贴导入，不抓取 URL。
- 保留标题层级、段落、换行、粗体、斜体、列表、引用和安全链接。
- 移除图片、脚本、网页样式、事件属性和复杂布局。
- 保存标题、正文、可选来源 URL 和语言。
- 系统判断中文、英文、混合或未知，用户可以修改。
- 文章库按最近更新排序，只支持标题搜索。
- 正文保存后锁定，只允许修改标题、来源和语言。

### 高亮

- 选择文字后使用浮动菜单确认。
- 自动保守判断为 `word`、`sentence` 或 `other`，用户可以纠正。
- 三种类型使用不同固定颜色，后续再增加颜色需求。
- 禁止重复和重叠高亮，允许相邻高亮。
- MVP 允许跨行内格式节点，不支持跨段高亮。
- 阅读页显示当前文章高亮侧栏。
- 全局页面按文章归集，可按类型切换。
- 点击高亮打开所属文章并定位原文。
- 高亮只保存原文、上下文、类型和来源，不包含备注、翻译或词典。

### 数据与备份

- 文章、高亮和设置保存在浏览器 IndexedDB。
- 不使用账号、后端或云同步。
- 支持完整 JSON 导出和导入。
- 导入方式为校验并确认后整体替换，不做合并。
- 导入事务失败时必须保留原数据。

### 技术

- Node.js 24、pnpm 11。
- React、TypeScript、Vite、React Router。
- Tiptap/ProseMirror 作为文章和高亮位置主线。
- Dexie 作为 IndexedDB 适配器。
- DOMPurify 清洗粘贴 HTML。
- CSS Modules 和全局设计变量，不引入大型 UI 组件库。
- Vitest、Testing Library、Playwright。
- 不使用 Docker、本地数据库服务、本地模型或其他独立运行服务。

### 外部能力优先级

MVP 不调用外部 API。未来增加 AI、翻译、词典、抓取等能力时：

```text
已接入的同一家中国厂商 API
> 其他中国厂商 API
> 其他 API
> 需要额外部署维护的本地服务或模型
```

这条规则只适用于未来外部能力，不改变 MVP 的浏览器本地存储方案。

### 当前明确排除

- 爬虫和自动 URL 导入。
- 图片、PDF、EPUB、OCR。
- AI、翻译、词典、备注和标签。
- 全文搜索和自定义颜色。
- 账号、云同步、多人协作。
- 移动端、PWA、安装包和在线部署。
- Git 初始化、Issue、PR 和 CI；这些在 MVP 通过后再规划。

## 3. 已完成

- [x] 对齐项目目标、用户、运行形式和 MVP 范围。
- [x] 确认“规划 → 执行 → 控制”的完整项目框架。
- [x] 确认平台中立的源代码目录。
- [x] 完成开源方案调研；不 fork 完整阅读系统。
- [x] 确认 Tiptap、Dexie、DOMPurify 技术主线。
- [x] 建立第一版规划文档草案。
- [x] 创建 `package.json`、TypeScript、Vite、Vitest 和 Playwright 基础配置。
- [x] 安装 React、Tiptap、Dexie、DOMPurify、Vitest 和 Playwright 等依赖并生成锁文件。
- [x] 确认当前没有 Git 仓库，也没有部署配置。
- [x] 定稿 9 份规划文档并创建完整执行、控制记录。
- [x] 检查全部 Markdown 相对链接和陈旧决策表述。
- [x] 验证并移除空的 `.github/` 和 `config/` 目录。
- [x] 建立应用外壳、固定路由以及文章库、导入、阅读、高亮总览和数据备份页面。
- [x] 完成文章 HTML 清洗、结构化转换、语言判断和标题/来源规范化。
- [x] 完成高亮分类、同段限制、重叠判断、上下文保存、分类纠正与定位装饰。
- [x] 完成文章搜索排序、按文章归集和全局分类筛选。
- [x] 完成 Dexie/IndexedDB 存储适配器、文章删除级联事务和高亮一致性事务。
- [x] 完成 JSON 严格校验、完整导出和确认后事务性整体替换导入。
- [x] 完成领域、组件及存储单元/集成测试；8 个测试文件、58 项全部通过。
- [x] 完成严格 TypeScript 全量检查。
- [x] 完成 Vite 生产构建。
- [x] 完成 Chrome 与 Edge 实际 browser channel 的 Playwright 自动演示；6/6 场景通过。
- [x] 完成中文、英文文章的导入、搜索、三类高亮、分类纠正、刷新恢复、全局归集、原文定位和 JSON 整体恢复闭环。
- [x] 完成失效高亮保护及 20,000 字符、100 条高亮性能场景。
- [x] 对 Chrome、Edge 最终截图进行人工逐图对照，显示结果一致。
- [x] 在 in-app Chromium 补充检查安全清洗、正文只读、弹窗 Escape 与焦点返回、页面布局及控制台状态。
- [x] 完成 M0–M5 和 MVP 控制记录，结论为通过。

## 4. 当前实际文件状态

已经存在：

- 根目录：`README.md`、`AGENTS.md`、`.gitignore`、`.env.example`。
- 规划文档：`docs/01-planning/` 下九份已确认文档。
- 本状态文件：`docs/02-execution/project-status.md`。
- 前端基础配置：`package.json`、`index.html`、`tsconfig*.json`、`vite.config.ts`。
- 测试基础配置：`playwright.config.ts`、`tests/setup.ts`。
- 依赖状态：`pnpm-lock.yaml` 和 `node_modules/` 已生成。
- 共享接口：文章、高亮、备份类型以及 `ReadingStore` 存储端口。
- 页面实现：`src/entrypoints/web/` 下的应用外壳、页面、阅读器和样式。
- 领域实现：`src/modules/` 下的文章、高亮和归集逻辑。
- 存储实现：`src/integrations/storage/` 下的 Dexie 适配器和备份校验。
- 自动测试：`tests/unit/` 与 `tests/integration/` 共 8 个文件、58 项。
- 端到端测试：`tests/end-to-end/mvp-flow.spec.ts`，三个场景分别在 Chrome、Edge 实际 browser channel 运行。
- 浏览器截图：`test-results/mvp-flow-完成中英文文章、高亮归集、定位以及-JSON-整体恢复闭环-chrome/mvp-reader.png` 与对应 Edge 目录中的 `mvp-reader.png`。
- M0 文档：规划、执行和控制文件均已存在并通过链接检查。

当前规划内没有尚未完成的实现或验收任务。

以下内容仍属于已确认边界之外，不能因 MVP 通过而自动开始：

- Git 初始化、Issue、PR、CI 和部署。
- 长期真实试用。
- URL 抓取、AI、翻译、词典、同步等后续功能。

## 5. 最终验证结果

2026-07-30 17:45（Asia/Shanghai）的最终回归结果：

- `pnpm typecheck`：通过。
- `pnpm test`：8 个测试文件、58/58 项通过。
- `pnpm build`：通过，处理 108 个模块；`supported-app` 为 605.87 kB，gzip 后 194.17 kB，仅有非阻塞的 `>500 kB` 提示。
- `pnpm test:e2e`：本机实际 Chrome 与 Edge browser channel 共 6/6 场景通过，耗时 11.0 秒。
- 端到端场景包括完整中英文闭环、失效高亮保护以及 20,000 字符/100 条高亮性能基线。
- 完整闭环监听并断言没有访问应用本机来源以外的 HTTP(S) 地址。
- Chrome、Edge 自动演示生成的最终截图已人工逐图对照，结果一致；这项证据不表述为真人在两个可见 GUI 浏览器中逐步操作。
- in-app Chromium 补充人工检查了危险 HTML 清洗、正文 `contenteditable="false"`、弹窗 Escape 与焦点返回、布局和控制台；未发现应用错误。

没有未关闭的阻塞。构建包体积提示已按 `ADR-010` 接受为非阻塞风险。

## 6. 下一步边界

当前 MVP 规划已经完成，不存在需要自动继续的实施步骤。下一步必须由项目所有者另行决定并建立新计划，候选方向包括：

1. 是否初始化 Git 并规划 Issue、PR、CI。
2. 是否安排真实长期试用。
3. 是否选择某项后续功能进入下一轮“规划 → 执行 → 控制”。

在收到新决定前，不初始化 Git，不部署，也不把后续功能并入已经通过的 MVP。

## 7. 当前验证状态

| 检查 | 状态 | 说明 |
| --- | --- | --- |
| 依赖安装 | 通过 | 已生成 `pnpm-lock.yaml` 和 `node_modules/` |
| 类型检查 | 通过 | `pnpm typecheck`，2026-07-30 |
| 单元测试 | 通过 | 文章、语言、高亮、归集和备份校验 |
| 集成测试 | 通过 | Dexie 持久化、事务、级联删除、导出与替换导入 |
| 自动测试汇总 | 通过 | `pnpm test`，8 个文件、58/58 项 |
| 端到端测试 | 通过 | `pnpm test:e2e`，Chrome/Edge browser channel 共 6/6，11.0 秒 |
| 构建 | 通过 | 108 modules；605.87 kB / 194.17 kB gzip，体积提示已接受 |
| Chrome 浏览器证据 | 通过 | 实际 Chrome channel 自动演示；最终截图已人工对照 |
| Edge 浏览器证据 | 通过 | 实际 Edge channel 自动演示；最终截图已人工对照 |
| in-app Chromium 补充检查 | 通过 | 清洗、只读、Escape/焦点、布局和控制台无应用错误 |
| 外部网络依赖检查 | 通过 | E2E 断言没有本机来源以外的 HTTP(S) 请求 |
| MVP 演示 | 通过 | 中文、英文样例完成全部核心闭环 |

## 8. 状态文件维护规则

以下时点必须先更新本文件，再继续工作：

- 一个里程碑完成时。
- 技术路线或范围发生变化时。
- 出现可能影响接续的重要失败时。
- 准备切换对话或上下文即将不足时。
- 完成测试、构建或 MVP 验收时。

更新时必须记录：

- 最新完成项。
- 当前中断点。
- 下一条可执行操作。
- 已运行命令及结果。
- 未解决问题和风险。

## 9. 新对话接续说明

如果需要打开新对话，请让新的执行者先读取：

1. `docs/02-execution/project-status.md`
2. `README.md`
3. `AGENTS.md`
4. `docs/01-planning/requirements.md`
5. `docs/01-planning/technical-plan.md`
6. `docs/01-planning/milestones.md`

如需在新对话规划下一阶段，可以直接使用下面的指令：

```text
Article Reading MVP 已经通过验收。先完整读取
docs/02-execution/project-status.md 和 AGENTS.md，
核对实际文件状态与状态文档是否一致，再与项目所有者确认下一阶段范围并建立新计划。
不要把 MVP 已排除的功能自动并入，也不要在未确认前初始化 Git 或部署。
```

新的执行者必须先用只读检查验证状态，不得删除现有工作或从头重建项目。
