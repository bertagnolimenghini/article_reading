# 数据模型

- 状态：已确认
- 版本：1.0
- 更新日期：2026-07-30
- IndexedDB 数据库版本：2
- 备份格式版本：2

## 1. 设计原则

- IndexedDB 是浏览器本地持久化事实来源，Dexie 只作为适配器。
- 文章正文与高亮分别保存；高亮实体是高亮列表和正文装饰的唯一事实来源。
- 正文保存后不修改，元数据修改不增加 `contentVersion`。
- 任何跨文章与高亮的写操作使用事务。
- 实体、数据库和备份都带明确版本，未来变更必须提供迁移或拒绝策略。
- 时间使用 ISO 8601 UTC 字符串，ID 使用 UUID 字符串。

## 2. 枚举

```ts
type ArticleLanguage = "zh" | "en" | "mixed" | "unknown";

type HighlightKind = "word" | "sentence" | "other";

type HighlightStatus = "valid" | "invalid";
```

高亮颜色不存入实体，由 `HighlightKind` 映射到全局设计变量。

## 3. Article

```ts
interface Article {
  id: string;
  title: string;
  sourceUrl?: string;
  language: ArticleLanguage;
  contentJson: TiptapDocument;
  plainText: string;
  contentVersion: number;
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
}
```

约束：

- `id` 全局唯一。
- `title.trim()` 非空。
- `sourceUrl` 可省略；存在时必须是绝对 `http` 或 `https` URL。
- `contentJson` 只允许技术规划中声明的 Tiptap 节点和 mark。
- `plainText.trim()` 非空，由 `contentJson` 派生并用于语言判断、预览和校验。
- 新文章的 `contentVersion` 为 `1`；MVP 正文只读，因此不发生递增。
- 修改标题、来源或语言时更新 `updatedAt`，不改变正文和 `contentVersion`。

## 4. Highlight

```ts
interface Highlight {
  id: string;
  articleId: string;
  kind: HighlightKind;
  from: number;
  to: number;
  selectedText: string;
  prefixText: string;
  suffixText: string;
  note?: string;
  articleContentVersion: number;
  status: HighlightStatus;
  invalidReason?: "version-mismatch" | "position-out-of-range" | "text-mismatch";
  createdAt: string;
  updatedAt: string;
}
```

约束：

- `articleId` 必须引用现有文章。
- ProseMirror 区间使用半开区间 `[from, to)`，满足 `from < to`。
- 选区必须属于同一文本块，可以跨行内格式节点，不可跨段。
- `selectedText` 必须与保存时区间提取的文本完全一致。
- `prefixText` 和 `suffixText` 保存选区附近的简短上下文，用于展示和校验，不用于猜测重定位。
- `articleContentVersion` 必须等于创建时文章版本。
- 新高亮默认 `valid`；加载时版本、边界或文本校验失败则设为 `invalid` 并记录原因。
- 同一文章内，两个有效高亮满足 `a.from < b.to && b.from < a.to` 时发生重叠，禁止保存。
- 相邻区间 `a.to === b.from` 或 `b.to === a.from` 合法。
- 修改类型只改变 `kind` 和 `updatedAt`。

## 5. Setting

```ts
interface Setting {
  key: string;
  value: unknown;
  schemaVersion: 1;
  updatedAt: string;
}
```

MVP 只保存实际需要的本地偏好，不保存密钥、文章内容副本或浏览器内部信息。没有设置时允许导出空数组。

## 6. BackupFile

```ts
interface BackupFile {
  formatVersion: 2;
  exportedAt: string;
  articles: Article[];
  highlights: Highlight[];
  settings: Setting[];
}
```

导入校验：

- 顶层字段存在且没有无法识别的格式版本。
- 所有实体字段类型、枚举、时间、URL 和文档结构有效。
- ID 在各自集合内唯一。
- 每个高亮都引用导入文件中的文章。
- 高亮区间、文章版本和选中文字匹配。
- 同一文章内没有重复或重叠高亮。
- 统计数量并展示后，只有用户确认才进入整体替换事务。

不接受未来未知格式版本；错误信息必须说明文件不兼容，不能尝试部分导入。

## 7. 数据库表与索引

Dexie 数据库版本 2（v1到v2需编写迁移脚本平滑升级 Highlight 表）：

```text
articles:   &id, title, language, createdAt, updatedAt
highlights: &id, articleId, kind, status, createdAt, updatedAt, [articleId+from]
settings:   &key, updatedAt
```

- 文章库读取 `updatedAt` 后降序排序。
- 标题搜索在本地进行大小写不敏感包含匹配；MVP 不建立全文索引。
- 当前文章高亮使用 `[articleId+from]` 或等价查询按正文顺序读取。
- 全局归集先读取文章和高亮，再在 `collections` 模块构建分组。

## 8. 事务边界

- 创建或更新单篇文章：单表事务。
- 删除文章：同一读写事务删除文章及所有关联高亮。
- 创建、改类或删除高亮：高亮表事务；创建前在事务内复查文章版本和区间冲突。
- JSON 导出：一个一致性只读事务。
- JSON 整体恢复：校验在事务外完成，确认后在一个读写事务内清空并写入三张表。

事务失败必须向调用方返回错误，不能留下部分数据。

## 9. 版本与迁移策略

- `schemaVersion` 表示实体结构；`formatVersion` 表示备份文件结构；Dexie 版本表示数据库迁移序列，三者不能互相替代。
- MVP 初始值均为 `1`。
- 将来增加必填字段或改变文档位置含义时，先更新本文档，再增加 Dexie 升级函数、备份格式兼容策略和迁移测试。
- 没有迁移测试和备份方案时，不删除、覆盖或解释性转换已有数据。
- 当前没有历史数据库，不需要一次性迁移脚本。
