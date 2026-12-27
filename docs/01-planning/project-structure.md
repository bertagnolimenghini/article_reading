# 项目结构与模块职责

- 状态：已确认
- 版本：1.0
- 更新日期：2026-07-30

## 1. 目录结构

```text
article_reading/
├── README.md
├── AGENTS.md
├── .gitignore
├── .env.example
├── package.json
├── pnpm-lock.yaml                 # 依赖安装成功后生成
├── index.html
├── tsconfig*.json
├── vite.config.ts
├── playwright.config.ts
├── docs/
│   ├── 01-planning/
│   ├── 02-execution/
│   └── 03-control/
├── src/
│   ├── entrypoints/
│   │   └── web/                   # 浏览器入口、路由、应用壳与页面组合
│   ├── modules/
│   │   ├── articles/              # 文章领域、清洗、语言判断和文章用例
│   │   ├── highlights/            # 选区、高亮分类、区间和定位规则
│   │   └── collections/           # 当前文章与全局归集查询
│   ├── integrations/
│   │   └── storage/               # Dexie、仓储实现、事务和备份恢复
│   └── shared/                    # 通用类型、错误、时间/ID接口和基础UI
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── end-to-end/
│   ├── fixtures/
│   └── setup.ts
├── scripts/                       # 必要的安装、验证或维护脚本
├── data/                          # 当前不启用；不得保存私人文章
├── assets/                        # 当前按需使用
└── outputs/                       # 当前按需使用；可重建产物不提交
```

当前没有 Git 仓库；不创建 `.github/`。`config/` 也不启用，Vite 和测试工具使用根目录标准配置。MVP 通过后再决定是否初始化 Git、Issue、PR、CI 和部署目录。

## 2. 模块职责

### `entrypoints/web`

- 创建 React 根节点和路由。
- 提供导航、页面布局、错误边界和简体中文界面。
- 组合领域用例和存储适配器。
- 不包含清洗、分类、区间冲突或备份事务等业务规则。

### `modules/articles`

- 定义 `Article`、`ArticleLanguage` 和文章仓储接口。
- 清洗并解析粘贴内容。
- 生成纯文本、判断语言、验证元数据。
- 创建、查询、更新元数据和删除文章的用例。
- 正文保存后拒绝内容修改。

### `modules/highlights`

- 定义 `Highlight`、`HighlightKind`、状态和仓储接口。
- 验证选区、判断单段、检查重叠和重复。
- 使用 `Intl.Segmenter` 给出保守分类。
- 创建、改类、删除、恢复与定位高亮。
- 校验文章版本、位置和精确文本。

### `modules/collections`

- 组合文章与高亮只读查询。
- 生成当前文章侧栏数据。
- 生成全局按文章分组、按类型过滤的视图模型。
- 不直接读写 IndexedDB。

### `integrations/storage`

- 定义并升级 Dexie 数据库。
- 实现文章、高亮和设置仓储。
- 提供文章级联删除和整体恢复事务。
- 实现 JSON 导出、导入校验后的原子替换。
- 将底层异常转换为领域可识别错误。

### `shared`

- 通用 `Result`、错误码、ID、时钟接口和测试替身。
- 基础 UI、可访问标签、设计变量和三类高亮颜色。
- 不承载文章或高亮专属业务逻辑。

## 3. 依赖方向

```text
entrypoints/web
    ↓
modules/*
    ↓
领域仓储与平台接口
    ↑
integrations/storage
```

- 领域模块不得导入页面、React Router、Dexie 或浏览器下载 API。
- `collections` 可以依赖 `articles` 和 `highlights` 的公开接口，反向依赖禁止。
- `integrations` 实现领域接口，但领域模块不知道具体适配器。
- 跨模块共享代码只有在至少两个模块存在真实复用时才移入 `shared`。

## 4. 测试对应关系

- `tests/unit/`：清洗后规则、语言判断、分类、区间、备份校验等纯逻辑。
- `tests/integration/`：仓储、Dexie 事务、级联删除和整体恢复。
- `tests/end-to-end/`：固定页面路由和用户核心闭环。
- `tests/fixtures/`：匿名中英文示例、恶意 HTML 和导入文件；禁止放入私人文章。

测试文件也可以按工具要求与源文件同目录放置，但一个模块内只能选择一种方式并保持一致。控制结果写入 `docs/03-control/`。

## 5. 文件命名

- 普通目录和文档：小写英文加连字符。
- TypeScript 文件：小写英文加连字符。
- React 组件标识符使用 `PascalCase`，函数和变量使用 `camelCase`，类型使用 `PascalCase`。
- 标准文件保留社区名称，例如 `README.md`、`AGENTS.md`。
- 不使用空格、中文文件名或含义不明的缩写。

## 6. 当前不启用的扩展目录

- `.github/`：MVP 通过后启用 GitHub 协作时再创建。
- `config/`：出现不能由标准工具配置表达的非敏感环境配置后再创建。
- `data/`：当前不得存放真实或私人文章。
- `deploy/`、`migrations/`、`prompts/`、`notebooks/`：当前范围不需要。

空目录可在 M0 整理时移除，未来出现明确职责再建立。
