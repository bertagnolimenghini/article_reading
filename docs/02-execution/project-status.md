# 项目状态与接续说明

- 状态：M6/M7 持续，Android 剪贴板历史兜底与黑底白色 AR 图标 1.2 APK 已实现
- 当前版本：0.3.0-dev
- 更新时间：2026-08-12（Asia/Shanghai）
- 当前阶段：Android 剪贴板历史输入兜底、本地 IndexedDB、铺满黑底的白色 AR 图标和 1.2 / versionCode 3 Debug APK 已完成代码、自动测试与构建；等待实机覆盖安装验收
- 当前结论：标准粘贴和只触发 `input` 的剪贴板历史都能进入安全导入流程；文章、高亮、批注和设置继续保存在 App 私有 IndexedDB，覆盖升级设计为保留数据，卸载或清除应用数据仍会删除数据

## 1. 当前目标

在已达成的 MVP 闭环基础上，完成 M6 里程碑的体验升级：

1. **高亮批注**：为高亮添加自定义 `note` 字段，实现侧栏与总览页的批注编辑。
2. **存储平滑升级**：将 Dexie 与备份 JSON 格式升级为 v2，处理旧数据迁移。
3. **AI 上下文翻译**：接入 DeepSeek API，一键将划线及上下文发送大模型翻译，并追加至批注。
4. **UI 质感升级**：调整 CSS 变量，减弱“AI/SaaS 模版感”，打造沉浸式阅读器体验。

当前目标是：修改数据模型 ➡️ 更新组件与接入大模型接口 ➡️ 完善备份兼容 ➡️ 视觉打磨。

同时执行项目所有者于 2026-08-07 最新确认的 M7：

1. **Android App**：使用 Capacitor 封装现有 React 应用并生成 Android 工程与 APK。
2. **设备本地存储**：文章、高亮、批注和设置写入 App WebView IndexedDB，关闭和重启后仍可读取。
3. **备份可恢复**：继续支持完整 JSON 导出和整体恢复，明确本地数据边界。
4. **移动验收**：移动 Chromium 自动化继续作为界面基线；最终增加 Android 模拟器或实机检查。

执行项目所有者于 2026-08-12 确认的 M8：

1. **单篇 PDF**：从阅读页进入独立预览并打印或保存为 PDF。
2. **高亮编号**：正文保留三类高亮底色，有效高亮按出现顺序编号。
3. **完整批注**：文末保留每条高亮的完整 `note`，包括已经追加的 AI 翻译。
4. **失效保护**：失效高亮不附着到猜测位置，但选中文字、原因和批注仍进入 PDF。
5. **职责分离**：PDF 供其他应用阅读，JSON 仍是唯一完整恢复格式。
6. **正文优先版式**：删除应用标识、文章元数据、来源、批注栏目标题、说明和产品落款，并阻止浏览器自动附加日期、页面标题和本地 URL。

## 2. 已确认且不得重新猜测的决定

### 产品

- 用户：项目所有者本人。
- 主要设备：电脑和手机。
- 运行形式：Android App；桌面 Web 作为开发和测试入口。
- 目标环境：Android 7（API 24）及以上；自动化覆盖移动 Chromium 视口。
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
- 图片、PDF/EPUB/Word 导入和 OCR；单篇文章 PDF 导出已经纳入 M8。
- AI 总结/问答、词典和标签；上下文翻译与高亮批注已经纳入 M6。
- 全文搜索和自定义颜色。
- 账号、云同步、多人协作。
- iOS App、应用商店上架、账号、云同步和跨设备自动同步。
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
- PDF 阅读副本：`src/modules/exports/`、`reading-copy-page.tsx`、打印专用 Tiptap 装饰与 `reading-copy.module.css`。
- Android PDF 桥接：`DocumentPrintPlugin.java`，调用当前 WebView 的系统打印适配器。
- 示例 PDF：`output/pdf/reading-copy-with-notes-sample.pdf`，为正文优先的 A4 两页审核样例，包含正文三类高亮和五条完整批注。
- Android 图标资产：`assets/android/`，保存项目所有者提供的风格参考、432×432 黑底审核稿、透明自适应前景和圆形审核稿；各密度资源位于 `android/app/src/main/res/mipmap-*`。
- 当前 APK：`output/apk/article-reading-1.2-debug.apk`，包名 `com.tiko.articlereading`，versionCode 3 / versionName 1.2。

当前规划内需要完成的 M6 任务：

- 数据库升级脚本（v1 -> v2）与 `Highlight` 类型增加 `note` 字段。
- AI 翻译服务：封装 `fetch` 调用 DeepSeek API，处理超时与异常。
- UI 组件：增加批注编辑交互及 `translate` 按钮，处理翻译追加逻辑。
- 数据备份：`/data` 页面兼容 v2 格式的导出与导入校验。
- 样式表：调整全局 CSS 变量优化视觉质感。

当前正在执行的 M7 任务：

- [x] 移除桌面最小宽度限制，补齐应用壳、文章库、导入、阅读、高亮总览和备份页面的手机断点。
- [x] 增加手机底部导航、触控目标和安全区域间距。
- [x] 增加手机视口下 IndexedDB 刷新恢复与无横向滚动的自动化验收。
- [x] 接入 Capacitor Android 容器并生成 Android 工程。
- [x] 适配 Android JSON 备份导出与系统分享。
- [x] 使用 Android Studio、Java 21 与 Android SDK 36 生成 Debug APK。
- [x] 移除构建时 AI 密钥注入，增加设置页面和 Android Keystore 原生安全存储。
- [x] 重新生成 APK并扫描确认不包含电脑中的旧 DeepSeek 密钥。
- [x] 增加 Android 剪贴板历史只触发 `input` 时的导入兜底，HTML 可用时保留允许格式，纯文本时保留换行和段落。
- [x] 移除可编辑区内部提示 DOM，并修复输入 DOM 切换预览时的 React 复用重复内容问题。
- [x] 保持 App ID 和 IndexedDB 数据模型不变，Android 版本提升到 1.2 / versionCode 3，用于覆盖安装保留本地数据。
- [x] 把项目所有者提供的小图仅作为风格参考，生成铺满 `#111111` 黑底、白色 `AR` 居中的 mdpi–xxxhdpi 普通、圆形和自适应启动图标。
- [x] 生成、对齐、签名校验、图标哈希核对并扫描 `output/apk/article-reading-1.2-debug.apk`；错误图标的 1.1 审核副本已移除。
- 在 Android 实机或模拟器覆盖安装 APK，检查剪贴板历史、进程重启恢复、高亮、备份分享和图标显示。
- 在 DeepSeek 控制台作废旧 APK 曾包含的密钥，生成新密钥后只通过 App 设置页填写。

当前 M8 任务：

- [x] 增加单篇文章 PDF 阅读副本预览路由和阅读页入口。
- [x] 有效高亮在正文显示分类底色与连续编号，文末完整输出批注和 AI 翻译内容。
- [x] 失效高亮进入独立区域，不定位到猜测位置且不丢失批注。
- [x] 网页打印、Android 原生系统打印桥接、单元测试和 Chrome 端到端场景通过。
- [x] 生成两页示例 PDF 并逐页检查，无截断、重叠或乱码。
- [x] 桌面 PDF 删除应用标识、文章元数据、来源、批注栏目标题、说明和产品落款，批注改为紧凑连续排版。
- [x] 以浏览器页眉页脚开启/关闭两种配置生成并渲染两页 PDF；逐页像素哈希一致，未出现日期、页面标题或本地 URL。
- 在 Android 实机或模拟器打开系统打印界面，实际保存 PDF 并用外部阅读器打开。

已完成代码修复、等待实机关闭的 Android 导入问题：

- `P-006`：输入事件兜底、页面测试和移动 Chrome 保存/刷新恢复已通过；仍需在真实 Android 键盘或系统剪贴板历史中确认 MIME 与格式边界。

以下内容仍属于已确认边界之外，暂不实施：

- 引入 Node.js/SQLite 等后端服务（继续保持纯前端 IndexedDB 存储）。
- Git 初始化、Issue、账号后端、云端文章存储和跨设备同步。
- URL 抓取、AI 等功能。

## 5. 最终验证结果

2026-08-12 的 Android 图标修正验证：432×432 审核稿为铺满 `#111111` 的黑底和居中白色 `AR`；前景像素左右边距均为 104 px，上下为 164/165 px。15 张 launcher PNG 的尺寸和角像素检查通过，APK 内对应资源与工程文件 SHA-256 逐项一致。`pnpm test` 为 14 个文件、74/74 项通过；`pnpm android:sync` 完成 TypeScript/Vite 构建并处理 128 个模块；Gradle `assembleDebug` 通过。交付 APK 为 4,804,132 字节，SHA-256 `F063AACB66274C233E629A54B113E8D37406399AB6E196B869283B9297D3FDFC`；AAPT 确认包名、versionCode 3 / versionName 1.2、自适应图标背景 `#111111`，zipalign、APK Signature Scheme v2 与旧密钥扫描均通过。当前仍无 ADB 设备和 AVD，因此不把启动器实际遮罩、真实剪贴板、进程重启或覆盖安装写作已通过。

同日此前的 Android 剪贴板增量验证：`pnpm typecheck` 通过；`pnpm test` 为 14 个文件、74/74 项通过；`pnpm build` 处理 128 个模块；Playwright 为 13 项通过、2 项按环境跳过，移动 Chrome 使用 `insertFromPaste` 输入路径完成预览、保存、刷新恢复和导航。该轮 1.1 APK 的剪贴板和本地存储代码证据继续有效，但其图标和审核 APK 已由 1.2 替代。

2026-08-12 的桌面 PDF 版式修订验证：`pnpm typecheck` 通过；`pnpm test` 为 13 个文件、72/72 项通过；`pnpm build` 处理 128 个模块并保留已接受的包体积提示；Playwright 全项目为 13 项通过、2 项按环境跳过，PDF 场景在 Chrome、Edge 和移动 Chrome 均通过。审核样例为 A4 两页、142,194 字节，已用 Poppler 逐页渲染检查；浏览器自动页眉页脚分别开启和关闭时，两页渲染 PNG 的逐页 SHA-256 完全一致。未发现应用标识、文章元数据、来源、批注栏目标题、日期、页面标题、本地 URL、产品落款、截断、重叠或乱码。Android 粘贴和系统打印本轮未修改，设备验收仍待执行。

2026-07-30 17:45（Asia/Shanghai）的最终回归结果：

- `pnpm typecheck`：通过。
- `pnpm test`：8 个测试文件、58/58 项通过。
- `pnpm build`：通过，处理 108 个模块；`supported-app` 为 605.87 kB，gzip 后 194.17 kB，仅有非阻塞的 `>500 kB` 提示。
- `pnpm test:e2e`：本机实际 Chrome 与 Edge browser channel 共 6/6 场景通过，耗时 11.0 秒。
- 端到端场景包括完整中英文闭环、失效高亮保护以及 20,000 字符/100 条高亮性能基线。
- 完整闭环监听并断言没有访问应用本机来源以外的 HTTP(S) 地址。
- Chrome、Edge 自动演示生成的最终截图已人工逐图对照，结果一致；这项证据不表述为真人在两个可见 GUI 浏览器中逐步操作。
- in-app Chromium 补充人工检查了危险 HTML 清洗、正文 `contenteditable="false"`、弹窗 Escape 与焦点返回、布局和控制台；未发现应用错误。

代码与构建没有未关闭的阻塞。`P-005` 的旧 DeepSeek 密钥作废需要项目所有者在厂商控制台完成；在确认作废前，安全验收保持待处理。构建包体积提示已按 `ADR-010` 接受为非阻塞风险。

## 6. 下一步边界

当前正在执行 M6 里程碑，开发者需严格按照以下顺序进行编码：

1. 修改 `types` 和 `dexie` 配置文件，实现数据库 schema v2 升级。
2. 配置环境变量，封装 `translationService.ts` 处理大模型通信。
3. 在组件层实现批注的展示、输入框及 `translate` 翻译按钮交互。
4. 调整全局 CSS 变量打磨视觉。

下一条可执行操作：项目所有者在手机上直接覆盖安装 `output/apk/article-reading-1.2-debug.apk`，不要先卸载；先确认旧文章仍存在，再检查启动器中是否为黑色铺满、白色 `AR` 居中，并分别验证长按“粘贴”和剪贴板历史、关闭重开、系统“保存为 PDF”、Keystore 读取、AI 翻译和 JSON 备份分享。在收到新决定前，不初始化 Git，不引入账号后端或云同步。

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
| M6/M7 单元与集成回归 | 通过 | `pnpm test`，11 个文件、69/69 项；含运行时密钥存储、设置页和 Android 原生备份分享 |
| M7 Web 构建 | 通过 | `pnpm build`，122 modules；旧密钥扫描结果为未发现 |
| M7/M8 浏览器回归 | 通过 | 桌面 Chrome、Edge 与 360px 移动 Chrome 共 13 项通过、2 项按环境跳过；移动场景使用剪贴板历史输入兜底并刷新恢复 |
| M7 Android 工程 | 通过 | Capacitor 8.5.0 工程已生成；Filesystem、Share 插件与 Web 资源同步成功 |
| M7/M8 APK 构建 | 通过 | 1.2 / versionCode 3 APK 4,804,132 字节，SHA-256 `F063AACB66274C233E629A54B113E8D37406399AB6E196B869283B9297D3FDFC`；对齐、v2 签名和旧密钥扫描通过 |
| APK 旧密钥扫描 | 通过 | 直接扫描 APK 内 8 个 JavaScript 资源，未发现电脑中的旧 DeepSeek 密钥；Keystore 插件类存在于 DEX |
| M7 剪贴板历史与本地存储 | 代码通过 | 14 个测试文件、74/74 项；移动 Chrome 的 `insertFromPaste` 保存和刷新恢复通过，真实 Android 待确认 |
| M7 Android 图标 | 构建通过 | 风格参考未直接缩放；铺满黑底、居中白色 `AR` 的 15 张 mdpi–xxxhdpi 资源已进入 APK，像素/尺寸/哈希与 432×432 人工预览通过，设备启动器显示待确认 |
| M7 Android 设备验收 | 待执行 | 当前无 ADB 设备且未创建模拟器；尚未验证真机剪贴板历史、覆盖安装、进程重启、Keystore 和实际翻译 |
| M8 单元与页面测试 | 通过 | 当前全量为 14 个测试文件、74/74 项；含阅读副本模型、标题去重、排除元数据和完整批注断言 |
| M8 浏览器端到端 | 通过 | 全项目 13 项通过、2 项按环境跳过；PDF 场景在 Chrome、Edge、移动 Chrome 均通过 |
| M8 示例 PDF | 通过 | A4 两页、142,194 字节；Poppler 逐页检查通过，且浏览器页眉页脚开启/关闭的渲染像素逐页一致 |
| M8 Android 构建 | 通过 | `pnpm android:sync` 与 Gradle `assembleDebug` 成功；`DocumentPrintPlugin` 已编译进入当前 Debug APK |
| M8 Android 系统打印 | 待执行 | 尚未在实机或模拟器选择“保存为 PDF”并用外部阅读器打开 |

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

## 9. 开发对接说明 (To 研发部门)

项目目前已进入 **M6 阶段 (批注、翻译与 UI 打磨)**。
新接手的开发者请按照 `AGENTS.md` 要求，阅读各项规划文档，并直接开始执行以下开发任务：

1. **AI 翻译的接口封装与展示逻辑**: M6-T03，已完成。封装了 DeepSeek 翻译接口并在高亮侧栏及总览页面增加了 `AI 翻译` 按钮和相关集成逻辑。
2. **测试与环境准备**: 不再使用 `.env.local` 或 `VITE_DEEPSEEK_API_KEY`；用户只在 App“设置”页填写自己的密钥。
3. **完成 M6 演示验收**: 并输出相关截图 / 过程产物。
4. **CSS 打磨**：调整全局 CSS 变量，呈现更沉静的阅读质感。

请确保原有测试通过并为新逻辑补充测试，绝对不要引入后端服务。
