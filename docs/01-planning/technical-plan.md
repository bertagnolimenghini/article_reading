# 技术规划

- 状态：已确认
- 版本：1.8
- 更新日期：2026-08-12

## 1. 技术路线

当前产品是由 Capacitor 封装的 Android App，内部运行现有 React 单页应用：

- React + TypeScript + Vite 构建页面与应用。
- React Router 提供固定路由。
- Tiptap/ProseMirror 保存结构化正文并提供稳定的文档位置。
- Dexie 封装 IndexedDB。
- DOMPurify 清洗粘贴 HTML。
- CSS Modules 与全局 CSS 变量管理样式和高亮颜色。
- 外部 API：电脑 Web 构建从 `ARTICLE_READING_DEEPSEEK_API_KEY`（兼容已有 `VITE_DEEPSEEK_API_KEY`）读取 DeepSeek 密钥；Android 构建强制忽略环境变量，由用户在 App 设置页填写并由 Android Keystore 加密保存；前端仅在主动翻译时读取并调用 DeepSeek API。
- Vitest + Testing Library 覆盖领域与组件；Playwright 覆盖核心用户流程。
- Capacitor 提供 Android 原生容器；Android 工程由 Android Studio/Gradle 构建。
- Android 备份导出通过原生文件系统和系统分享界面完成；浏览器开发模式继续使用文件下载。
- PDF 阅读副本由独立 React/Tiptap 打印视图生成；浏览器调用 `window.print()`，Android 原生桥接调用 WebView `createPrintDocumentAdapter` 和系统打印界面。

核心阅读与存储不使用后端、Docker、本地数据库服务、本地模型或在线网页托管。文章、高亮、批注和设置保存在 App WebView 的 IndexedDB；卸载 App 或清除应用数据会删除数据。

## 2. 系统架构

```text
entrypoints/web
  ├─ 路由与应用壳
  ├─ 页面组件
  ↓
modules/articles | modules/highlights | modules/collections
  ├─ 领域类型
  ├─ 用例与验证规则
  └─ 仓储接口
  ↓
integrations/storage
  └─ Dexie 仓储、事务、备份与恢复适配器

shared
  ├─ 通用错误、结果类型、ID 与时间适配器
  └─ 设计变量和基础 UI
```

页面只组织用户流程，不直接读写 Dexie。领域模块只依赖仓储接口；Dexie、DOMPurify、浏览器文件下载等具体能力位于适配器或基础设施边界。

## 3. 核心数据流

### 3.1 粘贴和保存

1. 直接粘贴从 `paste` 事件读取剪贴板提供的 HTML 和纯文本；Android 键盘或系统剪贴板历史未触发 `paste` 时，由可编辑区的 `input` 事件读取已插入 DOM 和文本。
2. HTML 经 DOMPurify 清洗，再按允许标签、属性和 URL 协议收窄；输入事件只提供纯文本时使用纯文本转换，保留换行和段落，不猜测系统未提供的粗体、链接或标题层级。
3. 将清洗结果解析为 Tiptap JSON，同时生成 `plainText`。
4. 用户预览并填写标题、来源和语言；系统给出语言初始判断。
5. 校验后由文章仓储写入 IndexedDB。

允许的内容结构为标题、段落、换行、粗体、斜体、无序/有序列表、列表项、引用和链接。链接只保留绝对 `http`、`https` URL；清除 `style`、`class`、`id`、事件属性、图片、脚本和其他节点。

### 3.2 阅读和高亮

1. 阅读页加载文章 JSON 和该文章的高亮实体。
2. Tiptap 以不可编辑模式渲染正文。
3. 高亮实体是唯一事实来源，ProseMirror 装饰由实体的 `[from, to)` 位置派生，不把高亮写回文章正文。
4. 选区必须非空且起止位置属于同一文本块；可以跨行内 mark，不允许跨块。
5. 新区间与既有区间满足 `newFrom < oldTo && oldFrom < newTo` 时视为重叠并拒绝；相邻区间允许。
6. 保存前记录精确文本、前后上下文和当前 `contentVersion`。
7. 加载或定位时同时校验文章版本、位置边界和精确文本；失败则标记失效。

### 3.3 分类

分类是可解释的本地规则：

1. 使用 `Intl.Segmenter(locale, { granularity: "sentence" })` 判断选区是否恰好等于一个带终止标点的完整句子。
2. 否则使用 `Intl.Segmenter(locale, { granularity: "word" })` 判断是否恰好为一个 `isWordLike` 分段。
3. 其他合法单段选区归为 `other`。
4. 用户选择始终可以覆盖自动结果。

浏览器不支持目标语言分段或规则不能确定时返回 `other`，不调用外部服务。

### 3.4 归集和定位

- 当前文章侧栏按 `from`、`createdAt` 排序。
- 全局页面先按文章分组，再按正文位置排序；类型切换是本地过滤。
- 点击记录跳转到 `/articles/:articleId?highlight=:highlightId`。
- 阅读页校验目标后滚动到装饰节点并短暂添加强调状态。
- 文章、高亮不存在或目标失效时显示错误，不定位到相同文本的其他位置。

### 3.5 备份和恢复

1. 从单一只读事务读取文章、高亮和设置。
2. 生成带格式版本（如 `formatVersion: 2`）和 `exportedAt` 的 JSON 文件。
3. 导入时先在内存中解析并完整校验格式兼容性（兼容旧版数据需做内存转化），不修改数据库。
4. 显示文件版本和各实体数量。
5. 用户确认后，在一个读写事务中清空并写入全部数据。
6. 解析、校验或事务失败时保留原数据。

### 3.6 AI 上下文翻译

1. 点击 UI 上的 `translate` 按钮触发。
2. 前端直连 DeepSeek `deepseek-v4-flash` 接口，使用 `fetch` 发送。
3. Android App 由用户在“设置”页面输入自己的密钥；原生插件使用 Android Keystore 中不可导出的 AES-GCM 密钥加密后保存密文。
4. 电脑端 Web 构建只通过 Vite 配置读取 `ARTICLE_READING_DEEPSEEK_API_KEY`，兼容读取已有 `VITE_DEEPSEEK_API_KEY`；Android 使用 `--mode android` 并强制注入空值。
5. Android APK、源码、日志、IndexedDB 和 JSON 备份不包含密钥；设置页只显示配置状态，不回显已保存密钥。电脑 Web bundle 按用户明确配置可能包含电脑端密钥，不应发布或分发。
6. Prompt 规范：
   - System Prompt: `结合上下文，将【划线内容】翻译为地道中文。仅输出最终译文，严禁输出任何解释或多余字符。`
   - User Prompt: `前文：{prefixText} 【划线内容】：{selectedText} 后文：{suffixText}`
5. 结果返回后以换行追加的形式写入对应高亮的 `note` 字段。

### 3.7 PDF 阅读副本

1. 阅读页跳转到 `/articles/:articleId/export`，读取当前文章及其全部高亮。
2. 领域层重新校验每条高亮的文章版本、位置和精确文本；有效高亮按正文位置编号，失效高亮不得定位到猜测位置。
3. 专用只读 Tiptap 视图使用打印装饰显示分类底色和编号，不修改文章正文或高亮实体；导出文档直接从标题与正文开始，若正文首个标题已与文章标题相同则不重复生成标题。
4. 正文后直接按编号紧凑输出选中文字、分类和完整 `note`，不显示应用标识、文章元数据、来源、批注栏目标题或文档落款；AI 翻译已追加到 `note` 时原样保留换行和全部内容。
5. 失效高亮进入独立区域，输出选中文字、失效原因和批注，不在正文中伪造锚点。
6. 网页调用浏览器打印；打印页使用零页边距关闭浏览器自动日期、标题和 URL，再由文档盒模型补回阅读留白。Android 自定义 Capacitor 插件调用系统 `PrintManager`，由用户在系统界面选择“保存为 PDF”或其他打印目标。
7. PDF 是静态阅读副本，不进入 IndexedDB，不支持导入恢复，也不改变 JSON 备份格式版本。

## 4. 错误处理

- 领域用例返回可区分的错误码，不把 Dexie 或 DOM 异常直接展示给用户。
- 用户可纠正的错误在当前页面显示简体中文提示，并保留表单内容。
- 数据库、导入和删除失败不得产生半完成状态。
- 不在日志中输出文章全文、选区全文、导入文件内容或密钥。
- 不可定位的高亮显示“已失效”，可删除或修改分类，但不能静默跳转。

## 5. 技术栈与用途

| 组件 | 用途 | 许可证 | 主要替代方案 | 引入风险 |
| --- | --- | --- | --- | --- |
| React | UI 与状态组合 | MIT | 原生 DOM、Vue | 组件状态与存储状态重复 |
| React Router | 固定页面路由 | MIT | 手写 History API | 深链接与查询参数处理 |
| Tiptap/ProseMirror | 结构化文档、选区和位置 | MIT | Web Highlighter、原生 Range | 体积和位置一致性 |
| Dexie | IndexedDB、事务和升级 | Apache-2.0 | 原生 IndexedDB | 浏览器清理数据、迁移复杂度 |
| DOMPurify | 不可信 HTML 清洗 | Apache-2.0 / MPL-2.0 | 手写允许列表 | 错误配置或清洗后再拼接 |
| CSS Modules | 局部样式 | 随构建链 | CSS-in-JS | 全局变量与模块边界 |
| Vitest | 单元与集成测试 | MIT | Jest | 浏览器 API 模拟差异 |
| Testing Library | 组件行为测试 | MIT | 原生 DOM 测试 | 过度依赖实现细节 |
| Playwright | Chrome/Edge 流程测试 | Apache-2.0 | Cypress | 浏览器安装与运行时间 |
| Capacitor Core/CLI | 复用 Web 应用并生成 Android 原生容器 | MIT | Kotlin 原生重写、Tauri Mobile | WebView 行为、原生工程升级与平台测试 |
| Capacitor Android | Android WebView、Gradle 工程与原生桥接 | MIT | React Native、原生 Kotlin | 需要 Android Studio、SDK 与设备/模拟器 |
| Capacitor Filesystem/Share | Android JSON 备份文件与系统分享 | MIT | 自定义原生插件 | 文件 URI、权限和系统分享差异 |
| Android Print Framework | 将当前专用 WebView 打印视图保存为 PDF | Android 系统 API | 前端 PDF 库、自定义 PDF 绘制 | 系统打印服务差异、分页与设备字体 |

安装时锁定实际版本并重新核验许可证；锁文件是构建可重复性的依据。

## 6. 运行接口

项目提供以下命令：

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动 Vite 开发服务器 |
| `pnpm build` | 类型检查并生成生产构建 |
| `pnpm build:android` | 忽略电脑端密钥并生成 Android Web 资源 |
| `pnpm start` | 本机预览生产构建 |
| `pnpm test` | 运行 Vitest |
| `pnpm test:e2e` | 运行 Playwright |
| `pnpm android:sync` | 构建 Web 资源并同步到 Android 工程 |
| `pnpm android:open` | 使用 Android Studio 打开 Android 工程 |

不增加需要单独启动的 API、数据库或模型进程。

## 7. 浏览器和兼容策略

- Android App 目标为 API 24 及以上，依赖系统 WebView；开发与自动化继续使用移动 Chromium 视口验证主要界面。
- 应用 ID 固定为 `com.tiko.articlereading`，文章、高亮、批注和设置保存在该 App 的 WebView IndexedDB；同签名覆盖升级不主动清理数据库，卸载或清除应用数据会删除数据库。
- Android 8.0 及以上启动图标使用 `#111111` 自适应背景层和透明白色 `AR` 前景层；旧版 Android 生成无浅色外边距的普通与圆形密度资源。用户提供的小图只作为风格参考，不直接缩放进图标画布。
- 使用 `crypto.randomUUID`、IndexedDB 和 `Intl.Segmenter` 前进行能力检查。
- 目标能力缺失时显示“不支持当前浏览器”，不自动引入云端降级。
- 页面最小支持宽度为 360 CSS 像素；窄屏采用底部主导航与单列内容布局，不产生页面级横向滚动。
- 端到端测试覆盖桌面 Chrome、Edge 和移动 Chromium 视口；最终 APK 需要 Android 模拟器或实机检查安装、重启恢复、粘贴、高亮与备份分享。

## 8. 安全策略

- 粘贴 HTML、导入 JSON 和来源 URL 均视为不可信。
- 禁止 `dangerouslySetInnerHTML` 渲染未清洗输入。
- 只把清洗后的结构化 JSON交给 Tiptap。
- 导入 JSON 的节点类型、mark、字段、ID、引用关系和格式版本全部校验。
- 导出不包含日志、环境变量、浏览器内部路径或任何未声明字段。
- PDF 预览只渲染已校验的 Tiptap 文档和 React 转义后的元数据、批注；不得拼接未清洗 HTML。
- 构建过程不读取 DeepSeek 密钥；`.env.example` 不提供密钥变量。

## 9. 已确认边界

- Android App 为当前手机端交付；桌面 Web 仅保留为开发和自动化验证入口，不承诺在线发布。
- Tiptap/ProseMirror 是已确定的当前主线，MVP 不引入另一套高亮位置实现。
- 正文保存后只读，因此 MVP 不设计正文修改后的自动重定位。
- JSON 导入固定为整体替换，不设计合并冲突。
- 外部服务的选型优先级只适用于未来能力，见 `integrations.md`。
