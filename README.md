# Article Reading (AR)

本地优先的中英文精读与高亮整理工具，支持桌面Web与Android。数据默认存储在本地IndexedDB，不依赖后端服务或账号体系。

## 核心功能

- **多源文稿导入**：支持粘贴网页HTML、纯文本与图片（Android端兼容剪贴板历史输入）；支持直接抓取TED、YouTube（含`youtu.be`、Shorts、Live与自动字幕）及Vimeo公开视频字幕，自动分段并清理音效标注、说话人标记、口头填充词与重复词。
- **结构化高亮与原文定位**：文章保存后正文只读锁定，确保锚点稳定；支持单词、短语、句子和其他4类高亮、分类纠正与批注，在侧栏和全局页自动归集，点击可精确定位回原文；单篇文章可导出含高亮编号与完整批注的PDF阅读副本。
- **生词复习与学习打卡**：收录的高亮词句自动进入生词本，按艾宾浩斯遗忘曲线安排复习，支持纯文本与JSON批量导入生词及每日打卡记录。
- **可选多服务商AI辅助**：默认接入DeepSeek，可在设置页切换为OpenCode Go、OpenCode Zen、SiliconFlow、DashScope、BigModel、Moonshot/Kimi、OpenRouter、OpenAI或任意OpenAI兼容接口（支持自定义Base URL、Model ID、请求头与测试连接）。支持语境翻译、整篇高亮单次Prompt批量查词以及基于相似度校验的视频文稿局部纠错。核心阅读、高亮、本地清理、复习与备份均不依赖AI接口。
- **本地备份与私有仓库同步**：支持带格式版本的JSON完整导出与原子恢复；支持填写个人GitHub私有仓库地址（HTTPS/SSH/`用户名/仓库名`）与PAT，实现跨设备双向增量合并。

## 安全与密钥边界

- **仓库零密钥**：代码仓库、JSON备份与生产构建产物（`dist/`、APK）均不包含任何API Key、GitHub Token或个人阅读数据；本地与GitHub Actions CI均运行`pnpm check:secrets`自动检查。
- **本机隔离存储**：PC端将AI密钥、接口配置和GitHub同步配置保存在当前浏览器`localStorage`；Android端通过Android Keystore加密保存AI密钥，Android构建强制忽略环境变量。
- **不可信输入隔离**：所有粘贴HTML、导入JSON与外部视频页面/字幕内容均按不可信输入处理，经DOMPurify清洗或严格结构校验后再渲染。

详见[安全策略](SECURITY.md)。

## 本地运行

环境要求：Node.js 24+、pnpm 11+，Chrome或Edge（未全局安装pnpm时可用`corepack pnpm`代替）。

```bash
pnpm install
pnpm dev
```

启动后访问`http://127.0.0.1:4173`。

常用检查与构建命令：

```bash
pnpm check:secrets   # 密钥与敏感文件检查
pnpm typecheck       # TypeScript类型检查
pnpm test            # 单元与集成测试
pnpm test:e2e        # Playwright端到端测试
pnpm build           # Web生产构建
pnpm start           # 本机预览生产构建
```

## Android构建

需要Android Studio与Android SDK（API 24+）：

```bash
pnpm android:sync
pnpm android:open
pnpm android:apk
```

Debug APK生成于`android/app/build/outputs/apk/debug/app-debug.apk`（不纳入Git追踪）。升级时直接覆盖安装可保留现有本地数据；卸载或清除应用数据前请先导出JSON备份或同步至个人私有仓库。

## 路由概览

| 路由 | 用途 |
| --- | --- |
| `/articles` | 文章库与标题搜索 |
| `/articles/new` | 粘贴正文/图片或抓取TED/YouTube/Vimeo视频文稿 |
| `/articles/:articleId` | 正文精读、划线高亮、AI翻译与批量收录生词 |
| `/articles/:articleId/export` | 预览并导出含高亮编号与完整批注的PDF阅读副本 |
| `/highlights` | 全局高亮按文章与类型归集及原文回跳 |
| `/review` | 艾宾浩斯生词复习与批量导入 |
| `/calendar` | 每日阅读与复习打卡日历 |
| `/data` | JSON备份恢复与个人GitHub私有仓库增量同步 |
| `/settings` | 本机AI服务商（默认DeepSeek，支持OpenAI兼容接口）与密钥配置 |

## 维护与反馈

本项目采用Issue驱动、维护者统一维护的协作模式。欢迎在[Issues](../../issues)提交Bug反馈或功能建议，详见[参与与反馈说明](CONTRIBUTING.md)。

## 许可证

[MIT License](LICENSE)
