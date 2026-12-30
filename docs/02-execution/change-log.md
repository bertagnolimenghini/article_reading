# 变更记录

本文件记录需求、技术和推进计划的重要变化。最新条目在前。

## 2026-12-30：v1.1.0 正文键盘编辑、OpenCode 修复、平板高亮交互修复与 UI 精简

- 状态：全量检查、单元/集成/E2E 测试、APK 编译签名扫描与 Release 交付通过（`check:secrets --include-dist` 0 命中；APK 455 文件 0 密钥；`tsc -b` 0 错误；27 个 Vitest 套件、232/232 项通过；Playwright 22 通过 / 2 跳过；Web 与 Android 构建通过）
- 影响：`src/integrations/security/ai-config-store.ts`、`src/integrations/ai/deepseek-translator.ts`、`vite.config.ts`、`src/shared/domain.ts`、`src/shared/ports/reading-store.ts`、`src/modules/highlights/remap.ts`、`src/integrations/storage/dexie-reading-store.ts`、`src/integrations/native/selection-menu.ts`、`src/entrypoints/web/components/{article-preview,highlighted-article,highlight-note-editor}*`、`src/entrypoints/web/pages/{article-reader,new-article,articles,settings,data,highlights,calendar,review}*`、`android/app/src/main/java/com/tiko/articlereading/{ReaderCapacitorWebView,SelectionMenuPlugin,MainActivity}.java`、`android/app/src/main/res/layout/capacitor_bridge_layout_main.xml`、`android/app/build.gradle`、`package.json`、`README.md`
- 关键改进：
  1. **文章正文键盘编辑与高亮重映射**：导入页支持键盘直接输入与预览区直接编辑；阅读页新增“编辑正文”模式与 `Ctrl/Cmd+S` 保存，通过原子事务更新正文、递增版本号并重映射未改动的高亮位置。
  2. **修复 OpenCode Go/Zen 接口**：更新官方 OpenAI 兼容入口（`/inference/go/openai/v1`、`/inference/openai/v1`）并自动迁移旧地址；自动附带持久化 `x-opencode-session` 请求头与客户端 User-Agent；默认切换至 `glm-5.3-flash`；移除 `testConnection` 的 `max_tokens: 8` 截断并透出 401/403 具体原因。
  3. **平板系统选择菜单遮挡与选区消失不收起修复**：Android 原生 `ReaderCapacitorWebView` 在只读阅读模式下隐藏系统浮动复制/分享菜单且保留选区拖拽手柄；触控模式下高亮工具栏停靠底部居中；选区折叠或点击空白区后立即隐藏高亮选择卡。
  4. **全局 UI 精简与 v1.1.0 APK 发布**：合并设置页为单表单，去除各页面冗杂小字与多层卡片微控件；升级至 `versionCode 5 / versionName 1.1.0` 并发布 APK 至 GitHub Release `v1.1.0`。

## 2026-12-27：v1.0.0 Android APK 编译发布、双端配置指引与主页视觉展示

- 状态：全量检查、单元测试、APK 编译签名扫描与 Release 交付通过（`check:secrets` 0 命中；APK 455 文件 0 密钥；`tsc -b` 0 错误；25 个 Vitest 套件、225/225 项通过；Web 与 Android 构建通过）
- 影响：`android/gradle.properties`、`android/app/build.gradle`、`android/gradlew`、`.gitattributes`、`package.json`、`scripts/build-android-apk.mjs`、`README.md`、`docs/assets/preview-*.png`
- 关键改进：
  1. 修复开源自编译阻塞：移除 `android/gradle.properties` 本地 JDK 硬编码，修正 `android/gradlew` 为 LF 换行与可执行权限，新增跨平台 `scripts/build-android-apk.mjs` 并兼容 `corepack pnpm`。
  2. 升级 Android 版本号至 `versionCode 4 / versionName 1.0.0`（保留 `com.tiko.articlereading` 支持覆盖升级），编译并上传 `article-reading-v1.0.0-android.apk` 与 `SHA256SUMS.txt` 至 GitHub Release `v1.0.0`。
  3. 新增 6 张纯合成示例界面的桌面/移动端预览截图，完善 `README.md` 双端下载/编译/配置指引，并优化 GitHub 仓库简介与 20 个中英文 Topics。

## 2026-12-27：自定义 GitHub 同步仓库地址与清空历史记录 (v0.7.1)

- 状态：全量测试、构建与安全检查通过（`check:secrets` 0 命中；25 个 Vitest 套件、225/225 项通过；Playwright E2E 19 通过 / 2 跳过；Web/Android 双构建与 Capacitor 同步成功）
- 影响：`src/integrations/github/github-sync-service.ts`、`src/entrypoints/web/pages/data-page.tsx`、`src/entrypoints/web/pages/data.module.css`、`.gitignore`、`scripts/check-secrets.mjs`、`data/README.md`、`README.md` 及测试套件
- 关键改进：
  1. 支持直接粘贴个人 GitHub 仓库链接（HTTPS / SSH / `/tree/<branch>` / `owner/repo`）自动填入同步配置，支持一键清除本机同步配置，未配置时默认展开引导。
  2. 移除 `data/article-reading-sync.json` 并纳入 `.gitignore` 与 `check:secrets` 阻断；清空历史 Git 记录，以单一干净开源提交重建并强推 `main`。

## 2026-12-27：开源规范化与多服务商 OpenAI 兼容 AI 配置 (v0.7.0)

- 状态：全量测试、构建与密钥安全检查通过（`check:secrets` 0 命中；25 个 Vitest 套件、215/215 项通过；Playwright E2E 19 项通过 / 2 项按环境跳过；Web/Android 双构建与 Capacitor 同步通过）
- 影响：`src/shared/ports/{ai-config-store,translator}.ts`、`src/integrations/security/ai-config-store.ts`、`src/integrations/ai/deepseek-translator.ts`、`src/integrations/github/github-sync-service.ts`、`src/entrypoints/web/{store-context.tsx,pages/settings-page.tsx,pages/settings.module.css,pages/data-page.tsx}`、`vite.config.ts`、`scripts/check-secrets.mjs`、`LICENSE`、`CONTRIBUTING.md`、`SECURITY.md`、`.github/*`、`README.md`
- 关键改进：
  1. **多服务商 AI 配置**：默认保持 DeepSeek，支持切换 OpenCode Go、OpenCode Zen、SiliconFlow、DashScope、BigModel、Moonshot、OpenRouter、OpenAI 及自定义 OpenAI 兼容网关，支持自定义模型名、自定义请求头与一键测试连接。
  2. **安全防线与去个人默认**：新增 `pnpm check:secrets` 脚本与 GitHub Actions CI，移除作者个人 GitHub 同步默认仓库名，新增私有同步仓库提示。
  3. **开源治理套件**：补充 MIT `LICENSE`、`CONTRIBUTING.md`（Issue-First）、`SECURITY.md`、`CODEOWNERS` 与结构化 Issue / PR 模板。

## 2026-12-27：扩展 YouTube 与 Vimeo 视频文稿抓取及中英文 AI 纠错 (v0.6.1)

- 状态：全量测试与构建通过（24 个 Vitest 套件、206/206 项通过；Playwright E2E 19 项通过 / 2 项按环境跳过；`tsc -b` 与 `--noUnusedLocals` 0 错误；Web/Android 双模式构建与 Capacitor 同步成功；实测 YouTube 与 Vimeo 链接抓取成功）
- 影响：`src/modules/transcripts/{cues,youtube,vimeo,import,cleanup,correction,types,index}.ts`、`src/integrations/http/page-fetcher.ts`、`src/shared/ports/page-fetcher.ts`、`src/integrations/ai/deepseek-translator.ts`、`src/entrypoints/web/pages/new-article-page.tsx`、`vite.config.ts`、`README.md` 及测试套件
- 关键改进：
  1. **支持 YouTube 公开视频文稿**：兼容 `youtube.com/watch`、`youtu.be`、`shorts`、`live`、`embed`、`m.youtube.com` 与 `music.youtube.com`；优先选择默认语种人工字幕，自动兼容 ASR 自动字幕并标注 `（自动识别）`。
  2. **支持 Vimeo 公开视频文稿**：解析公开配置与 WebVTT 字幕，去除内联标签与重复滚动行。
  3. **平铺字幕智能分段与中文纠错**：按停顿与句末标点自动归组段落，升级 `correction.ts` 支持中文汉字级 diff 与中英混合校对。

## 2026-12-27：TED 视频文稿抓取与整理、双端本机密钥隔离及项目精简 (v0.6.0)

- 状态：全量测试与构建通过（23 个 Vitest 套件、175/175 项通过；Playwright E2E 16 项通过 / 2 项按环境跳过；`tsc -b` 与 `--noUnusedLocals` 0 错误；Web/Android 双模式构建与 Capacitor 同步成功；实测 TED 演讲链接抓取成功；金丝雀密钥泄露检查 0 命中）
- 影响：`src/modules/transcripts/*`、`src/integrations/http/page-fetcher.ts`、`src/integrations/ai/deepseek-translator.ts`、`src/integrations/security/deepseek-key-store.ts`、`src/entrypoints/web/pages/new-article-page.tsx`、`src/entrypoints/web/pages/settings-page.tsx`、`vite.config.ts`、`.gitignore`、`package.json`、`README.md` 及测试套件
- 关键改进：
  1. **视频链接文稿抓取与整理**：支持 TED 演讲链接一键提取文稿，自动清除非语音标注/填充词/重复词，可选 DeepSeek AI 局部纠错并展示修正明细，失败或改写过度自动回退至本地整理结果。
  2. **双端本机密钥配置**：PC 端“设置”页开放本地 `localStorage` 配置，Android 端沿用 Keystore；Web/Android 生产构建强制不注入任何环境变量密钥。
  3. **仓库精简**：删除已追踪的旧 APK/PDF 产物、废弃设计草图、`mobile/` 残留目录、`.pnpm-store/` 及未使用依赖（`dexie-react-hooks`、`@testing-library/user-event`、`@types/dompurify`）与未用导入。

## 2026-10-18：文章高亮一键批量加入生词本与单次提示词 Token 节约机制 (v0.5.5)

- 状态：全量测试与构建通过（20 个测试套件、127/127 项 Vitest 单元与集成测试通过，Playwright 13/13 项通过，TypeScript 检查 0 错误，Web/Android 双模式构建成功，Capacitor 资产同步成功）
- 影响：阅读器页面 `ArticleReaderPage`、样式 `reader.module.css`、大模型服务 `DeepSeekTranslator`、端口接口 `Translator`、单元测试 `deepseek-translator.test.ts` 与 `article-reader-batch-vocab.test.tsx`
- 关键改进：
  1. **阅读器侧栏提供“全部加入生词本”一键选项**：
     - 在 `ArticleReaderPage` 高亮侧栏新增实体操作按钮“全部加入生词本”；
     - 当文章有高亮时呈现，支持无障碍标签（`aria-label`）与加载中旋转动画（`spinner`）；
     - 点击后一键自动收集并规整本篇所有高亮中的核心词形与短语（首尾标点智能剥离）；
     - 同篇文章内多次高亮的重复词汇智能去重归集，避免重复请求。
  2. **合并单次提示词（Prompt）请求，极致节约 Token**：
     - 端口与服务层新增 `explainWords(items)` 批量词汇解释能力；
     - 识别已具备自定义/翻译批注（`note`）的高亮词汇，直接复用既有释义，**零 Token 消耗**；
     - 待 AI 解释的生词打包进【单次 Prompt】，仅发送 1 次大模型 API 请求（1 次 System Prompt、1 次思维链推理），彻底杜绝以前每词发送 1 次导致的多重 System Prompt 和重复 Reasoning 消耗；
     - 批量响应采用高密度纯文本行解析，兼容全角竖线与音标自动提取，漏项智能降级，零阻断。
  3. **批量入库与双向释义回写**：
     - 新词收录自动记录今日打卡（`recordLearningProgress`），旧词同步更新最新释义与语境例句；
     - 批量获取的释义自动写回对应高亮的 `note` 批注，实现“生词库收录”与“文章侧栏批注”一步到位；
     - 操作完成后给出详实的统计反馈弹窗信息。
  4. **质量保证**：
     - 新增单测 `tests/unit/article-reader-batch-vocab.test.tsx` 验证侧栏批量收录按钮交互、单次 Prompt 调用及批注写回；
     - 在 `deepseek-translator.test.ts` 补充批量接口、网络容错与回退测试，全项目用例扩充至 127 项。

## 2026-10-17：批量导入生词格式全景规范指南、容错算法升级与 Android APK 重新打包交付 (v0.5.4)

- 状态：全量测试与构建通过（19 个测试套件、122/122 项 Vitest 单元与集成测试通过，Playwright 13/13 项通过，Gradle assembleDebug 构建成功，生成并校验 Android Debug APK）
- 影响：生词复习页面 `ReviewPage`、生词批量导入模块 `bulk-import.ts`、高亮总览页面 `highlights-page.tsx`、Android APK 交付产物
- 关键改进：
  1. **批量导入单词格式全景标注与一键示例填充**：
     - 将原本隐藏在 `<details>` 内折叠的生词导入格式说明，重塑为常驻醒目的“格式规范指南卡片（Format Guide Card）”，突出纯文本推荐格式与 JSON 数组格式。
     - 显式标注列规范：`单词 | 中文释义 | [音标（可选）]`，并注明支持半角 `|`、全角 `｜`、Tab 制表符，行首 `#` 注释跳过，以及“已存在词自动跳过、绝不重置艾宾浩斯进度”的安全承诺。
     - 在文本输入区上方新增快捷操作工具栏：支持“填入文本示例”、“填入 JSON 示例”和“清空”，用户可 1 键载入真实示例数据进行一键预览测试。
  2. **生词导入算法智能容错与净化升级**：
     - 支持中文全角竖线 `｜` 自动归一化解析，避免中文输入法误按导致第二列失效。
     - 音标智能净化：剥离音标首尾自带的 `[` `]` 或 `/` `/` 字符，彻底避免闪卡界面展示时出现 `[[音标]]` 双重中括号。
     - 智能列序反转纠偏：若用户粘贴为 `word | [phonetic] | meaning`（音标在第二列、释义在第三列），自动根据汉字正则识别并智能映射，实现零报错兼容。
  3. **代码清理与细节打磨**：
     - 清除 `highlights-page.tsx` 中遗留的未引用冗余变量 `content`。
     - 补充对应单元测试 `tests/unit/bulk-import.test.ts` 与 `tests/unit/review-page.test.tsx`，Vitest 测试用例增至 122 项全绿。
  4. **Android APK 重新打包构建与校验**：
     - 运行 Vite Android 构建与 Capacitor 资源同步。
     - 通过 Temurin JDK 21 和 Android SDK 36 完成 Gradle `assembleDebug` 构建。
     - 生成 Debug APK 产物：`output/apk/article-reading-0.5.4-debug.apk` 与 `output/apk/app-debug.apk`（4,766,750 字节，SHA-256：`C1F223D7A4A6C6031CA65823A5BCCF8777DC7B4BA65AB258B1FDDF79B47E074F`）。

## 2026-10-17：导入文章支持自定义日期、功能沉浸式顶栏退出流与 UI 全面去冗余

- 状态：全量测试与构建通过（19 个测试套件、118/118 项 Vitest 测试通过，Playwright 13 项全部通过，TypeScript 检查 0 错误，Web 生产包构建成功，Capacitor Android 同步成功）
- 影响：新建文章页面、全局应用壳组件 `app.tsx` / `app.module.css`、阅读器页、高亮总览页、数据管理页、端到端测试套件
- 关键改进：
  1. **导入文章支持自定义日期**：`NewArticlePage` 增加日期选择输入控件，默认展示当天日期，保存文章时将用户自选日期合成进入 `createdAt` 和 `updatedAt` 时间戳；新增对应单元测试 `tests/unit/new-article-page.test.tsx`。
  2. **沉浸式功能顶栏与退出流（解决选项常驻拥挤感）**：
     - 主页（`/articles`）展示完整 6 项功能入口与移动端底栏。
     - 进入任何子功能页面后（单词复习、打卡日历、高亮总览、数据备份、设置、新建文章、文章阅读），顶栏收起所有横排导航项，转为展示极简 Feature Bar，左侧提供带箭头的 `← 退出` 按钮，点击一键返回文章库；移动端在子页面彻底隐匿固定底栏，为阅读与背单词释放完整垂直屏宽。
  3. **UI 全面去冗余**：
     - 清理各功能页面内部生硬重复的“返回文章库”按钮和多重二次 Heading，解决子页面内出现两层返回按钮和重复标题的层叠混乱。
  4. **工程文件彻底整理**：
     - 清除历史空目录与未跟踪废弃目录（`issues/`, `outputs/`, `.openai/`, `tmp/`, `node_modules-recovered/`, `output/pdf/格式.txt` 等），保持根目录整洁。

## 2026-10-17：支持 phrase（短语）高亮类型与备份导入平滑容错

- 状态：全量测试与构建通过（19 个测试套件、117/117 项 Vitest 单元与集成测试通过，TypeScript 检查通过，Web/Android 构建及 Capacitor 同步成功）
- 影响：高亮领域模型、高亮交互组件、备份校验器、Dexie 仓储、PDF 阅读副本与全局样式
- 关键改进：
  1. **正式支持 phrase（短语）高亮类型**：
     - 在 `HighlightKind` 联合类型中增加 `"phrase"`，扩充高亮为四种类型（`word`、`phrase`、`sentence`、`other`）。
     - 增加专属浅橙色设计变量 `--phrase: rgba(254, 215, 170, 0.55)` 与 `.reading-highlight--phrase`。
     - 在浮动菜单、阅读器侧栏、全局高亮分类筛选（标签“短语”）及单篇 PDF 阅读副本中全面支持短语高亮展示与交互。
  2. **备份导入平滑容错与回退**：
     - 在 `backup-validation.ts` 中增强 `kind` 字段校验，全面支持 `"phrase"` 以及大小写变体与中文别名（`"短语"`、`"单词"`、`"句子"`、`"其他"`）。
     - 对第三方或未知高亮类型自动平滑回退为 `"other"`，彻底解决用户反馈的 `$.highlights[2].kind: 高亮类型不受支持` 导致的备份导入整体被拒问题。
     - 在 `DexieReadingStore` 的 `requireHighlightKind` 中同步兼容 `phrase` 与别名规整。

## 2026-10-12：界面便捷性与美观度优化（重构顶部按钮堆叠与导航层级）

- 状态：全量测试与构建通过（98/98 Vitest 单元与集成测试通过，Playwright 13/13 项通过，Web/Android 构建成功）
- 影响：导航栏布局、阅读器顶部操作区、设置与数据备份卡片视觉规范
- 关键改进：
  1. **重构导航顶栏与设置入口**：
     - 将原本堆叠在顶栏主导航文字项中的“设置”抽离为独立的精致齿轮矢量图标按钮（支持 title 与 aria-label），释放横向空间，消除文字拥挤感。
     - 移动端导航保持自适应 6 栏网格，品牌文字在小屏下自适应折叠，确保 360px 视口无横向溢出。
  2. **阅读页头部操作按钮重组与轻量化**：
     - 原本“导出 PDF / 编辑信息 / 删除文章”三枚按钮生硬堆叠在文章标题右侧，在移动端变成 3 等分大色块占据阅读视线。
     - 重构后：返回链接升级为轻量面包屑样式（保留文本契约）；文章信息区自适应拉伸；非破坏性动作（导出 PDF、编辑信息）与高风险破坏性动作（删除文章）之间加入精致微边竖向分割线，危险操作按钮采用紧凑次要字重样式，降低误触几率与视觉噪音。
     - 移动端小屏断点下，按钮由生硬的 3 列强制网格改为自然 flex 流式排列，删除操作靠右收拢，更符合移动端单手操作动线。
  3. **数据管理与设置页视觉清理**：
     - 清除 DataPage 与 SettingsPage 内所有内联 `style` 属性，统一迁移为 CSS Modules 规范类（`githubDesc`, `githubTargetSummary`, `syncCard`, `syncCardAction`）。
     - GitHub 增量同步配置栏采用卡片式折叠展开设计，未展开时展示当前目标仓库摘要，保持页面整洁克制。

## 2026-10-12：支持粘贴图片与 GitHub 双向增量更新同步（PC 与 移动端多端通用）

- 状态：代码、测试、Web 生产构建、Android Web 资源同步全量通过（98/98 Vitest 单元与集成测试零警告通过，Playwright 13/13 项通过，Capacitor Android 同步成功）
- 影响：文章导入、剪贴板图片处理、Tiptap 结构化节点、备份校验、GitHub 云端同步与双向无损合并
- 关键改进：
  1. **支持直接粘贴图片与图文混排导入**：
     - Tiptap 扩展新增轻量 `ImageExtension` 块级节点，无需第三方重量级扩展包。
     - HTML 清洗安全扩展：`ALLOWED_TAGS` 增加 `img`，属性允许 `src`, `alt`, `title`；`isSafeImageUrl` 严格白名单校验 `http/https` 绝对 URL 与 `data:image/(png|jpeg|jpg|webp|gif|svg+xml);base64`。
     - 剪贴板事件直接支持系统截图与图片文件直接粘贴（Ctrl + V 或长按粘贴），自动转换为 Base64 并构建文档与可读描述；纯图片文章自动建议标题。
     - 结构化转换智能将含有 `img` 的段落按块切分，确保与 ProseMirror 文档结构严格对齐，高亮机制在文本段中保持稳健工作。
     - 备份格式验证器 `backup-validation.ts` 同步支持合法图片属性校验。
  2. **GitHub 云端双向增量同步（提交与拉取均采用无损增量合并）**：
     - 固定 GitHub 账户（默认 `bertagnolimenghini`、仓库 `article_reading`、路径 `data/article-reading-sync.json`，支持自定义分支与路径）。
     - **“提交到 GitHub 是增量更新，不是全部覆盖”**：提交前自动拉取远端现有数据，执行基于记录级别（Record-level）的智能双向无损增量合并（文章与高亮按 `updatedAt` 时间戳、生词本按复习进度、打卡记录状态按逻辑或及最大值合并），合并后生成 GitHub commit 并同时回写本地，保证两端一致。
     - **“从 GitHub 拉取也是增量更新，不是全部覆盖”**：拉取时拉取远端最新集合并与本地当前数据库进行合并，使用 `bulkPut` 增量写入 IndexedDB，绝对不清空本地独有的文章与高亮。
     - **“移动 pc 端要都可以”**：基于原生 `fetch` 与 UTF-8 兼容的 Base64 编解码，完全兼容 PC 浏览器与 Android WebView 原生容器；本地安全保存 Token，不进入备份正文。
     - 数据管理页面 `/data` 增加专用的“云端增量同步 (GitHub)”交互面板，设置页增加快捷入口。


## 2026-10-12：移动端短语划选、AI 翻译音标词性与侧栏防跳顶专项优化

- 状态：代码、测试、Web 构建、Capacitor 同步与 Android Debug APK 构建全量通过（88/88 Vitest 单元与集成测试零警告通过，Playwright 13/13 项通过，APK 4.75 MB 重新打包完毕）
- 影响：划词高亮交互、生词短语录入、AI 翻译 Prompt / Token 管控、批注与翻译列表视图定位
- 关键改进：
  1. **移动端短语选区手柄保留与划选支持**：
     - 识别触摸交互上下文，禁止触摸选词后高亮浮层向操作按钮主动触发 `focus()`，彻底消灭 Android WebView 因焦点转移导致原生拖动手柄消失的顽疾。
     - 绑定全局 `selectionchange` 防抖监听（160ms），实时捕获用户拖动手柄延展出的多词短语。
     - 生词本与复习页支持短语收录，首尾标点清洗改用 Unicode 字符集匹配，完整保留短语结构；例句高亮转义短语特殊字符。
  2. **AI 翻译 Prompt 精简与音标词性规范**：
     - System Prompt 极致压缩至 40 字符，前后上下文各严格限制 60 字符（最多 120 字符），`max_tokens` 设为 60，大幅降低 Token 开销与接口响应延迟。
     - 单词输出严格约定为 `[音标] 词性. 释义`，短语输出为 `词性. 释义`，整句直接输出精炼译文。
  3. **高亮侧栏滚动位置持久保留**：
     - 优化 `useArticleHighlights`，在批注保存或 AI 翻译触发版本更新时，维持现有高亮数据展示，彻底解决因 `loading` 导致 `<ol>` 列表被完全卸载、滚动容器 `scrollTop` 重置归零的问题。
     - 批注编辑输入框聚焦增加 `{ preventScroll: true }`，避免任何不必要的视口位移。
  4. **导航适配与测试基线加固**：
     - 恢复导航栏“数据备份”选项并为移动端视口适配 6 栏网格。
     - 修复 Playwright E2E 中因高亮编号逻辑引发的选择器定位问题，端到端测试全绿通过。

## 2026-10-11：UI 人文编辑质感升级与“去 AI 模板味”视觉重构

- 状态：代码、测试、Web 构建、Capacitor 同步与 Android Debug APK 构建全量通过（88/88 Vitest 单元与集成测试零警告通过，APK 4.75 MB）
- 影响：UI/UX 设计、复习卡片、打卡日历、批注侧栏视觉规范
- 关键重构与去“AI 味”改进：
  1. **摒弃廉价 AI 符号与高饱和度配色**：全面移除欢庆 Emoji（🎉）、大喇叭（🔊）、手指指引（👆）等 AI 助手模版式元素，换用精细几何矢量 SVG 图标与克制的人文排版。
  2. **文学与人文排版层次**：复习卡片采用经典的衬线字体（Serif）、温润纸张底色与极弱微投影（Diffused elevation），原句语境采用典雅的引用条块设计，彻底消除生硬的工业卡片感。
  3. **去口号化与数据诚实**：日历与打卡模块移除煽情打鸡血文案（如“保持势头，战胜拖延”），改用清爽客观的版面与数据指标（“连续完成天数”、“当月累计学习天数”）；打卡格子采用呼吸感极微光点。
  4. **日历与反思笔记深度融合**：无需任何第三方重型日历库，纯 CSS 模块化实现月度流转，支持在选中日期卡片中即时记录与编辑学习心得或口语笔记。
  5. **批注与生词收录无缝统一**：侧栏“+ 生词本”及动作按钮改用紧凑精致的 6px 圆角微边框设计，全套界面在保持极简高效的同时，带来纸质书籍般的专注与沉浸感。

## 2026-10-11：拓展英语学习伴侣（生词本、艾宾浩斯复习卡片、极简打卡日历与深度打磨）

- 状态：代码、测试、Web 构建、Capacitor 同步与 Android Debug APK 构建全量通过（88/88 Vitest 单元与集成测试零警告通过，APK 4.75 MB）
- 影响：M9、ADR-020–ADR-024、数据模型 v3、备份格式 v3
- 需求闭环与极致优化：
  1. **文章阅读 -> 生词本沉淀**：高亮选词浮层新增“+ 生词本”，自动截取原句上下文；首尾标点智能剔除（如引号、逗号自动清洗），保持词形纯净。
  2. **Token 严格管控的 LLM 释义**：DeepSeek 接口 `explainWord`，裁剪上下文至 <=120 字符，格式为 `[音标] 释义`，`max_tokens: 60`，正则解析支持斜杠/冒号等容错变体。
  3. **原生零开销发音**：基于 Web Speech API `window.speechSynthesis` 实现零包增量的英文单词离线发音。
  4. **艾宾浩斯遗忘曲线复习**：7 阶科学复习周期，支持卡片翻转、“忘记/模糊/记清”阶段流转；支持全局键盘快捷键（Space 翻转、1/2/3 反馈、P 发音）。
  5. **生词库即时检索**：生词库新增轻量输入检索，支持按英文单词、音标、中文释义实时模糊过滤。
  6. **极简打卡日历与心得沉淀**：纯原生 CSS 实现月度打卡日历与连胜天数统计，支持学习自动打卡与手动补卡，新增每日学习反思/心得备注（Note）录入与展示。
  7. **数据平滑与移动构建**：Dexie 与备份格式无损升级至 v3，全面兼容历史数据；底部导航扩展为 5 栏；测试用例扩充至 88 项且消灭所有 Act 告警；Android Debug APK 成功打包。

## 2026-09-05：修正 E2E 对本机密钥环境的依赖

- 状态：完整 Playwright 回归通过，13 项通过、2 项按环境跳过
- 移动剪贴板历史场景不再硬编码“未配置”；电脑端存在环境变量时允许正确显示“已配置”。
- 回归服务器显式清空桌面密钥变量，确认平台密钥边界不会影响本地核心流程测试。

## 2026-09-04：整合 main 与 feature 功能线并修复平台密钥构建边界

- 状态：feature/translate 已快进整合 main；代码、测试、Web 构建、Android Web 资源同步和 Debug APK 构建通过
- 影响：PDF 阅读副本、高亮批注/翻译、Android 本地存储、FR-30、ADR-019

- 保留 `main` 原指针不变，将包含移动端、PDF、批注和翻译功能的完整功能线快进到 `feature/translate`。
- 电脑端使用 `ARTICLE_READING_DEEPSEEK_API_KEY`，兼容已有 `VITE_DEEPSEEK_API_KEY`；设置页不在电脑端接收或保存密钥。
- 新增 `web` 与 `android` 构建模式；Android 同步和 APK 构建强制忽略电脑环境变量，扫描确认测试 key 和当前环境中的 DeepSeek key 均未进入 APK。
- 修复 `android/gradlew.bat` 空 `CLASSPATH`，恢复 Gradle wrapper 的可执行性。

## 2026-08-12：按风格参考重做黑底白色 AR 图标并生成 1.2 APK

- 状态：图标资源、自动测试和 APK 构建校验通过，等待实机桌面显示审核
- 影响：M7-T08、ADR-018、P-007、Android 启动图标与交付 APK

- 明确用户提供的小图仅是“黑色背景、白色 AR”的风格参考，不直接缩放或补边使用。
- 自适应图标改为铺满画布的 `#111111` 背景层与透明白色 `AR` 前景层；旧版普通图标使用不透明黑底，圆形图标使用透明画布内的黑色圆形。
- 重新生成 mdpi–xxxhdpi 共 15 张普通、圆形和自适应前景 PNG，并逐项核对尺寸、角像素、居中边距及 APK 内资源哈希。
- Android 版本提升到 1.2 / versionCode 3；应用 ID、调试签名、IndexedDB 数据结构和覆盖安装行为不变。
- 新交付物为 `output/apk/article-reading-1.2-debug.apk`；错误图标的 1.1 审核副本已移除。

## 2026-08-12：修复 Android 剪贴板历史导入并生成 1.1 APK

- 状态：代码、自动测试、图标资源和 APK 构建通过，等待实机覆盖安装验收
- 影响：FR-01、C-02、C-04、M7-T03、M7-T07–M7-T08、ADR-017、P-006

- 导入页增加普通 `input` 事件兜底，使 Android 键盘或系统剪贴板历史不触发 `paste` 时仍能清洗并生成预览。
- 可编辑区改为空白输入层与独立提示层，避免提示文字混入文章；切换预览时使用不同 React key，避免浏览器插入 DOM 被复用后重复显示。
- HTML 可用时继续保留允许格式；只有纯文本时保留换行和段落，并明确不猜测缺失格式。
- 本地数据继续使用 App 私有 IndexedDB；应用 ID 不变，Android 版本提升到 1.1 / versionCode 2，支持覆盖安装保留数据。
- 使用项目所有者提供的黑白 AR 图片生成各密度普通、圆形和自适应启动图标。
- 生成并校验 `output/apk/article-reading-1.1-debug.apk`。

## 2026-08-12：PDF 调整为正文优先的紧凑版式

- 状态：已确认，桌面实现与审核样例完成，等待项目所有者审核
- 影响：FR-32–FR-33、M8-T01–M8-T02、ADR-016、打印 CSS

项目所有者要求 PDF 直接显示含标题的正文，删除应用标识、语言、高亮数量、导出日期、来源 URL、批注栏目标题与说明、产品落款，并使批注区更紧凑。浏览器自动添加的日期、页面标题和每页 URL 也必须从打印结果中移除。桌面版已经完成代码、自动测试和两页 PDF 渲染检查；Android 剪贴板历史导致格式丢失的问题另行登记，本轮未修改 Android 粘贴逻辑。

## 2026-08-12：增加包含完整批注的 PDF 阅读副本

- 状态：已确认，Web 与浏览器 PDF 首版完成，Android 系统打印待设备验收
- 影响：FR-31–FR-34、M8、Android 原生桥接、PDF 排除边界

项目所有者要求把文章导出到其他地方阅读，并明确导出内容必须包括批注。首版采用单篇文章 PDF：

- 阅读页增加“导出 PDF”，进入独立阅读副本预览。
- 正文保留基础排版、三类高亮和连续编号。
- 文末逐条保留选中文字、分类和完整批注；追加在批注中的 AI 翻译原样保留。
- 失效高亮不定位到猜测位置，但其批注不会丢失。
- 浏览器调用打印功能，Android 原生桥接调用系统打印界面保存 PDF。
- JSON 仍是唯一恢复格式，PDF 不支持导入，不改变数据库或备份版本。

## 2026-08-08：AI 密钥改为用户输入并由 Android Keystore 保存

- 状态：已确认，代码与安全版 APK 已完成，等待设备验收
- 影响：FR-30、M6-T03、Android 安全边界、旧 APK

确认旧实现使用 `VITE_DEEPSEEK_API_KEY`，Vite 在构建时将系统环境变量原样注入前端 JavaScript，导致旧 APK 无需手机配置即可调用 AI。项目所有者选择个人自用方案：每台手机在 App 内输入自己的密钥，不增加服务器。

- 移除全部构建时 DeepSeek 密钥读取，并将 Vite 公共变量前缀改为非 `VITE_` 前缀。
- 新增“设置”页面，只显示配置状态，不回显已保存密钥。
- 新增 Capacitor 原生插件，以 Android Keystore 中不可导出的 AES-GCM 密钥加密保存 DeepSeek 密钥。
- 网页开发模式只在页面内存中临时保存，刷新后清除；密钥不进入 IndexedDB 或 JSON 备份。
- 新 APK 已扫描确认不包含电脑中的旧密钥；旧密钥仍需项目所有者在 DeepSeek 控制台作废并新建。

## 2026-08-07：交付方式从在线手机网页调整为 Android App

- 状态：已确认，实施中
- 影响：产品形态、交付方式、存储边界、M7

项目所有者决定不继续在线发布，改为可安装的 Android App。实现采用 Capacitor 封装现有 React 应用，保留已完成的手机响应式界面、文章阅读、高亮、批注、IndexedDB 持久化和 JSON 备份能力。

- 交付物调整为 Android 工程和可安装的 APK，不再要求在线网址。
- 应用安装后不依赖网页托管；核心阅读与存储可离线运行。
- 数据保存在 App 的 WebView 存储空间；更新安装时应保留，卸载 App 或清除应用数据会删除本地数据。
- 保留 JSON 导出和恢复，Android 导出使用系统分享/文件保存界面。
- 已创建但尚未部署的 Sites 项目不再继续发布；项目中移除托管配置和 Worker 构建入口。

## 2026-08-07：增加手机网页与设备本地持久存储

- 状态：已确认，实施中
- 影响：产品形态、兼容范围、交付方式、M7

项目所有者明确要求应用能在手机上使用，并且能够存储数据。实现方向确定为响应式手机网页，复用现有 React、Tiptap 与 Dexie 主线，不另行开发原生 App。

- 支持窄屏触控布局，覆盖文章库、文章导入、阅读与高亮、高亮总览、数据备份。
- 文章、高亮、批注和设置继续写入当前设备浏览器 IndexedDB，刷新和重启浏览器后仍可读取。
- 保留带版本号的 JSON 导出与恢复，用于防范浏览器清理站点数据。
- 当前不增加账号、后端、云同步或跨设备自动同步；这类能力需要单独确认数据归属、隐私和成本。
- 增加移动 Chromium 视口自动化验收；真实 iOS Safari 的设备检查单独记录。

本变更替代“移动端、PWA、安装包和在线部署均排除”的旧范围表述。旧记录保留作为历史基线。

## 2026-07-30：MVP 从实施状态转为验收通过

- 状态：已确认
- 影响：M0–M5、后续推进

规划范围没有扩大。依据类型检查、58 项 Vitest 测试、生产构建、本机实际 Chrome 与 Edge browser channel 的 6 项 Playwright 场景、截图人工对照以及 in-app Chromium 补充检查，M0–M5 和 MVP 核心闭环均判定通过。

生产构建保留一个已接受的非阻塞风险：`supported-app` 分包为 605.87 kB，gzip 后为 194.17 kB，超过 Vite 默认提示阈值；本次不调整技术路线。

MVP 通过只结束当前实施与控制循环，不自动启动 Git、Issue、PR、CI 或部署。是否进入这些工作以及后续功能范围，由项目所有者另行规划。

## 2026-07-30：MVP 基线定稿

- 状态：已确认
- 影响：全部 M0–M5

相对早期草案完成以下收敛：

- 应用形态从“App 或网页待定”确定为本机 Web 应用。
- 用户和设备确定为项目所有者本人、电脑端 Chrome 与 Edge。
- Tiptap/ProseMirror 确定为文档和位置主线。
- 文章正文确定为保存后只读，只允许修改元数据。
- 高亮类型确定为 `word`、`sentence`、`other`，支持人工纠正和固定分类配色。
- 选区确定为单段、可跨行内格式；禁止重复和重叠，允许相邻。
- JSON 导出和整体恢复纳入 MVP，导入不做合并。
- MVP 成功标准确定为一次完整中英文功能演示。
- Git、Issue、PR、CI 和部署推迟到 MVP 通过后。
- 增加未来外部能力优先级：同一中国厂商 API、其他中国 API、其他 API、单独部署的本地服务。

相关文档：`requirements.md`、`technical-plan.md`、`data-model.md`、`integrations.md`、`milestones.md`。

## 2026-07-30：建立项目过程框架

- 状态：已确认
- 影响：项目协作

采用“规划 → 执行 → 控制”循环，并建立规划、状态、决策、变更、问题、测试、评审和验收文档。
