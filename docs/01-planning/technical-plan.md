# 技术规划

- 状态：已确认
- 版本：1.1
- 更新日期：2026-07-31

## 1. 技术路线

MVP 是纯前端、本机运行的单页 Web 应用：

- React + TypeScript + Vite 构建页面与应用。
- React Router 提供固定路由。
- Tiptap/ProseMirror 保存结构化正文并提供稳定的文档位置。
- Dexie 封装 IndexedDB。
- DOMPurify 清洗粘贴 HTML。
- CSS Modules 与全局 CSS 变量管理样式和高亮颜色。
- 外部 API：通过本地环境变量配置密钥，前端按需调用 DeepSeek API 进行上下文翻译。
- Vitest + Testing Library 覆盖领域与组件；Playwright 覆盖核心用户流程。

不使用后端、Docker、本地数据库服务、本地模型、远程 API 或在线部署。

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

1. 读取剪贴板提供的 HTML 和纯文本。
2. HTML 经 DOMPurify 清洗，再按允许标签、属性和 URL 协议收窄。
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
3. 密钥通过本地 `.env.local` 文件配置，并在 Vite 中以 `VITE_DEEPSEEK_API_KEY` 形式注入，绝不随应用打包上传或导出。
4. Prompt 规范：
   - System Prompt: `结合上下文，将【划线内容】翻译为地道中文。仅输出最终译文，严禁输出任何解释或多余字符。`
   - User Prompt: `前文：{prefixText} 【划线内容】：{selectedText} 后文：{suffixText}`
5. 结果返回后以换行追加的形式写入对应高亮的 `note` 字段。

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

安装时锁定实际版本并重新核验许可证；锁文件是构建可重复性的依据。

## 6. 运行接口

项目提供以下命令：

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动 Vite 开发服务器 |
| `pnpm build` | 类型检查并生成生产构建 |
| `pnpm start` | 本机预览生产构建 |
| `pnpm test` | 运行 Vitest |
| `pnpm test:e2e` | 运行 Playwright |

不增加需要单独启动的 API、数据库或模型进程。

## 7. 浏览器和兼容策略

- 支持执行验收时的当前稳定版 Chrome 和 Edge。
- 使用 `crypto.randomUUID`、IndexedDB 和 `Intl.Segmenter` 前进行能力检查。
- 目标能力缺失时显示“不支持当前浏览器”，不自动引入云端降级。
- 端到端测试至少覆盖 Chromium；Edge 由实际浏览器人工验收补充。

## 8. 安全策略

- 粘贴 HTML、导入 JSON 和来源 URL 均视为不可信。
- 禁止 `dangerouslySetInnerHTML` 渲染未清洗输入。
- 只把清洗后的结构化 JSON交给 Tiptap。
- 导入 JSON 的节点类型、mark、字段、ID、引用关系和格式版本全部校验。
- 导出不包含日志、环境变量、浏览器内部路径或任何未声明字段。
- MVP 不需要密钥；`.env.example` 不写入真实值。

## 9. 已确认边界

- 不再进行 Web/桌面二选一技术验证；MVP 固定为本机 Web。
- Tiptap/ProseMirror 是已确定的当前主线，MVP 不引入另一套高亮位置实现。
- 正文保存后只读，因此 MVP 不设计正文修改后的自动重定位。
- JSON 导入固定为整体替换，不设计合并冲突。
- 外部服务的选型优先级只适用于未来能力，见 `integrations.md`。
