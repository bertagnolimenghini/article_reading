# 测试记录

本文件只追加实际执行结果，不把计划写成通过。

## 当前汇总

- 更新时间：2026-09-05
- 结论：功能并集、电脑端环境变量密钥、Android 空密钥构建、PDF 阅读副本与 1.2 Debug APK 构建通过；等待旧密钥作废和 Android 设备检查

| 检查 | 当前状态 | 说明 |
| --- | --- | --- |
| 依赖安装 | 通过 | 锁文件和依赖树存在，`P-001` 已关闭 |
| `pnpm typecheck` | 通过 | 严格 TypeScript 全量检查无错误 |
| `pnpm test` | 通过 | 14 个文件、76/76 项；覆盖电脑环境变量密钥、Android 设置页、剪贴板历史输入和 PDF 阅读副本模型/页面 |
| `pnpm build` | 通过 | `web` 模式 128 modules；假的桌面环境变量进入 Web bundle |
| `pnpm build:android` | 通过 | `android` 模式 128 modules；强制忽略电脑端环境变量 |
| Playwright | 通过 | 清空测试密钥变量后，桌面 Chrome、Edge 与 360px 移动 Chrome 共 13 项通过、2 项按环境跳过 |
| Chrome 浏览器证据 | 通过 | 自动演示及最终截图人工对照 |
| Edge 浏览器证据 | 通过 | 自动演示及最终截图人工对照 |
| in-app Chromium 检查 | 通过 | 安全、只读、焦点、布局与控制台 |
| MVP 演示 | 通过 | 中文、英文样例完成核心闭环 |
| Android Debug APK | 通过 | 1.2 / versionCode 3 构建成功；交付 APK 4,512,130 字节，包含新版 AR 图标和 PDF 原生打印桥接 |
| APK 密钥扫描 | 通过 | 测试 key、当前环境中的 `VITE_DEEPSEEK_API_KEY` 及其值均未进入 APK |
| Android 设备安装 | 待执行 | 尚未验证 Android Keystore 保存、重启读取和实际翻译 |
| PDF 阅读副本 | Web 通过 | A4 两页正文优先版式已逐页检查；浏览器页眉页脚开启/关闭时渲染一致；Android 系统打印实际保存待设备验收 |

## 2026-09-05：E2E 环境隔离回归

- 发现并修正移动剪贴板历史用例对“未配置”状态的硬编码；电脑已有环境变量时，设置页显示“已配置”是正确行为。
- 测试服务器显式清空 `ARTICLE_READING_DEEPSEEK_API_KEY` 和 `VITE_DEEPSEEK_API_KEY` 后执行完整 Playwright：13 项通过、2 项按环境跳过。
- 该用例改为断言设置页密钥状态可见，不依赖执行机器是否配置桌面密钥。

## 2026-09-04：功能并集、平台密钥构建与 Android APK 回归

- 环境：Windows、Node.js 24、pnpm 11.19、Vite 8.1.5、Android Studio JDK 21、Gradle 8.14.3、Android SDK 36。
- 分支：在 `feature/translate` 上快进合并 `main`；`main` 指针未修改。
- 结论：电脑端环境变量、Android 手填密钥、PDF 导出、高亮批注/翻译和移动端功能并集通过代码与构建验证；设备行为待确认。

| 检查 | 结果 | 摘要 |
| --- | --- | --- |
| `pnpm typecheck` | 通过 | 严格 TypeScript 全量检查无错误 |
| `pnpm test -- --run` | 通过 | 14 个测试文件、76/76 项 |
| Web 环境变量构建 | 通过 | `desktop-test-key` 进入 web bundle，证明电脑端读取环境变量 |
| Android 环境变量隔离 | 通过 | 使用同一 `desktop-test-key` 构建 `--mode android`，dist 未命中 |
| Capacitor Android 同步 | 通过 | Android 专用构建资源同步完成；未调用普通 Web 构建 |
| `gradlew.bat assembleDebug` | 通过 | 修正 wrapper 空 `CLASSPATH` 后，JDK 21/SDK 36 构建成功 |
| APK 扫描 | 通过 | `desktop-test-key` 与当前配置的旧 `VITE_DEEPSEEK_API_KEY` 均未在 APK 中出现 |

### APK

- 文件：`output/apk/article-reading-1.2-debug.apk`。
- 大小：4,512,130 字节。
- SHA-256：`CBAFA354260D013E20FA245377CD82774DEA479ACFEF62302208FE84415005F9`。
- 设备实测：无 Android 设备或 AVD，Keystore 读写、系统打印保存、覆盖安装和进程重启仍待人工检查。

## 2026-08-12：黑底白色 AR 图标修正与 1.2 APK

- 环境：Windows、Node.js 24、pnpm 11、Temurin Java 21、Android SDK/Build-Tools 36。
- 结论：图标设计修正、资源检查、Web 回归、Android 同步与 APK 构建校验通过；启动器实际遮罩观感待 Android 设备复核。

### 命令与证据

| 检查 | 结果 | 摘要 |
| --- | --- | --- |
| 图标像素与尺寸脚本 | 通过 | 15 张 PNG 覆盖 mdpi–xxxhdpi；普通图标四角为不透明 `#111111`，圆形及自适应前景四角透明 |
| 432×432 前景边界检查 | 通过 | `AR` 像素边界为 `104,164–327,266`，左右各 104 px，上下为 164/165 px |
| `pnpm test` | 通过 | 14 个测试文件、74/74 项 |
| `pnpm android:sync` | 通过 | TypeScript 与 Vite 构建成功，处理 128 个模块；Web 资源和插件同步完成 |
| `gradlew.bat assembleDebug` | 通过 | 图标兜底资源同步后的最终构建为 154 项任务中 10 项执行、144 项复用，`BUILD SUCCESSFUL` |
| AAPT | 通过 | 包名 `com.tiko.articlereading`，versionCode 3、versionName 1.2，自适应图标被声明为应用图标 |
| APK 图标哈希 | 通过 | APK 内 15 张 launcher PNG 与工程内对应文件 SHA-256 逐项一致 |
| `zipalign` / `apksigner` | 通过 | 对齐验证成功，APK Signature Scheme v2 调试签名有效 |
| APK 旧密钥扫描 | 通过 | APK 内 8 个 JavaScript 资源未发现电脑中的旧 DeepSeek 密钥 |

### APK

- 文件：`output/apk/article-reading-1.2-debug.apk`。
- 大小：4,804,132 字节。
- SHA-256：`F063AACB66274C233E629A54B113E8D37406399AB6E196B869283B9297D3FDFC`。
- 应用 ID 和调试签名不变；直接覆盖安装时不主动清理 WebView IndexedDB。错误图标的 1.1 审核副本已移除。
- 本轮只修改图标资源、版本和记录，没有改动剪贴板、本地存储、PDF 或业务逻辑；Android 实机验收仍按原清单执行。

## 2026-08-12：Android 剪贴板历史、本地存储与 1.1 APK

- 环境：Windows、Node.js 24、pnpm 11、Chrome/Edge/移动 Chrome、Temurin Java 21、Android SDK/Build-Tools 36。
- 结论：代码、自动化、图标资源、Android 同步和 APK 构建通过；当前没有 ADB 设备或 AVD，实机覆盖安装、剪贴板历史和进程重启仍待确认。

### 命令与证据

| 检查 | 结果 | 摘要 |
| --- | --- | --- |
| `pnpm typecheck` | 通过 | 严格 TypeScript 全量检查无错误 |
| `pnpm test` | 通过 | 14 个测试文件、74/74 项；新增纯文本和带格式 `input` 导入路径 |
| `pnpm build` | 通过 | Vite 处理 128 个模块；包体积提示仍按 ADR-010 接受 |
| `pnpm test:e2e` | 通过 | 13 项通过、2 项按环境跳过；移动 Chrome 使用 `insertFromPaste` 完成预览、保存、刷新恢复和导航 |
| `pnpm android:sync` | 通过 | 最新 Web 资源和两个 Capacitor 插件同步进入 Android 工程 |
| `gradlew.bat assembleDebug` | 通过 | 154 项任务中 39 项执行、115 项复用，`BUILD SUCCESSFUL` |
| AAPT / 图标资源检查 | 通过 | 包名 `com.tiko.articlereading`，versionCode 2、versionName 1.1；15 张 launcher PNG 尺寸覆盖 mdpi–xxxhdpi，自适应图标进入 APK |
| `zipalign -c -P 16 -v 4` | 通过 | `Verification successful` |
| `apksigner verify --verbose --print-certs` | 通过 | APK Signature Scheme v2 调试签名有效 |
| APK 旧密钥扫描 | 通过 | 当前环境存在旧变量时扫描 APK 内 JavaScript，未发现旧 DeepSeek 密钥 |

### APK

- 文件：`output/apk/article-reading-1.1-debug.apk`。
- 大小：4,611,331 字节。
- SHA-256：`DC12C414CA6D7A0A5956C90B27ED05D552F1C171B88C83FCF03068B62BE48AAD`。
- 包名保持 `com.tiko.articlereading`，版本由 1.0 / versionCode 1 提升到 1.1 / versionCode 2；使用同一调试签名直接覆盖安装时不会主动清理 WebView IndexedDB。

### 图标与本地数据

- 图标原图和 432×432 补边版位于 `assets/android/`；人工预览确认米白底、黑色圆角方块和白色 `AR` 与用户提供图片一致。
- mdpi–xxxhdpi 的普通、圆形和自适应前景 PNG 尺寸均已读取检查，APK 内包含对应资源。
- 文章、高亮、批注和设置继续由 Dexie 写入 App 私有 IndexedDB；集成测试及移动 Chrome 保存后刷新恢复通过。
- `android:allowBackup="false"` 保持不变，避免系统云备份私人文章；这不影响 App 正常关闭、重启或覆盖升级时的本地数据保留。

### 尚未自动证明

- `adb devices` 无设备，`emulator -list-avds` 无 AVD，因此尚未在真实 Android WebView 中确认键盘剪贴板历史 MIME/事件、本地数据跨进程重启及覆盖安装。

## 2026-08-12：M8 桌面 PDF 正文优先版式

- 环境：Windows、Node.js 24、pnpm 11、Chrome headless PDF、Poppler。
- 结论：桌面 PDF 版式修订通过，等待项目所有者审核；Android 粘贴和系统打印本轮未修改。

### 命令与证据

| 检查 | 结果 | 摘要 |
| --- | --- | --- |
| `pnpm typecheck` | 通过 | 严格 TypeScript 全量检查无错误 |
| `pnpm test` | 通过 | 13 个测试文件、72/72 项；新增同名正文标题去重和打印文档排除项断言 |
| `pnpm build` | 通过 | Vite 处理 128 个模块；包体积提示仍按 ADR-010 接受 |
| `pnpm test:e2e` | 通过 | 13 项通过、2 项按环境跳过；Chrome、Edge、移动 Chrome 均确认 PDF 文档中不存在应用标识、元数据、来源和栏目标题 |
| `pdfinfo` / `pdftoppm` | 通过 | 审核样例为 A4 两页、142,194 字节；两页逐页检查无截断、重叠或乱码 |
| 浏览器页眉页脚对照 | 通过 | 同一页面分别以 `displayHeaderFooter: true/false` 输出并以 100 DPI 渲染，两页 PNG 的 SHA-256 分别逐页一致 |

### PDF 视觉检查

- 第 1 页直接显示长英文标题、正文、高亮编号和首条批注；没有应用标识、文章元数据、来源 URL、浏览器日期或页面标题。
- 第 2 页直接继续第 2–5 条批注；没有批注栏目标题、说明文字、产品落款或本地页面 URL。
- 批注条目取消“批注”标签，缩小编号、类型、引用和正文间距；全部中文批注与 AI 翻译换行清晰可读。
- 标题去重逻辑只在正文首个非空节点是同名标题时生效；其他文章仍在正文前补充一个标题。

## 2026-08-12：M8 PDF 阅读副本

- 环境：Windows、Node.js 24、pnpm 11、Chrome headless PDF、Poppler、Temurin Java 21、Android SDK Platform 36。
- 结论：Web 预览、浏览器 PDF、完整批注、Android 原生编译和 Debug APK 构建通过；Android 系统打印实际保存待设备验收。

### 命令与证据

| 检查 | 结果 | 摘要 |
| --- | --- | --- |
| `pnpm typecheck` | 通过 | 严格 TypeScript 全量检查无错误 |
| `node node_modules/vitest/vitest.mjs run` | 通过 | 13 个测试文件、71/71 项；新增有效/失效高亮与完整批注覆盖 |
| `pnpm build` | 通过 | Vite 处理 128 个模块；包体积提示仍按 ADR-010 接受 |
| Playwright 全项目 | 通过 | 13 项通过、2 项按环境跳过；PDF 场景在 Chrome、Edge、移动 Chrome 均验证正文高亮、编号、完整批注和已追加 AI 翻译 |
| `pnpm android:sync` | 通过 | Web 资源和原生插件同步到 Android 工程 |
| `gradlew.bat assembleDebug` | 通过 | 154 项任务中 30 项执行、124 项复用，`BUILD SUCCESSFUL`，耗时 12 秒 |
| `pdfinfo` / `pdftoppm` | 通过 | 示例为 A4 两页；渲染两张 PNG 后逐页人工检查 |

### PDF 视觉检查

- 文件：`output/pdf/reading-copy-with-notes-sample.pdf`，340,508 字节。
- 第 1 页：标题、来源、语言、三类高亮底色、连续编号和中英文正文清晰，无导航或操作按钮进入打印结果。
- 第 2 页：三条高亮按编号排列；个人批注、换行和 AI 翻译全部显示；长中文批注没有截断、重叠或乱码。
- 失效高亮的“不猜测定位但保留批注”由模型单元测试覆盖。

### Android 构建

- 当前 APK：`android/app/build/outputs/apk/debug/app-debug.apk`，4,799,274 字节。
- SHA-256：`9E15390ACE535B09313152AD647D560466D2F3297B4B267B83104EE7FF8B531E`。
- 首次 Gradle 调用未设置 SDK 路径而失败；仅在当前进程补充 `JAVA_HOME` 与 `ANDROID_HOME` 后重跑成功，没有写入机器或项目的持久环境配置。
- 尚未自动证明：Android 系统打印界面实际选择“保存为 PDF”、保存后的文件可由外部阅读器打开。

## 2026-08-08：AI 密钥运行时配置与安全新版 APK

- 环境：Windows、Node.js 24、pnpm 11、Android Studio 2026.1、Temurin Java 21.0.12、Android SDK Platform 36。
- 结论：代码、自动测试、Web 构建、APK 构建和旧密钥扫描通过；Android Keystore 真机行为与旧密钥作废待完成。

### 命令与证据

| 检查 | 结果 | 摘要 |
| --- | --- | --- |
| `pnpm typecheck` | 通过 | 严格 TypeScript 全量检查无错误 |
| `pnpm test` | 通过 | 11 个测试文件、69/69 项通过 |
| `pnpm build` | 通过 | Vite 处理 122 个模块；系统旧密钥仍存在时构建，产物扫描未发现该密钥 |
| `pnpm test:e2e` | 通过 | 显式复用本地 Vite 服务，桌面 Chrome、Edge 与移动 Chrome 共 10 项通过、2 项按环境跳过，23.4 秒 |
| `pnpm android:apk` | 通过 | Gradle `BUILD SUCCESSFUL`，154 项任务中 30 项执行、124 项复用缓存 |
| APK 安全扫描 | 通过 | 8 个打包 JavaScript 资源未发现旧密钥；`DeepSeekKeyPlugin` 类存在于 DEX |
| APK 文件校验 | 通过 | `zipalign` 与 `apksigner` 通过；APK Signature Scheme v2 调试签名 |

### APK

- 路径：`android/app/build/outputs/apk/debug/app-debug.apk`。
- 大小：4,796,639 字节（4.57 MB）。
- SHA-256：`8833D776A25C8C12D0AB2892FB8FBB472220C7364A2CFC1BC4FAD13A9CDB9AA1`。
- 旧版 4.35 MB APK 已被覆盖；旧 APK 如已复制到其他位置，必须停止使用和分发。

### 尚未自动证明

- 当前没有 Android 实机或 AVD，无法执行 Keystore 写入、关闭重启读取、删除密钥和真实 DeepSeek 翻译。
- 旧密钥的厂商侧作废需要项目所有者在 DeepSeek 控制台完成，见 `P-005`。

## 2026-08-07：M7 Android App 与本地存储

- 环境：Windows、Node.js 24、pnpm 11、Android Studio 2026.1、Temurin Java 21.0.12、Android SDK Platform 36；Playwright 使用本机 Chrome、Edge channel 和 360×800 移动 Chrome 触控视口。
- 结论：Web/触控自动化、Capacitor Android 工程、资源同步与 Debug APK 构建通过；等待 Android 设备安装检查。

### 命令结果

| 命令 | 结果 | 摘要 |
| --- | --- | --- |
| `pnpm test` | 通过 | 9 个测试文件、63/63 项通过 |
| `pnpm build` | 通过 | TypeScript 检查通过；Vite 处理 119 个模块 |
| `pnpm android:sync` | 通过 | Web 资源复制到 Android 工程；识别 Filesystem、Share 两个原生插件 |
| `gradlew.bat assembleDebug --refresh-dependencies` | 通过 | Gradle 154 项任务执行完成，`BUILD SUCCESSFUL`，耗时 14 分 31 秒 |
| Playwright 全项目 | 通过 | 10 项通过、2 项桌面环境不适用的手机专用场景跳过，耗时 20.3 秒 |

### 移动端覆盖

- 360 CSS 像素宽度下，文章库、导入、阅读、高亮总览与备份页面没有页面级横向滚动。
- 手机端使用底部主导航，输入、保存、打开文章和备份入口可由触控视口完成。
- 手机视口保存文章后刷新，文章仍从 IndexedDB 读取；返回文章库后记录仍存在。
- 原有完整中英文闭环、失效高亮和 20,000 字符/100 条高亮场景也在移动 Chrome 项目中通过。
- Android 原生导出测试确认备份先写入临时文件，再调用系统分享/保存界面。

### 失败与修复

- 首轮完整回归发现全局高亮页的旧测试选择器仍假设链接本身包含选中文字；M6 组件已经把文字与链接拆为同一列表项内的兄弟元素。页面数据和链接均存在，修正测试为先按列表项文本定位、再查找原文链接。
- 修正后桌面 Chrome、Edge 和移动 Chrome 的完整闭环均通过，没有观察到应用行为回退。
- Playwright 在 Windows 上自行启动测试服务器时，测试完成后的服务器回收没有及时退出；改为显式启动并复用同一测试服务器后，测试进程正常结束。此问题不影响应用运行或断言结果。

### 构建记录

- `supported-app` JavaScript 分包：612.84 kB，gzip 后 196.71 kB。
- 体积提示仍属于 `ADR-010`、`P-002` 已接受的非阻塞风险。
- APK：`android/app/build/outputs/apk/debug/app-debug.apk`，4,565,195 字节（4.35 MB）。
- APK SHA-256：`707029AAD0D7A64EB966082A54F2A4369B4D24F9AF18A340595E41251B30AF13`。
- `zipalign -c -P 16 -v 4` 通过；`apksigner verify --verbose --print-certs` 通过，使用 Android Debug 的 APK Signature Scheme v2 签名。
- 首次使用 Android Studio 自带 Java 25 构建时，Gradle 8.14.3 报 `Unsupported class file major version 69`；改用 Temurin Java 21 后解决。
- 首次下载 Google Maven 依赖发生一次临时 TLS 握手中断；直接连接测试返回 200，重试后下载和编译成功。
- `adb devices` 未发现已连接设备，`emulator -list-avds` 未列出模拟器，因此设备安装和运行行为尚未验收。

## 2026-07-30：M1–M5 最终自动化与浏览器验收

- 环境：Windows，本机 Node.js 24.15.0、pnpm 11.9.0；Playwright 使用本机实际 Chrome 与 Microsoft Edge browser channel。浏览器具体版本号未单独记录。
- 结论：通过。

### 命令结果

| 命令 | 结果 | 摘要 |
| --- | --- | --- |
| `pnpm typecheck` | 通过 | 严格 TypeScript 全量检查无错误 |
| `pnpm test` | 通过 | 8 个测试文件、58/58 项通过 |
| `pnpm build` | 通过 | 处理 108 个模块 |
| `pnpm test:e2e` | 通过 | Chrome、Edge 各 3 个场景，共 6/6，耗时 11.0 秒 |

### 构建记录

- `supported-app` JavaScript 分包：605.87 kB，gzip 后 194.17 kB。
- Vite 给出分包 `>500 kB` 提示，构建仍成功。
- 该提示已按 `ADR-010` 和 `P-002` 接受为 MVP 非阻塞风险。

### Vitest 覆盖

58 项测试覆盖：

- 文章 HTML 清洗、受支持结构、纯文本回退、语言与元数据。
- 标题搜索和文章排序。
- 高亮分类、单段限制、区间边界、上下文与锚点失效。
- 高亮分组、筛选和排序。
- 浏览器能力检查与数据备份页面数量预览。
- Dexie 持久化、元数据更新、相邻与重叠规则、级联删除和失败回滚。
- 备份导出、完整校验、整体替换和事务失败回滚。

### Playwright 场景

三个场景分别在本机实际 Chrome、Edge browser channel 中运行：

1. 完整中英文闭环：粘贴、清洗、保存、标题搜索、只读阅读、三类高亮、分类纠正、刷新恢复、全局归集、原文定位、JSON 导出和整体恢复。
2. 失效高亮：明确显示失效状态，停止原文定位，并允许删除。
3. 性能基线：20,000 字符、100 条高亮的阅读页打开、分类过滤和目标定位均在测试设定的 8 秒上限内完成。

完整闭环监听网络请求，并断言没有访问 `http://127.0.0.1:4173` 以外的 HTTP(S) 地址。

### 浏览器与人工检查

- Chrome 最终截图：`../../test-results/mvp-flow-完成中英文文章、高亮归集、定位以及-JSON-整体恢复闭环-chrome/mvp-reader.png`
- Edge 最终截图：`../../test-results/mvp-flow-完成中英文文章、高亮归集、定位以及-JSON-整体恢复闭环-edge/mvp-reader.png`
- 两张截图由主任务逐图人工对照，页面结果一致。
- 上述 Chrome、Edge 证据是实际浏览器 channel 自动演示及截图人工对照，不记为真人在两个可见 GUI 浏览器中逐步操作。
- in-app Chromium 人工检查了危险 HTML 清洗、阅读正文 `contenteditable="false"`、弹窗 Escape 与焦点返回、页面布局；控制台未发现应用错误。

### 失败与返工项

- 自动测试失败：无。
- 数据丢失、错误定位、危险 HTML 执行或导入失败后数据变化：均未出现。
- 返工项：无。

### 最终结论

M1–M5 的自动化、浏览器兼容、安全、数据一致性和完整闭环证据满足当前验收标准，结论为通过。

## 记录格式

```markdown
## YYYY-MM-DD：<任务或里程碑>

- 环境：Node、pnpm、浏览器版本
- 命令：`...`
- 结果：通过 / 失败
- 摘要：通过数、失败数、耗时
- 失败：错误现象和问题编号
- 人工检查：步骤、期望、实际
- 证据：日志或截图路径；不得包含私人文章
- 结论：通过 / 返工 / 调整规划
```

## MVP 必测样例

- 匿名中文和英文基础格式文章。
- 跨粗体、斜体和链接的单段选区。
- 重复文本、重复区间、部分重叠和相邻区间。
- 版本、位置和精确文本失配。
- 脚本、事件属性、图片、样式、`javascript:` URL。
- 非法 JSON、未知版本、重复 ID、孤立高亮和事务失败。
- 20,000 字符、100 条高亮的性能样例。
