# 验收记录

本文件追加任务和里程碑的正式结论。没有证据时不得写“通过”。

## 当前里程碑状态

| 里程碑 | 结论 | 说明 |
| --- | --- | --- |
| M0 项目基线 | 通过 | 目录、规划、过程文档、相对链接和独立读者检查一致 |
| M1 技术基础 | 通过 | 依赖、路由、模块、存储、视觉和测试基础均完成 |
| M2 文章导入与文章库 | 通过 | 清洗、保存、搜索、元数据、只读和级联删除证据完整 |
| M3 阅读与高亮 | 通过 | 三类高亮、纠正、持久化、区间规则和失效保护通过 |
| M4 归集与原文定位 | 通过 | 侧栏、全局分组、筛选、深链接与失效保护通过 |
| M5 备份与 MVP 控制 | 通过 | 整体恢复、回滚、双浏览器、性能和完整演示通过 |
| M6 体验升级 | 进行中 | 批注、翻译、运行时密钥设置和 APK 旧密钥扫描已通过；等待 Android Keystore 与真实翻译验收 |
| M7 Android App 与本地存储 | 进行中 | 剪贴板历史兜底、本地 IndexedDB、铺满黑底的白色 AR 图标和 1.2 Debug APK 构建已通过，等待实机覆盖安装与重启检查 |
| M8 PDF 阅读副本 | 进行中 | Web 预览、浏览器 PDF、完整批注、自动测试和 PDF 视觉检查通过；等待 Android 系统打印设备检查 |

## 2026-12-30：v1.1.0 正文键盘编辑、OpenCode 接口修复、平板高亮交互修复与 UI 精简验收

- 范围：OpenCode Go/Zen 官方接口迁移与自动会话头、文章正文键盘编辑与高亮重映射原子事务、Android `ReaderCapacitorWebView` 系统浮动菜单隐藏与触控底部停靠、取消选区自动隐藏高亮工具栏、全页面交互与视觉精简、`v1.1.0` Android APK 与 Release 资产。
- 自动测试与安全证据：
  - `node scripts/check-secrets.mjs --include-dist`：通过，0 密钥 0 个人同步文件。
  - `tsc -b`：0 错误；`vitest run`：27 个测试套件，232/232 项全部通过（新增 `highlight-remap.test.ts`、`highlighted-article.test.tsx`，扩充 `ai-config-store.test.ts`、`deepseek-translator.test.ts`、`settings-page.test.tsx`、`dexie-reading-store.test.ts`）。
  - `playwright test`：Chrome / Edge / Mobile Chrome 共 22 项通过、2 项按平台跳过、0 失败（新增正文键盘编辑 + 高亮重映射持久化 + 取消选区工具栏自动收起 E2E 用例）。
  - `vite build --mode web`、`vite build --mode android`、`cap sync android` 与 Gradle `assembleDebug` 全部成功。
  - APK 证据：`article-reading-v1.1.0-android.apk` 大小 4,557,738 字节，SHA-256 `E001ABFEF1E79E2B290AB82EBDE7EF6465888FBA899D1EADB95F6BABDD69C86A`；`aapt2` 确认 `com.tiko.articlereading`、`versionCode 5 / versionName 1.1.0`、`minSdkVersion 24`、`targetSdkVersion 36`；`apksigner` 确认 APK Signature Scheme v2 签名有效；解压全量扫描 455 个内部文件确认 0 密钥、0 个人账户硬编码，并包含 `ReaderCapacitorWebView`、`SelectionMenuPlugin`、`inference/go/openai/v1` 与“编辑正文”功能。
- 人工/设备验收边界：当前工作环境无连接 Android 平板/手机真机，Android 原生 ActionMode 隐藏在各 OEM 定制 ROM 上的视觉表现及真实 OpenCode Go API Key 连通性需由项目所有者安装 `v1.1.0` APK 后在设备实测确认。
- 结论：通过。

## 2026-12-27：v1.0.0 Android APK 交付、跨平台自编译与开源主页展示验收

- 范围：`android/gradle.properties`、`android/app/build.gradle`、`android/gradlew`、`.gitattributes`、`package.json`、`scripts/build-android-apk.mjs`、`README.md`、`docs/assets/preview-*.png` 及 GitHub Release `v1.0.0` 资产与仓库元数据。
- 自动测试与安全证据：
  - `node scripts/check-secrets.mjs --include-dist`：通过，0 密钥 0 个人同步文件。
  - `tsc -b`：0 错误；`vitest run`：25 个测试套件，225/225 项全部通过；`vite build --mode web` 与 `vite build --mode android` 全部成功。
  - APK 证据：`article-reading-v1.0.0-android.apk` 大小 4,556,906 字节，SHA-256 `EC6E59F777FE33B5C6479071D7DA45AD5E237451D70F3C3EC76DC1CDC5CBF6CE`；`aapt2` 确认 `com.tiko.articlereading`、`versionCode 4 / versionName 1.0.0`、`minSdkVersion 24`、`targetSdkVersion 36`；`apksigner` 确认 APK Signature Scheme v2 签名有效；解压全量扫描 455 个内部文件确认 0 密钥、0 个人账户硬编码且包含最新 YouTube/Vimeo/OpenCode/GitHub 同步构建产物。
  - 界面预览图证据：6 张截图（`docs/assets/preview-*.png`）均使用纯合成示例英文/中文文本截取并逐张视觉核查，无私人数据与截断瑕疵。
- 遗留项：Android 实机覆盖安装与系统打印验收仍待在真实设备执行。
- 结论：通过。

## 2026-12-27：自定义 GitHub 同步仓库地址与历史记录清空验收

- 范围：`parseGithubRepoAddress`、`GithubSyncService.clearConfig`、`DataPage` 仓库网址解析与引导、清除 `data/article-reading-sync.json` 与孤儿分支历史重置。
- 自动测试与安全证据：
  - `node scripts/check-secrets.mjs --include-dist`：通过，0 密钥 0 个人同步文件。
  - `tsc -b` 与 `tsc -p tsconfig.app.json --noEmit --noUnusedLocals`：0 错误。
  - `vitest run`：25 个测试套件，225/225 项全部通过。
  - `playwright test`：Chrome / Edge / Mobile Chrome 共 19 项通过、2 项按环境跳过。
  - `vite build --mode web`、`vite build --mode android` 与 `cap sync android`：全部成功。
- 结论：通过。

## 2026-12-27：开源规范化与多服务商 OpenAI 兼容 AI 配置验收

- 范围：`AiConfigStore`、`DeepSeekTranslator` 多服务商兼容与降级、`SettingsPage` 服务商切换与测试连接、`GithubSyncService` 去个人化、`scripts/check-secrets.mjs`、MIT `LICENSE` / `CONTRIBUTING.md` / `SECURITY.md` / `.github/*`。
- 对应决策：ADR-034。
- 自动测试与安全证据：
  - 全 Git 历史所有 commit/blob 密钥扫描：**0 命中**。
  - `node scripts/check-secrets.mjs`（含注入金丝雀密钥环境变量后的 Web/Android `--include-dist` 扫描）：**全部通过，0 泄露**。
  - `tsc -b` 与 `tsc -p tsconfig.app.json --noEmit --noUnusedLocals`：0 错误。
  - `vitest run`：25 个测试套件，215/215 项全部通过（新增 `ai-config-store.test.ts`，扩充 `deepseek-translator.test.ts`、`settings-page.test.tsx`、`github-sync.test.ts`）。
  - `playwright test`：Chrome / Edge / Mobile Chrome 共 19 项通过、2 项按环境跳过。
  - `vite build --mode web`、`vite build --mode android` 与 `cap sync android`：全部成功。
- 遗留提示：公开仓库前，请项目所有者评估是否将个人历史同步文件 `data/article-reading-sync.json` 迁移至私有仓库并清理公开历史。
- 结论：通过。

## 2026-12-27：YouTube 与 Vimeo 视频文稿抓取及中英文纠错验收

- 范围：`youtube.ts`、`vimeo.ts`、`cues.ts`、`HttpPageFetcher`（POST/GET 白名单代理与 CapacitorHttp）、`correction.ts` 中英文 diff、`NewArticlePage` 与测试套件。
- 对应决策：ADR-033。
- 自动测试证据：
  - `tsc -b` 与 `tsc -p tsconfig.app.json --noEmit --noUnusedLocals`：0 错误。
  - `vitest run`：24 个测试套件，206/206 项全部通过（新增 `youtube-vimeo-transcripts.test.ts`，扩充 `page-fetcher.test.ts` 与 `new-article-page.test.tsx`）。
  - `playwright test`：Chrome / Edge / Mobile Chrome 共 19 项通过、2 项按环境跳过（新增 YouTube ASR 自动字幕抓取 + AI 纠错保存阅读闭环用例）。
- 实测证据：
  - 通过本机 Vite 白名单代理实测 `https://www.youtube.com/watch?v=aircAruvnKk`（3Blue1Brown，44 段）、`https://youtu.be/arj7oStGLkU`（Tim Urban TED，44 段，清除 30 处音效标注）与 `https://vimeo.com/76979871`（Vimeo，2 段），均抓取并整理成功。
- 结论：通过。

## 2026-12-27：视频文稿抓取整理、双端本机密钥安全隔离与项目精简验收

- 范围：`modules/transcripts`、`integrations/http/page-fetcher.ts`、`DeepSeekTranslator.correctTranscript`、`NewArticlePage` 视频导入流程、`DeepSeekKeyStore`/`SettingsPage` 双端本机配置及项目清理。
- 对应决策：ADR-032。
- 自动测试证据：
  - `tsc -b` 与 `tsc -p tsconfig.app.json --noEmit --noUnusedLocals`：0 错误。
  - `vitest run`：23 个测试套件，175/175 项全部通过（新增 `transcripts.test.ts`、`transcript-import.test.ts`、`page-fetcher.test.ts`，扩充 `new-article-page.test.tsx`、`deepseek-translator.test.ts`、`deepseek-key-store.test.ts`、`settings-page.test.tsx`）。
  - `playwright test`：Chrome / Edge / Mobile Chrome 共 16 项通过、2 项按环境跳过（含 TED 文稿抓取 + AI 纠错 + 本地设置密钥保存阅读全闭环）。
- 实测与安全证据：
  - 实测通过本机 Vite `/__proxy/ted` 抓取 `https://www.ted.com/talks/jennifer_hu_can_ai_show_us_how_language_works_nov_2026`，返回 HTTP 200（281,172 字节），提取 24 段原文并本地清理为 19 段正文（移除 5 处 `(Laughter)`）。
  - 注入金丝雀环境变量执行 `vite build --mode web`、`vite build --mode android` 及 `cap sync android`，扫描 `dist/` 与 `android/app/src/main/assets/public/` 密钥命中数均为 0。
  - 扫描全部 Git 追踪文件，未包含真实 API 密钥或 GitHub Token。
- 结论：通过。

## 2026-10-18：文章高亮一键批量加入生词本与合并单次提示词验收

- 范围：`ArticleReaderPage` 侧栏批量入库选项、`DeepSeekTranslator.explainWords` 批量接口、单元测试与构建验证。
- 对应决策与需求：ADR-031、M9、M6。
- 自动测试证据：
  - `tsc -b`：0 错误。
  - `vitest run`：20 个测试套件，127/127 项全量通过（含 `article-reader-batch-vocab.test.tsx` 与 `deepseek-translator.test.ts` 新增批量测试）。
  - `playwright test`：13 项通过、2 项按环境跳过（耗时 19.5s）。
- 构建证据：
  - `vite build`：Web 生产包构建成功（1.20s）。
  - `vite build --mode android`：Android 生产包构建成功（340ms）。
  - `cap sync android`：Capacitor 资产同步成功（0.237s）。
- 功能核验结论：
  1. 高亮侧栏提供“全部加入生词本”实体按钮，支持无障碍属性与加载状态。
  2. 已具备批注的词汇直接入库，零 Token 消耗；未具备释义的词汇合并至【单次 Prompt】一次性向大模型请求，极大节省 Token 与往返耗时。
  3. 生词成功存入生词库并记录打卡，释义同步回写至高亮实体批注。
- 结论：通过。

## 2026-09-05：最终浏览器回归

- 测试服务器显式清空 `ARTICLE_READING_DEEPSEEK_API_KEY` 和 `VITE_DEEPSEEK_API_KEY` 后执行完整 Playwright。
- Chrome、Edge 与移动 Chrome 共 13 项通过、2 项按环境跳过；移动剪贴板历史保存、刷新恢复、导航及设置页状态检查通过。
- 结论：桌面环境变量是否存在不会再导致移动核心流程用例误报；Android 设备验收仍待执行。

## 2026-09-04：main 与 feature 功能整合及平台密钥边界修复

- 范围：`feature/translate` 与 `main` 的功能并集、FR-30 平台密钥配置、Android 构建稳定性。
- 对应需求：FR-30、FR-31–FR-34、M6-T03、M7-T05、M8-T04。
- 自动测试证据：`pnpm typecheck` 通过；14 个测试文件、76/76 项通过；Playwright 13 项通过、2 项按环境跳过；假的桌面环境变量进入 Web bundle；同一值在 Android bundle 和 APK 中未命中。
- 构建证据：`pnpm build` 与 `pnpm build:android` 的 TypeScript/Vite 构建通过；Capacitor Android 资源同步完成；Gradle 8.14.3 使用 JDK 21 执行 `assembleDebug` 成功。
- APK 证据：`output/apk/article-reading-1.2-debug.apk` 为 4,512,130 字节，SHA-256 `CBAFA354260D013E20FA245377CD82774DEA479ACFEF62302208FE84415005F9`；扫描当前进程/用户/机器中已配置的 `VITE_DEEPSEEK_API_KEY` 以及测试 key，APK 均未包含对应值。
- 平台行为：电脑设置页只显示环境变量配置状态；Android 设置页保留手填、替换和删除，原生 Keystore 逻辑未改变。
- 未通过项：没有 Android 实机或模拟器，因此 Keystore 实际读写、系统打印保存和覆盖安装仍待设备检查。
- 结论：功能整合、平台密钥边界和 APK 构建通过；M6/M7/M8 设备相关验收保持“进行中”。

## 2026-08-12：Android AR 图标修正与 1.2 APK 阶段验收

- 范围：项目所有者对图标含义的更正、M7-T08、ADR-018、P-007 和新版可覆盖安装 APK。
- 自动测试证据：15 张 mdpi–xxxhdpi 普通、圆形和自适应前景 PNG 的尺寸与角像素检查通过；432×432 `AR` 前景左右边距均为 104 px；14 个 Vitest 文件、74/74 项通过；`pnpm android:sync` 和 Gradle `assembleDebug` 通过。
- APK 证据：`output/apk/article-reading-1.2-debug.apk` 为 4,804,132 字节，SHA-256 `F063AACB66274C233E629A54B113E8D37406399AB6E196B869283B9297D3FDFC`；AAPT 确认 versionCode 3 / versionName 1.2，zipalign 和 APK Signature Scheme v2 验证通过，APK 内 15 张图标与工程资源哈希逐项一致，旧密钥扫描未发现。
- 数据兼容证据：应用 ID、调试签名、IndexedDB 数据结构和清库逻辑均未改变；版本递增支持直接覆盖安装。业务代码未因本轮图标修正变化。
- 未通过项：当前无 ADB 设备或 AVD，尚未观察不同 Android 启动器遮罩下的图标实际显示，也未执行覆盖安装后的数据复核。
- 结论：图标资源与 APK 构建阶段通过；M7 总体验收保持“进行中”，等待设备审核。

## 2026-08-12：Android 剪贴板历史、本地存储和 1.1 APK 阶段验收

- 范围：P-006、FR-01、C-02、C-04、M7-T03、M7-T07–M7-T08。
- 自动测试证据：`pnpm typecheck` 通过；14 个测试文件、74/74 项通过；Playwright 13 项通过、2 项按环境跳过，移动 Chrome 通过 `insertFromPaste` 输入路径保存并刷新恢复；`pnpm build` 和 `pnpm android:sync` 通过。
- APK 证据：`output/apk/article-reading-1.1-debug.apk` 为 4,611,331 字节，SHA-256 `DC12C414CA6D7A0A5956C90B27ED05D552F1C171B88C83FCF03068B62BE48AAD`；AAPT 确认 versionCode 2 / versionName 1.1，zipalign 和 APK Signature Scheme v2 验证通过。
- 图标证据：项目所有者提供的 AR 原图经正方形补边后生成 mdpi–xxxhdpi 的普通、圆形和自适应前景图标；尺寸检查、APK 资源清单和 432×432 人工预览通过。
- 本地数据证据：Dexie/IndexedDB 集成测试与移动 Chrome 保存后刷新恢复通过；App ID 未变且无清库逻辑，覆盖升级设计为保留本地数据。系统云备份关闭，卸载或清除应用数据仍会删除数据。
- 未通过项：无 ADB 设备或 AVD，尚未实机确认剪贴板历史事件、App 进程重启和覆盖安装后的数据保留。
- 结论：代码、WebView 等价自动化和 APK 构建阶段通过；M7 总体验收保持“进行中”，P-006 等待实机确认后关闭。

## 2026-08-12：M8 桌面 PDF 版式修订验收

- 范围：项目所有者提出的桌面 PDF 六项修改；Android 粘贴问题仅登记，不纳入本轮实现。
- 对应需求：FR-31–FR-33、M8-T01–M8-T02、ADR-016。
- 自动测试证据：`pnpm typecheck` 通过；13 个测试文件、72/72 项通过；Playwright 全项目 13 项通过、2 项按环境跳过；`pnpm build` 通过。
- 人工检查证据：A4 两页、142,194 字节审核样例经 Poppler 渲染后逐页检查；标题、正文、高亮和五条批注无截断、重叠或乱码。Chrome 分别开启与关闭自动页眉页脚生成 PDF，两页渲染 PNG 逐页 SHA-256 一致。
- 未通过项：项目所有者尚未审核版式；Android 剪贴板历史格式问题与 Android 系统打印仍待后续设备检查。
- 已接受风险：生产构建的包体积提示继续按 ADR-010 作为非阻塞风险接受。
- 结论：桌面 PDF 代码与版面验证通过，等待项目所有者审核；M8 总体仍保持“进行中”。

## 2026-08-12：M8 PDF 阅读副本阶段验收

- 范围：FR-31–FR-34、M8-T01–M8-T05 的首版实现。
- 自动证据：类型检查通过；13 个测试文件、71/71 项通过；Playwright 全项目 13 项通过、2 项按环境跳过，PDF 场景在 Chrome、Edge 和移动 Chrome 均确认正文高亮编号、批注和 AI 翻译内容；生产构建、Android 资源同步和包含原生打印桥接的 Debug APK 构建通过。
- PDF 证据（首版历史记录）：`output/pdf/reading-copy-with-notes-sample.pdf` 当时为 A4 两页、340,508 字节；该版含来源的布局已由后续“桌面 PDF 版式修订验收”替代。
- 安全证据：失效高亮模型测试确认不在正文伪造位置，其选中文字、原因和批注仍被保留；PDF 页面使用已校验 Tiptap JSON 和 React 文本转义。
- 未通过项：尚未在 Android 实机或模拟器中打开系统打印界面、选择“保存为 PDF”并用外部阅读器打开。
- 结论：M8 Web 与 PDF 版面阶段通过，总体验收保持“进行中”。

## 2026-08-08：AI 密钥安全改造阶段验收

- 范围：FR-30、M6-T03 的密钥配置与 Android APK 安全边界。
- 自动证据：类型检查通过；11 个测试文件、69/69 项通过；Web 与 APK 精确扫描均未发现电脑中的旧密钥；APK 构建、对齐和调试签名通过。
- 浏览器证据：桌面 Chrome、Edge 和移动 Chrome 共 10 项通过、2 项按环境跳过；移动端可进入设置页且无横向溢出。
- 未通过项：尚无 Android 设备证据，未验证 Keystore 保存、重启读取、删除和真实翻译；旧密钥尚待项目所有者在 DeepSeek 控制台作废。
- 结论：代码与构建阶段通过，M6/M7 总体验收继续保持“进行中”。

## 2026-07-30：M0–M5 与 MVP 最终验收

- 范围：`milestones.md` 定义的 M0–M5，以及 `acceptance-criteria.md` 中的 MVP 总验收。
- 对应需求：FR-01–FR-28、NFR-01–NFR-08。

### 里程碑证据

| 里程碑 | 自动测试证据 | 人工或浏览器证据 | 结论 |
| --- | --- | --- | --- |
| M0 | Markdown 相对链接检查 | 独立读者检查、目录与状态核对 | 通过 |
| M1 | `pnpm typecheck`、`pnpm test`、`pnpm build` | in-app Chromium 应用外壳与布局检查 | 通过 |
| M2 | 文章清洗、元数据、搜索排序和 Dexie 测试 | 中英文文章 Chrome/Edge 自动导入演示 | 通过 |
| M3 | 分类、区间、锚点和仓储一致性测试 | 三类高亮、纠正、刷新恢复和失效高亮自动演示 | 通过 |
| M4 | 分组、排序和筛选测试 | 全局查看、返回原文、目标强调和失效停止定位自动演示 | 通过 |
| M5 | 备份校验、事务回滚、58 项 Vitest 和构建 | Chrome/Edge 共 6 项 Playwright 场景、截图对照与 in-app Chromium 补充检查 | 通过 |

### MVP 完整闭环

一篇中文和一篇英文样例已经完成：

```text
粘贴 → 保存 → 搜索 → 阅读 → 三类高亮 → 纠正分类
→ 刷新恢复 → 全局查看 → 返回原文 → 导出 → 导入恢复
```

Playwright 在本机实际 Chrome 与 Edge browser channel 各运行三个场景，共 6/6 通过，耗时 11.0 秒。Chrome、Edge 最终截图由主任务人工逐图对照一致；该证据不记为真人在两个可见 GUI 浏览器中逐步操作。

in-app Chromium 补充检查了安全清洗、正文只读、弹窗 Escape 与焦点返回、布局和控制台，未发现应用错误。完整端到端流程断言没有应用本机来源以外的 HTTP(S) 请求。

### 未通过项

无。没有观察到数据丢失、错误定位、危险 HTML 执行或导入失败后数据变化。

### 已接受风险

`pnpm build` 成功处理 108 个模块；`supported-app` 分包为 605.87 kB，gzip 后 194.17 kB，触发 Vite 的 `>500 kB` 提示。当前本机使用和性能验收均通过，因此作为 MVP 非阻塞风险接受，见 `ADR-010`、`P-002`。

### 最终结论

- M0–M5：全部通过。
- MVP：通过。
- 控制决定：当前“规划 → 执行 → 控制”循环关闭。
- 后续边界：不自动初始化 Git，不创建 Issue、PR、CI，不部署；下一阶段由项目所有者另行规划。
- 决定依据：已确认的验收标准与 2026-07-30 实际测试、浏览器和评审证据。

## 验收记录格式

```markdown
## YYYY-MM-DD：<任务或里程碑>

- 范围：
- 对应需求：
- 自动测试证据：
- 人工检查证据：
- 未通过项：
- 已接受风险：
- 结论：通过 / 返工 / 调整规划
- 决定人：
```

## MVP 验收约束

- 必须完成 `acceptance-criteria.md` 中的完整中英文演示。
- 数据丢失、错误定位、危险 HTML 执行或导入失败后数据变化均直接判定返工。
- 不以计划、代码存在或单一测试通过替代完整证据。
- MVP 通过后才可以规划 Git、Issue、PR、CI、部署和长期试用。
