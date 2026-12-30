# 项目状态与接续说明

- 状态：v1.1.0 功能与交互升级完成——新增文章正文键盘编辑（含导入页直接输入/编辑预览及阅读页“编辑正文”模式与 ProseMirror 高亮位置自动重映射）、修复 OpenCode Go/Zen 官方接口路径（`/inference/go/openai/v1`、`/inference/openai/v1`）并自动附带稳定 `x-opencode-session` 与移除测试连接 `max_tokens: 8` 截断、新增 Android 原生 `ReaderCapacitorWebView` + `SelectionMenuPlugin` 在阅读模式下隐藏系统浮动复制菜单并将平板/手机触控高亮栏停靠底部、修复取消选区后高亮选择卡不消失问题，并全面简化各页面 UI 与冗杂小字；已编译并校验 v1.1.0 Android Debug APK（`versionCode 5 / versionName 1.1.0`，4,557,738 字节，0 密钥 0 个人数据）
- 当前版本：1.1.0
- 更新时间：2026-12-30（Asia/Shanghai）
- 当前阶段：
  1. **正文键盘编辑与高亮重映射**：`ReadingStore` 新增原子事务 `updateArticleContent`，编辑后自动递增 `contentVersion` 并重映射未改动高亮的新位置，被改动文本的高亮保留批注并标记失效；导入页支持“键盘直接输入”及预览区直接编辑；阅读页新增“编辑正文”模式与 `Ctrl/Cmd+S` 保存。
  2. **OpenCode Go/Zen 可用性修复**：更新官方 Base URL（`https://opencode.ai/inference/go/openai/v1` 与 `https://opencode.ai/inference/openai/v1`）并自动迁移旧版 `/zen/go/v1` 路径；默认切换为非区域受限的 `glm-5.3-flash`；自动生成并持久化稳定 `x-opencode-session` 请求头与客户端 `User-Agent`；自动去除 `opencode-go/` 模型前缀；移除 `testConnection()` 的 `max_tokens: 8` 限制并保留 401/403 上游错误详情。
  3. **平板系统选择菜单避让与高亮卡自动收起**：新增 Android `ReaderCapacitorWebView` 与 `SelectionMenuPlugin`，阅读模式下清空系统浮动 ActionMode 菜单同时保留选区手柄，编辑或聚焦输入框时立即恢复复制粘贴；手机/平板触控模式下高亮栏统一停靠底部居中；修复 `selectionchange` 与空白处点击在选区折叠后不关闭高亮选择卡的缺陷。
  4. **界面交互与视觉精简**：合并设置页为单表单并支持填写密钥后一键“测试连接”自动保存；去除各页面冗余 `.eyebrow`、长段小字免责说明与多层高亮卡片微控件；更新全部 6 张预览截图。
  5. **质量保证**：`check:secrets`（含 `--include-dist`）0 命中；APK 455 文件全量扫描 0 密钥 0 个人数据；`tsc -b` 0 错误；Vitest 27 套件 232/232 通过；Playwright 22 通过 / 2 跳过 / 0 失败；Web 与 Android 构建及 APK 签名验证通过。
- 当前结论：所有自动化检查与 APK 安全/签名校验逐项通过，v1.1.0 代码与 APK 已交付至 GitHub。

## 0.0 2026-12-30 v1.1.0 正文键盘编辑、OpenCode 修复、平板高亮交互修复与 UI 精简 (v1.1.0)

- 核心变更：
  1. **支持键盘修改文章内容**：`NewArticlePage` 支持“键盘直接输入”及清洗预览区直接编辑；`ArticleReaderPage` 与 `HighlightedArticle` 新增“编辑正文”模式（支持 `Ctrl/Cmd+S` 保存与粘贴 HTML 清洗）；新增 `buildReanchoredHighlights` 与 `DexieReadingStore.updateArticleContent` 原子事务，自动重映射未改动高亮的新坐标并保留已改动高亮的批注。
  2. **修复 OpenCode Go/Zen 不可用问题**：将预设地址更新为官方 `https://opencode.ai/inference/go/openai/v1` 与 `https://opencode.ai/inference/openai/v1` 并自动迁移旧地址；自动附带本机持久化的 `x-opencode-session` 请求头与 `article-reading/1.1` User-Agent；自动去除 `opencode-go/` 模型前缀；移除 `testConnection` 的 `max_tokens: 8` 截断以兼容推理模型；保留 401/403 上游错误详情；设置页合并为单表单一键保存与测试。
  3. **解决平板系统复制菜单遮挡与高亮选择卡不消失**：新增 Android `ReaderCapacitorWebView`、`SelectionMenuPlugin` 与覆盖布局 `capacitor_bridge_layout_main.xml`，在只读阅读模式下隐藏系统浮动复制/分享菜单且保留选区拖拽手柄，聚焦输入框/编辑正文时自动恢复；触控模式下高亮工具栏停靠底部居中；修复 `selectionchange`、点击文章空白区及选区折叠时未关闭“创建高亮”工具栏的问题。
  4. **全局 UI 减负**：精简阅读器高亮卡片、文章库卡片、导入页、设置页、数据页、复习页与打卡日历中的冗杂小字与冗余装饰元素；升级版本至 `1.1.0`（`versionCode 5`），重新编译并通过签名与 0 密钥校验，推送至 GitHub 并发布 Release `v1.1.0`。

## 0.0 2026-12-27 v1.0.0 Android APK 编译发布、双端配置指引与主页视觉展示 (v1.0.0)

- 核心变更：
  1. **跨平台 Android 自编译修复**：移除 `android/gradle.properties` 本机 `org.gradle.java.home` 硬编码；升级 `android/app/build.gradle` 至 `versionCode 4 / versionName 1.0.0`（保留 `applicationId "com.tiko.articlereading"`）；修复 `android/gradlew` 为 LF 与 `100755` 权限并新增 `.gitattributes`；新增 `scripts/build-android-apk.mjs` 并调整 `package.json` 脚本兼容 `corepack pnpm`。
  2. **v1.0.0 APK 编译与 Release 发布**：使用 Temurin JDK 21 与 Android SDK 36 编译干净 Debug APK（4,556,906 字节，SHA-256 `EC6E59F777FE33B5C6479071D7DA45AD5E237451D70F3C3EC76DC1CDC5CBF6CE`，APK Signature Scheme v2 验证通过，全量扫描 0 密钥 0 个人数据），上传至 GitHub Release `v1.0.0`（附 `SHA256SUMS.txt`）。
  3. **开源主页与搜索曝光优化**：新增 6 张纯合成示例界面截图（`docs/assets/preview-*.png`）并在 `README.md` 完整呈现桌面/移动端样式与双端下载/编译/AI/同步配置指引；优化 GitHub 仓库中英文简介与 20 个高相关 Topics，生成 1280×640 Social Preview 封面图供手动上传。

## 0.0 2026-12-27 自定义 GitHub 同步仓库地址与历史记录清空 (v0.7.1)

- 核心变更：
  1. 新增 `parseGithubRepoAddress` 与 `GithubSyncService.clearConfig`，在 `DataPage` 增加仓库网址直接粘贴解析、3 步私有仓库配置引导与一键清除本地同步配置按钮。
  2. 将 `data/article-reading-sync.json` 从代码库移除并纳入 `.gitignore` 与 `scripts/check-secrets.mjs` 防护。
  3. 清空旧 Git 提交历史，重建干净开源初始提交并强推至 `origin/main`。

## 0.0 2026-12-27 开源规范化与多服务商 OpenAI 兼容 AI 配置 (v0.7.0)

- 核心变更：
  1. 新增 `src/shared/ports/ai-config-store.ts` 与 `src/integrations/security/ai-config-store.ts`，升级 `DeepSeekTranslator` 与 `SettingsPage` 支持默认 DeepSeek 及 OpenCode Go 等多服务商自由配置与测试连接。
  2. 新增 `scripts/check-secrets.mjs` 与 `.github/workflows/ci.yml`，在本地与 CI 自动扫描密钥泄露与构建产物。
  3. 移除 `GithubSyncService` 中的个人默认 Owner/Repo，增加私有同步仓库安全提示。
  4. 补齐 `LICENSE`（MIT）、`CONTRIBUTING.md`、`SECURITY.md`、`.github/CODEOWNERS`、Issue/PR 模板与开源版 `README.md`。

## 0.0 2026-12-27 扩展 YouTube 与 Vimeo 视频文稿抓取及中文纠错支持 (v0.6.1)

- 核心变更：
  1. **扩展白名单代理与 HTTP 端口**：`PageFetcher` 支持 `GET`/`POST`；`HttpPageFetcher` 与 `vite.config.ts` 新增 `www.youtube.com`（`/__proxy/youtube`）、`player.vimeo.com`（`/__proxy/vimeo-player`）、`captions.vimeo.com`（`/__proxy/vimeo-captions`）固定白名单代理，Android 端通过 `CapacitorHttp.post`/`get` 原生访问并自动兼容 JSON 响应。
  2. **新增 YouTube / Vimeo 与通用字幕分段模块**：新增 `youtube.ts`、`vimeo.ts`、`cues.ts`；YouTube 优先按默认音轨选择人工字幕，若为自动字幕则在界面标注 `（自动识别）` 提示；Vimeo 解析 WebVTT 并去除内联样式标签与重复滚动行。
  3. **中英文混合纠错与清理增强**：`cleanup.ts` 新增清理 YouTube `>>` 说话人切换符号；`correction.ts` 支持按汉字 + 英文词切分计算相似度与修正明细；`DeepSeekTranslator.correctTranscript` 支持中英文文稿纠错。

## 0.0 2026-12-27 视频文稿抓取整理、双端本机密钥隔离与项目精简 (v0.6.0)

- 核心变更：
  1. **新增 `modules/transcripts` 与端口抽象**：新增 `PageFetcher`、`TranscriptCorrector` 端口接口与 `ted.ts`、`cleanup.ts`、`correction.ts`、`import.ts` 领域模块；新增 `HttpPageFetcher`（Web 端固定白名单代理 `/__proxy/ted`，Android 端 `CapacitorHttp` 并校验重定向域名）。
  2. **AI 识别纠错与防改写保护**：`DeepSeekTranslator` 实现 `correctTranscript`（仅发送文稿段落，要求 JSON 输出）；`correction.ts` 对每段执行词级 diff 与相似度/短段落编辑量校验，超阈值的改写自动回退为本地清理结果；`NewArticlePage` 展示清理统计与可展开的 `旧词 → 新词` 修正清单，并自动回填标题、来源 URL、发布日期与语言。
  3. **双端本机密钥安全收敛**：`vite.config.ts` 仅在 `command === "serve" && mode !== "android"` 允许读取环境变量；PC 端与 Android 端均在“设置”页本机管理 DeepSeek 密钥（浏览器 `localStorage` / Android Keystore），不落盘至项目文件或构建产物；`.gitignore` 增补 `*.keystore`、`*.jks`、`*.pem`、`*.key`、`local.properties`、`output/`。
  4. **仓库瘦身与规范清理**：删除过时 APK/PDF 追踪产物、废弃设计稿与参考图、残留 `mobile/` 与 `.pnpm-store/`、3 个未使用包及 5 处未用导入；全仓密钥扫描 0 命中。

## 0.0 2026-10-18 文章高亮一键批量加入生词本与单次提示词 Token 节约机制

- 核心功能与优化：
  1. **阅读器侧栏“全部加入生词本”一键选项**：
     - 在 `ArticleReaderPage` 侧栏高亮列表上方提供操作按钮“全部加入生词本”；
     - 点击后一键自动收集本篇全部高亮，剥离标点保留纯净词形与短语；
     - 对重复单词合并去重，避免向大模型发送冗余请求。
  2. **合并单次提示词，极大节省 Token 开销**：
     - `DeepSeekTranslator` 新增 `explainWords` 批量方法；
     - 优先复用已有批注（`note`），已有批注的词不向 AI 发起请求；
     - 其余词汇打包进单次 Prompt 一次性请求大模型，彻底杜绝分散请求导致的多重 System Prompt 与长思维链开销；
     - 采用纯文本行分隔解析，智能兼容全角竖线与音标自动提取，具备漏项兜底降级。
  3. **生词入库与批注回写**：
     - 批量持久化到 IndexedDB 生词库，自动完成今日打卡，并同步回写至高亮卡片批注。
  4. **全量验证与 Android APK 重新打包交付**：
     - `tsc -b`：0 错误。
     - `vitest run`：20 个套件，127/127 项全量通过。
     - `playwright test`：13 项通过，2 项环境跳过（耗时 19.5s）。
     - `vite build` 与 `vite build --mode android`：Web 与 Android 模式构建成功。
     - `cap sync android`：资源同步成功。
     - Gradle `assembleDebug`：通过 Temurin JDK 21 和 Android SDK 36 构建成功（BUILD SUCCESSFUL in 40s）。
     - Debug APK 交付副本：生成并验证 [`output/apk/article-reading-0.5.5-debug.apk`](file:///E:/study/article_reading/output/apk/article-reading-0.5.5-debug.apk) 与 [`output/apk/app-debug.apk`](file:///E:/study/article_reading/output/apk/app-debug.apk)（4,768,291 字节，SHA-256：`EF26B3956C2C441A10FA60EB09E78161EAC6C891FC41A61F1F5E50FEA9D862B9`）。
     - 密钥扫描安全验证：扫描确认 APK 二进制产物中未包含任何电脑端 API 密钥（`Key found in APK: False`）。

## 0.0 2026-10-17 批量导入生词格式全景规范指南、容错算法升级与 Android APK 重新打包交付

- 核心功能与优化：
  1. **批量导入生词格式全景指南与交互升级**：
     - 在 `ReviewPage` 将隐藏在 `<details>` 内的导入格式说明重塑为常驻的“格式规范指南卡片”；
     - 显式划分格式一（纯文本，每行一词，半角 `|`、全角 `｜`、Tab 分隔）与格式二（JSON 数组）；
     - 增加“填入文本示例”、“填入 JSON 示例”和“清空”操作按钮，降低学习成本，实现零阻力验证；
     - 增加安全提示：导入已收录词汇自动跳过，绝不重置或影响用户已有艾宾浩斯记忆曲线。
  2. **生词导入算法智能容错与净化升级**：
     - `bulk-import.ts` 智能兼容全角中文竖线 `｜`；
     - 自动剥离音标首尾方括号与斜杠，杜绝闪卡中 `[[音标]]` 视觉瑕疵；
     - 智能列序反转纠偏：若用户粘贴为 `word | [phonetic] | meaning`，系统智能识别音标与中文释义并准确分配。
  3. **代码清理与细节打磨**：
     - 移除 `highlights-page.tsx` 中遗留的冗余变量 `content`；
     - 新增单测覆盖全角竖线、音标剥离、列序反转及页面一键填入解析流程，用例数增至 122 项。
  4. **Android APK 重新打包交付**：
     - 运行 Vite Android 构建与 Capacitor 同步；
     - Gradle `assembleDebug` 成功构建，输出并验证 `output/apk/article-reading-0.5.4-debug.apk`（4,766,750 字节，SHA-256：`C1F223D7A4A6C6031CA65823A5BCCF8777DC7B4BA65AB258B1FDDF79B47E074F`）。
- 质量保证：
  - `tsc -b`：0 错误。
  - `vitest run`：19 个测试套件，122/122 项全量通过。
  - `playwright test`：13 项通过，2 项环境跳过（耗时 17.8s）。
  - `vite build --mode android`：构建成功（392ms）。
  - `cap sync android`：资源同步成功（0.175s）。
  - Gradle `assembleDebug`：BUILD SUCCESSFUL in 42s。

## 0.1 2026-10-17 沉浸式功能导航退出机制、文章日期设置与全流程去冗余整理

- 核心功能与优化：
  1. **文章导入支持指定日期**：在 `NewArticlePage` 新增日期选择组件（默认当天），保存时保留当前时间并将年月日精确置为用户指定日期，满足追溯归档需求；新增单测 `tests/unit/new-article-page.test.tsx` 验证该行为。
  2. **沉浸式功能导航与退出架构**：在 `app.tsx` 中识别当前路由上下文，仅在主页呈现完整的导航；进入子功能后收起全部导航栏，顶部统一渲染带有 `← 退出` 操作的功能栏；移动端自动隐匿固定底栏，释放完整垂直屏幕空间。
  3. **阅读器侧栏高亮卡片全面重构（参考一流阅读器设计）**：针对侧栏原本透明无卡片边框、按钮散乱、文字错杂的问题，进行深度 UI 重塑：
     - **实体卡片容器**：每条高亮封装为独立圆角卡片，配备细腻边框与轻柔阴影，悬停微升动效；
     - **优雅引语排版**：上下文句子转为精致的“引言 callout”样式，左侧竖直色条强调，原文斜体衬线字体，目标词自动以高亮色彩点亮；
     - **统一操作工具栏**：将“添加批注”、“AI 翻译”、“+ 生词本”统一为 28px 高度、等宽圆角的现代功能小药丸按钮，集成极简 SVG 线性图标，彻底告别不规则杂乱堆砌；
     - **规范化顶栏与操作分级**：“删除”收拢至卡片右上角次级操作位；底部收窄为完整的 iOS/macOS 风格“分类分段切换器（Segmented Control）”，短语/单词/句子/其他 4 项状态无缝响应；
     - **侧栏头部精简**：侧栏头部呈现紧凑标题与高亮数字徽标，有高亮时自动收起冗长的操作说明，首屏视野大幅提升。
  4. **去除双重标题与重复返回链接**：清理 `ArticleReaderPage`、`HighlightsPage`、`DataPage`、`NewArticlePage` 内重复的返回按钮，界面大幅减负。
  5. **项目整理**：彻底清理根目录与 `output/` 中的临时和残余目录，更新规范配置。
- 质量保证：
  - `tsc -b`：0 错误。
  - `vitest run`：19 个测试套件，118/118 项全量通过。
  - `playwright test`：13 项通过，2 项环境跳过（耗时 17.3s）。
  - `vite build`：Web 生产包构建成功（364ms）。
  - `cap sync android`：资源同步成功。

## 0.1 2026-10-17 phrase（短语）高亮支持与备份校验平滑容错修复

- 核心功能与优化：
  1. **短语高亮类型全流程支持**：
     - 在 `HighlightKind` 联合类型中增加 `"phrase"`，高亮扩展为 `word`、`phrase`、`sentence`、`other` 四类。
     - 增加设计变量 `--phrase: rgba(254, 215, 170, 0.55)` 与 `.reading-highlight--phrase`。
     - 浮动创建/编辑菜单、阅读器侧栏、全局高亮分类筛选（标签“短语”）及单篇 PDF 阅读副本中全面呈现“短语”高亮。
  2. **备份导入平滑容错与回退**：
     - 在 `backup-validation.ts` 中对 `kind` 进行规范化校验，支持识别 `"phrase"` 以及大小写不敏感变体与常见中文别名（如 `"短语"`、`"单词"`、`"句子"`、`"其他"`）。
     - 对第三方或未识别的高亮类型自动平滑回退为 `"other"`，彻底解决因单条高亮类型未识别导致整份备份文件无法导入的问题。
     - 在 `DexieReadingStore` 的 `requireHighlightKind` 中同步兼容 `phrase` 与别名规整。
- 质量保证：
  - `tsc -b`：0 错误。
  - `vitest run`：19 个测试套件，117/117 项全量通过。
  - `vite build`：Web 与 Android 模式构建成功。
  - `cap sync android`：资源同步成功。

## 0.1 2026-10-13 AI 翻译 deepseek-v4-flash 思维链截断修复

- 核心功能与优化：
  1. **深度排查与根因定位**：确认模型使用 `deepseek-v4-flash`。通过实际抓包分析，该模型输出正文前会生成 150～450 Token 的 `reasoning_content`。之前为降低开销配置的 `max_tokens: 60` 会在思考阶段将 Token 耗尽并触发 `finish_reason: "length"`，导致正文 `content` 来不及生成而变为空字符串，前端触发空结果异常。
  2. **代码修复与容错**：在 [`DeepSeekTranslator`](file:///E:/study/article_reading/src/integrations/ai/deepseek-translator.ts) 的 `translate` 及 `explainWord` 中移除 `max_tokens: 60` 强制截断，保留充足预算供思维链完整运行并输出译文；增加单元测试覆盖 `explainWord`。
- 质量保证：
  - `tsc -b`：0 错误。
  - `vitest run`：18 个测试套件，100/100 项全量通过。
  - `vite build`：Web 与 Android 模式构建成功。
  - `cap sync android`：资源同步成功。
  - `gradlew.bat assembleDebug`：构建成功（Temurin JDK 21 + Android SDK 36）。
  - Debug APK 产物：`output/apk/article-reading-0.5.2-debug.apk` 与 `output/apk/app-debug.apk`（4,761,047 字节，SHA-256 `2328167A1D08DF7F682963CF1AF3618EE7740F25DBCD5D93BB85FEF65C389627`）。

## 0.1 2026-10-12 顶栏布局重构与操作按钮去拥挤化优化

- 核心功能与优化：
  1. **顶栏主导航精简**：
     - 将原本挤在主导航平铺文本列表中的“设置”抽离为独立极简齿轮矢量图标按钮（支持 title 与 aria-label），释放横向导航空间，消除文本拥挤感。
     - 移动端导航保持自适应 6 栏网格，品牌文字在小屏下自适应折叠，确保 360px 视口无横向溢出。
  2. **阅读页头部操作按钮重组与轻量化**：
     - 原本“导出 PDF / 编辑信息 / 删除文章”三枚按钮生硬堆叠在文章标题右侧，在移动端变成 3 等分大色块占据阅读视线。
     - 重构后：返回链接升级为轻量面包屑样式（保留文本契约）；文章信息区自适应拉伸；非破坏性动作（导出 PDF、编辑信息）与高风险破坏性动作（删除文章）之间加入精致微边竖向分割线，危险操作按钮采用紧凑次要字重样式，降低误触几率与视觉噪音。
     - 移动端小屏断点下，按钮由生硬的 3 列强制网格改为自然 flex 流式排列，删除操作靠右收拢，更符合移动端单手操作动线。
  3. **数据管理与设置页视觉清理**：
     - 清除 DataPage 与 SettingsPage 内所有内联 `style` 属性，统一迁移为 CSS Modules 规范类（`githubDesc`, `githubTargetSummary`, `syncCard`, `syncCardAction`）。
     - GitHub 增量同步配置栏采用卡片式折叠展开设计，未展开时展示当前目标仓库摘要，保持页面整洁克制。
- 质量保证：
  - `pnpm typecheck`：0 错误。
  - `vitest run`：18 个测试套件，98/98 项全量通过。
  - `playwright test`：13 项全量通过，2 项环境跳过（耗时 17.2s）。
  - `pnpm build` 与 `pnpm build:android`：Web/Android 构建全部成功。
  - `npx cap sync android`：资源同步成功。

## 0. 2026-10-12 图片粘贴与 GitHub 云端双向增量同步实现

- 核心功能与优化：
  1. **图片粘贴与富文本图片导入**：
     - Tiptap 扩展增加轻量块级 `ImageExtension`，零额外第三方依赖。
     - 安全清洗：DOMPurify 允许 `img` 与 `src/alt/title`；`isSafeImageUrl` 校验合法 `http/https` 与 `data:image/(png|jpeg|jpg|webp|gif|svg+xml);base64`，剥离非法脚本。
     - 剪贴板事件直接监听图片文件（截图或文件复制），一键转为 Base64 并构建文档呈现预览；纯图片文章自动建议标题。
     - 结构化转换：富文本段落中若嵌有 `img`，自动拆分为段落与图片块，与 ProseMirror 规范对齐，高亮机制在文本段稳定生效。
     - 备份格式验证器 `backup-validation.ts` 同步支持图片节点与 `src` 安全校验。
  2. **GitHub 双向无损增量同步（提交与拉取均采用增量合并，PC/移动端通用）**：
     - 固定 GitHub 账户：默认 `bertagnolimenghini`、仓库 `article_reading`、路径 `data/article-reading-sync.json`，支持自定义分支与路径。
     - **提交到 GitHub 增量合并**：提交前自动拉取远端数据并执行无损增量合并（文章与高亮按 `updatedAt` 时间戳选择最新版、生词按复习进度、打卡日历按逻辑或及最大值合并），绝不强制覆盖远端已有数据；提交成功后本地亦同步最新合集。
     - **从 GitHub 拉取增量合并**：拉取时拉取远端最新集合并与本地当前数据库进行合并，使用 `bulkPut` 增量写入 IndexedDB，绝不清空本地独有的文章与高亮。
     - **移动端与 PC 端多端通用**：基于原生 `fetch` 与 UTF-8 兼容 Base64 处理，PC 浏览器与 Android WebView 表现完全一致；Token 安全保存在本地设备，不写入备份正文。
     - 在 `/data` 页面新增“云端增量同步 (GitHub)”交互面板，支持一键提交与拉取，展示合并统计数据；设置页增加入口。
- 质量保证：
  - `pnpm typecheck`：0 错误。
  - `vitest run`：18 个测试套件，98/98 项全量通过（含 UTF-8 Base64 编解码、文章/高亮/生词/打卡增量合并算法、GitHub API mock）。
  - `playwright test`：13 项通过，2 项环境跳过。
  - `pnpm build` 与 `pnpm build:android`：Web/Android 构建全部成功。
  - `cap sync android`：资源同步成功。

## 0.1 2026-10-12 划选短语、AI 翻译音标词性与侧栏滚动定位专项修复

- 核心功能与优化：
  1. **移动端短语划选与手柄保护**：`HighlightedArticle` 识别触控模式（`isTouchInteractionRef`），触控划词后禁止浮层按钮抢占焦点（`button.focus()`），解决 Android 原生选区手柄被系统取消的问题；增加 `selectionchange` 防抖监听（160ms），实时同步手柄拖动后的短语选区；生词本与复习模块全面兼容短语收录、Unicode 首尾标点清洗与例句高亮正则转义。
  2. **AI 翻译 Prompt 精简与音标词性规范**：`DeepSeekTranslator` 将系统提示词精简至约 40 字符，裁剪划线上下文为前后各 60 字符（共 <=120 字符），限制 `max_tokens: 60`；明确单词格式为 `[音标] 词性. 释义`，短语格式为 `词性. 释义`，句子输出地道译文；极大降低单次翻译 Token 开销并提高返回速度。
  3. **高亮侧栏滚动位置持久保留**：`useArticleHighlights` 保持旧数据直至新数据完成，消除刷新过程中的空闪烁；`ArticleReaderPage` 在 `sortedHighlights.length > 0` 时保持 `<ol>` 列表始终挂载，彻底防止父级容器 `scrollTop` 归零；`HighlightNoteEditor` 聚焦开启 `{ preventScroll: true }`，防止视口跳动。
  4. **导航与测试套件完善**：恢复导航“数据备份”项，移动端升级为 6 栏自适应网格；修复 Playwright 测试因编号逻辑导致的定位器报错。
- 质量保证：
  - `pnpm typecheck`：0 错误。
  - `vitest run`：17 个测试套件，88/88 项全量通过。
  - `playwright test`：Chromium、Firefox、WebKit 及 Mobile Chrome 13 项通过，2 项环境跳过。
  - `pnpm build:android` 与 `cap sync android`：资源同步成功。
  - Android Debug APK：`output/apk/article-reading-0.4.0-debug.apk` 构建成功（4.75 MB）。

## 0.1 2026-10-11 M9 英语伴学与打卡督促（含去 AI 味视觉重构）

- 核心功能与优化：
  1. **人文编辑排版与去 AI 味**：全面移除 Emoji 符号（🎉、🔊、👆），替换为精细几何矢量 SVG 图标；生词标题与正文采用经典衬线字体（Serif）；原句语境采用典雅引用条块；打卡指标剔除口号煽情文案，呈现克制沉静的人文工具质感。
  2. **文章生词流转与智能纠偏**：阅读器高亮与批注浮层新增“+ 生词本”，一键提取单词与原句上下文；智能剥离选区首尾标点符号（如引号、逗号、句点），确保词形纯净。
  3. **Token 严格管控的 LLM 释义**：DeepSeek 接口新增 `explainWord`，上下文裁剪至 <=120 字符，格式为 `[音标] 释义`，`max_tokens: 60`，正则鲁棒适配多种变体。
  4. **原生零成本发音**：基于 Web Speech API `window.speechSynthesis` 实现零包增量的英文单词离线发音。
  5. **艾宾浩斯遗忘曲线复习与快捷键**：7 阶科学复习周期（0, 1, 2, 4, 7, 15, 30天），支持卡片翻转、“忘记/模糊/记清”阶段流转；支持全局键盘快捷键（Space 翻转、1/2/3 反馈、P 发音）。
  6. **生词库即时检索**：生词库新增纯前端快速检索栏，支持按英文单词、音标、中文释义实时过滤。
  7. **极简打卡日历与心得备注**：纯原生 CSS 实现月度打卡日历与连胜天数统计，支持学习自动打卡与手动补卡，支持记录与编辑每日学习反思/口语练习心得（Note）。
  8. **数据与备份 v3**：IndexedDB 升级至版本 3，备份格式升级至 v3，全面向下兼容历史 v1/v2 备份。
- 架构与质量：
  - 零新增重量级依赖，日历使用原生 CSS Grid，发音使用浏览器原生 Web Speech API。
  - 导航结构升级为底部 5 栏（文章库、高亮标签、生词复习、打卡日历、数据备份）。
  - Vitest 自动化测试套件扩充至 17 个文件、88/88 项全部零警告通过。
  - Android Debug APK 使用 Temurin JDK 21 和 Android SDK 36 构建成功，产物大小 4.75 MB。

## 0.2 2026-09-04 分支整合与修复历史

- 分支：`feature/translate` 从原有祖先提交快进到 `main` 当前提交；`main` 指针保持不变。
- 功能并集：保留并验证 PDF 阅读副本、高亮批注、上下文翻译、Android 容器、本地 IndexedDB、JSON 备份、剪贴板历史兜底和 AR 图标。
- 密钥边界：电脑 Web 构建使用 `ARTICLE_READING_DEEPSEEK_API_KEY`，兼容已有 `VITE_DEEPSEEK_API_KEY`；Android 构建使用 `--mode android` 强制忽略二者。
- 设置页：电脑端只显示环境变量配置状态；Android 端保留手填、替换、删除和 Keystore 保存。
- Android 构建：修复 `android/gradlew.bat` 空 `CLASSPATH`；用 JDK 21、Gradle 8.14.3、Android SDK 36 完成 Debug APK。
- 验证：`pnpm typecheck` 通过；`pnpm test -- --run` 为 14 个文件、76/76 项；Web/Android key 隔离扫描通过；APK 交付副本已更新。
- E2E 收尾：测试服务器清空两个桌面密钥变量后，Playwright 全项目 13 项通过、2 项按环境跳过；移动剪贴板历史用例不再依赖固定的密钥状态。
- 工作区遗留：`mobile/` 为既有未跟踪目录，本轮未读取、删除或迁移其中内容，需项目所有者另行确认用途；干净的 `fix_dev_startup_hang` 临时分支已删除，`rising_bolt_drifts_19h53` 因其 worktree 有未提交改动而保留。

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

本地阅读、导入、高亮、备份和 PDF 核心流程不依赖外部 API；AI 翻译仅在用户主动操作时调用 DeepSeek。未来增加 AI 总结、问答、词典、抓取等能力时：

```text
已接入的同一家中国厂商 API
> 其他中国厂商 API
> 其他 API
> 需要额外部署维护的本地服务或模型
```

这条规则适用于新增外部能力，不改变本地核心流程和浏览器/Android 本地存储方案。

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
- 自动测试：`tests/unit/` 与 `tests/integration/` 共 14 个文件、76 项。
- 端到端测试：`tests/end-to-end/mvp-flow.spec.ts`，三个场景分别在 Chrome、Edge 实际 browser channel 运行。
- 浏览器截图：`test-results/mvp-flow-完成中英文文章、高亮归集、定位以及-JSON-整体恢复闭环-chrome/mvp-reader.png` 与对应 Edge 目录中的 `mvp-reader.png`。
- M0 文档：规划、执行和控制文件均已存在并通过链接检查。
- PDF 阅读副本：`src/modules/exports/`、`reading-copy-page.tsx`、打印专用 Tiptap 装饰与 `reading-copy.module.css`。
- Android PDF 桥接：`DocumentPrintPlugin.java`，调用当前 WebView 的系统打印适配器。
- 示例 PDF：`output/pdf/reading-copy-with-notes-sample.pdf`，为正文优先的 A4 两页审核样例，包含正文三类高亮和五条完整批注。
- Android 图标资产：`assets/android/`，保存项目所有者提供的风格参考、432×432 黑底审核稿、透明自适应前景和圆形审核稿；各密度资源位于 `android/app/src/main/res/mipmap-*`。
- 当前 APK：`output/apk/article-reading-1.2-debug.apk`，包名 `com.tiko.articlereading`，versionCode 3 / versionName 1.2。

当前规划内 M6 任务均已完成代码实现；本轮补充电脑端环境变量与 Android 构建隔离：

- [x] 数据库升级脚本（v1 -> v2）与 `Highlight` 类型增加 `note` 字段。
- [x] AI 翻译服务、侧栏/总览 `translate` 按钮和批注追加逻辑。
- [x] `/data` 页面 v2 格式导出与导入校验。
- [x] CSS 变量与阅读器界面调整。
- [x] 电脑端读取 `ARTICLE_READING_DEEPSEEK_API_KEY`（兼容 `VITE_DEEPSEEK_API_KEY`），Android 端手填并由 Keystore 保存。
- [x] Android 构建模式强制不注入电脑端 key，并完成 APK 扫描。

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
- URL 抓取、AI 总结/问答、词典等功能。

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

代码与构建没有未关闭的阻塞。`P-005` 的旧 DeepSeek 密钥作废需要项目所有者在厂商控制台完成；在确认作废前，旧密钥安全收尾保持待处理。`P-006` 以及 Android 系统设备验收仍待实机/模拟器。构建包体积提示已按 `ADR-010` 接受为非阻塞风险。

## 6. 下一步边界

代码与构建层已完成当前功能并集。下一条可执行操作是项目所有者在手机上直接覆盖安装 `output/apk/article-reading-1.2-debug.apk`，不要先卸载；确认旧文章仍存在，再检查启动器图标、长按粘贴与剪贴板历史、关闭重开、系统“保存为 PDF”、Keystore 读取、AI 翻译和 JSON 备份分享。

当前不引入账号后端、云同步、在线托管或额外外部服务；Android 设备验收前不把 M6/M7/M8 标记为全部完成。

## 7. 当前验证状态

| 检查 | 状态 | 说明 |
| --- | --- | --- |
| 依赖安装 | 通过 | 已生成 `pnpm-lock.yaml` 和 `node_modules/` |
| 类型检查 | 通过 | `pnpm typecheck`，2026-09-05 |
| 单元测试 | 通过 | 文章、语言、高亮、归集和备份校验 |
| 集成测试 | 通过 | Dexie 持久化、事务、级联删除、导出与替换导入 |
| 自动测试汇总 | 通过 | `pnpm test -- --run`，14 个文件、76/76 项 |
| 端到端测试 | 通过 | 独立测试服务器清空密钥变量后，Chrome/Edge/mobile Chrome 共 13 项通过、2 项按环境跳过 |
| 构建 | 通过 | `web`/`android` 模式均通过；128 modules，体积提示已接受 |
| Chrome 浏览器证据 | 通过 | 实际 Chrome channel 自动演示；最终截图已人工对照 |
| Edge 浏览器证据 | 通过 | 实际 Edge channel 自动演示；最终截图已人工对照 |
| in-app Chromium 补充检查 | 通过 | 清洗、只读、Escape/焦点、布局和控制台无应用错误 |
| 外部网络依赖检查 | 通过 | E2E 断言没有本机来源以外的 HTTP(S) 请求 |
| MVP 演示 | 通过 | 中文、英文样例完成全部核心闭环 |
| M6/M7 单元与集成回归 | 通过 | `pnpm test -- --run`，14 个文件、76/76 项；含电脑环境变量密钥、Android 设置页和 Android 原生备份分享 |
| M7 Web 构建 | 通过 | `pnpm build` 的 `web` 模式处理 128 modules；假的桌面 key 进入 Web bundle，未写入 Android 构建 |
| M7/M8 浏览器回归 | 通过 | 桌面 Chrome、Edge 与 360px 移动 Chrome 共 13 项通过、2 项按环境跳过；移动场景使用剪贴板历史输入兜底并刷新恢复 |
| M7 Android 工程 | 通过 | Capacitor 8.5.0 工程已生成；Filesystem、Share 插件与 Web 资源同步成功 |
| M7/M8 APK 构建 | 通过 | 1.2 / versionCode 3 APK 4,512,130 字节，SHA-256 `CBAFA354260D013E20FA245377CD82774DEA479ACFEF62302208FE84415005F9`；Gradle 构建成功 |
| APK 旧密钥扫描 | 通过 | 测试 key、当前环境中的 `VITE_DEEPSEEK_API_KEY` 值均未进入 APK；Keystore 插件类存在于 DEX |
| M7 剪贴板历史与本地存储 | 代码通过 | 14 个测试文件、76/76 项；移动 Chrome 的 `insertFromPaste` 保存和刷新恢复通过，真实 Android 待确认 |
| M7 Android 图标 | 构建通过 | 风格参考未直接缩放；铺满黑底、居中白色 `AR` 的 15 张 mdpi–xxxhdpi 资源已进入 APK，像素/尺寸/哈希与 432×432 人工预览通过，设备启动器显示待确认 |
| M7 Android 设备验收 | 待执行 | 当前无 ADB 设备且未创建模拟器；尚未验证真机剪贴板历史、覆盖安装、进程重启、Keystore 和实际翻译 |
| M8 单元与页面测试 | 通过 | 当前全量为 14 个测试文件、76/76 项；含阅读副本模型、标题去重、排除元数据和完整批注断言 |
| M8 浏览器端到端 | 通过 | 全项目 13 项通过、2 项按环境跳过；PDF 场景在 Chrome、Edge、移动 Chrome 均通过 |
| M8 示例 PDF | 通过 | A4 两页、142,194 字节；Poppler 逐页检查通过，且浏览器页眉页脚开启/关闭的渲染像素逐页一致 |
| M8 Android 构建 | 通过 | `build:android`、Capacitor 同步与 Gradle `assembleDebug` 成功；`DocumentPrintPlugin` 已编译进入当前 Debug APK |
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

1. **AI 翻译的接口封装与展示逻辑**：M6-T03 已完成；高亮侧栏及总览页面均有 `AI 翻译` 按钮。
2. **平台密钥配置**：电脑端设置 `ARTICLE_READING_DEEPSEEK_API_KEY`（兼容旧 `VITE_DEEPSEEK_API_KEY`）；Android 端只在 App“设置”页填写，Android 构建强制不带 key。
3. **PDF 阅读副本**：Web 预览、浏览器打印、Android 原生打印桥接和完整批注已完成；系统打印保存仍待设备验收。
4. **下一步**：项目所有者执行 Android 覆盖安装和设备清单检查；代码层不再重建已完成的 M6/M8 功能。

请确保原有测试通过并为新逻辑补充测试，绝对不要引入后端服务。
