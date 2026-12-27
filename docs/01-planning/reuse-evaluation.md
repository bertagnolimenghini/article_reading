# 开源复用评估

- 状态：已确认
- 版本：1.0
- 更新日期：2026-07-30
- 评估范围：文章粘贴、结构化阅读、高亮、本地持久化和产品参考

## 1. 结论

MVP 不 fork 完整开源阅读系统。采用小型组件组合：

- Tiptap/ProseMirror：文章模型、选区位置和高亮装饰主线。
- Dexie：IndexedDB、事务和数据库升级。
- DOMPurify：粘贴 HTML 清洗。
- React、React Router、Vite：Web 应用基础。
- Vitest、Testing Library、Playwright：自动化验证。

Hypothesis、Omnivore、Karakeep、Readest 等完整项目只用于理解交互和边界，不复制其实现代码。Web Highlighter 和其他高亮组件不再作为 MVP 二选一方案。

## 2. 评估标准

| 维度 | 判定问题 |
| --- | --- |
| 功能匹配 | 是否直接覆盖粘贴、选区、高亮、恢复或本地事务 |
| 数据模型 | 是否能够表达结构化正文、位置、版本和上下文 |
| 集成复杂度 | 是否迫使项目引入后端、账号、同步或独立服务 |
| 安全 | 是否能对不可信 HTML 建立清晰允许列表 |
| 可测试性 | 是否能在隔离环境验证重复文本、重叠、恢复和事务失败 |
| 可维护性 | 文档、类型、更新频率和替换边界是否清楚 |
| 许可证 | 是否允许当前个人使用及可能的未来分发 |

## 3. 采用组件

### 3.1 Tiptap/ProseMirror

- 来源：[ueberdosis/tiptap](https://github.com/ueberdosis/tiptap)
- 用途：结构化文档 JSON、只读渲染、选区位置、自定义装饰。
- 仓库标注许可证：MIT；安装锁定版本后再次核验。
- 采用原因：选区和文档位置使用同一模型，能够跨行内 mark，测试边界清楚。
- 风险：依赖体积偏大；独立高亮实体和渲染装饰必须保持一致。
- 控制：高亮表作为唯一事实来源，正文不写入持久化高亮 mark。

### 3.2 Dexie

- 来源：[dexie/Dexie.js](https://github.com/dexie/Dexie.js)
- 用途：IndexedDB 表、事务、索引和版本升级。
- 仓库标注许可证：Apache-2.0；安装锁定版本后再次核验。
- 采用原因：避免直接维护 IndexedDB 回调和升级细节。
- 风险：浏览器可以清除本地数据；测试环境需要 IndexedDB 实现。
- 控制：JSON 导出恢复、仓储接口和事务集成测试。

### 3.3 DOMPurify

- 来源：[cure53/DOMPurify](https://github.com/cure53/DOMPurify)
- 用途：清洗剪贴板 HTML。
- 仓库标注许可证：Apache-2.0 或 MPL-2.0；安装时核验实际包。
- 采用原因：成熟的浏览器侧不可信 HTML 清洗能力。
- 风险：错误配置、危险 URL 或清洗后再次拼接可能重新引入 XSS。
- 控制：项目级标签、属性、协议允许列表和恶意样例测试。

## 4. 未采用候选

| 候选 | 可借鉴内容 | MVP 不采用原因 |
| --- | --- | --- |
| Web Highlighter | Range 持久化思路 | 已确定使用 ProseMirror 统一文档和位置模型 |
| React Selection Highlighter | React 选区交互 | 维护面、边界测试和 Tiptap 重复 |
| Hypothesis Client | 侧栏、锚点、返回原文 | 完整注释客户端范围过大 |
| Omnivore | 稍后阅读和高亮交互 | 包含服务端、同步和多客户端；AGPL 代码不复制 |
| Karakeep | 收藏、抓取和归档边界 | 后端、认证、搜索、抓取和 AI 超出 MVP |
| Readest | 阅读排版与跨平台方向 | 核心输入为电子书/PDF，且跨平台范围过大 |

“未采用”不代表永久排除；范围变化时必须重新评估，而不是直接复制代码。

## 5. 许可证与来源规则

- `package.json` 和锁文件记录实际依赖版本。
- 安装完成后核验包内许可证，不只依赖调研时的仓库说明。
- 复制外部代码前记录仓库、文件、提交、许可证和修改；当前计划不复制上述完整项目代码。
- 来源或许可证不清楚的代码、图片、字体不得加入。
- 强 copyleft 项目默认只作产品和架构参考，除非项目所有者在单独评审后批准代码复用。

## 6. 验证要求

采用组件不再通过“竞品二选一原型”决定，而通过实现测试验证：

- Tiptap：跨行内节点、重复文本、相邻和重叠区间、刷新恢复、失效保护。
- Dexie：级联删除、导入整体替换、失败回滚和数据库重新打开。
- DOMPurify：脚本、图片、事件属性、样式、危险 URL 和允许格式。
- 构建：依赖版本、许可证、类型检查、生产构建和 Chrome/Edge 行为。

结果记录到 `docs/03-control/test-records.md`；依赖或架构发生变化时记录到 `docs/02-execution/decision-log.md`。
