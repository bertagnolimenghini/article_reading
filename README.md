# Article Reading (AR)

[![Release](https://img.shields.io/github/v/release/bertagnolimenghini/article_reading?label=Release&color=111111)](https://github.com/bertagnolimenghini/article_reading/releases/latest)
[![Android APK](https://img.shields.io/badge/Android-APK%20Download-3DDC84?logo=android&logoColor=white)](https://github.com/bertagnolimenghini/article_reading/releases/latest)
[![CI](https://github.com/bertagnolimenghini/article_reading/actions/workflows/ci.yml/badge.svg)](https://github.com/bertagnolimenghini/article_reading/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

本地优先的中英文精读、外刊阅读与高亮整理工具，支持桌面Web与Android。数据默认存储在本地IndexedDB，不依赖后端服务或账号体系。

> Local-first bilingual article reader & highlighter for Web and Android — web/video transcript import (TED, YouTube, Vimeo), structured highlights & PDF export, Ebbinghaus spaced repetition, optional multi-provider AI, and private GitHub repo sync.

## 核心功能

- **多源文稿导入与键盘编辑**：支持粘贴网页HTML、纯文本与图片（Android端兼容剪贴板历史输入）、键盘直接输入正文，以及直接抓取TED、YouTube（含`youtu.be`、Shorts、Live与自动字幕）及Vimeo公开视频字幕，自动分段并清理音效标注、说话人标记、口头填充词与重复词。
- **结构化高亮与原文定位**：阅读模式下正文只读防误触，随时可点击“编辑正文”使用键盘修改内容，保存时自动重映射未改动的高亮位置并保留已改动高亮的批注；支持单词、短语、句子和其他4类高亮、分类纠正与批注，在侧栏和全局页自动归集，点击可精确定位回原文；平板与移动端阅读模式下自动隐藏系统浮动复制菜单并将高亮选择栏停靠底部，取消选区后自动收起；单篇文章可导出含高亮编号与完整批注的PDF阅读副本。
- **生词复习与学习打卡**：收录的高亮词句自动进入生词本，按艾宾浩斯遗忘曲线安排复习，支持纯文本与JSON批量导入生词及每日打卡记录。
- **可选多服务商AI辅助**：默认接入DeepSeek，可在设置页切换为OpenCode Go、OpenCode Zen、SiliconFlow、DashScope、BigModel、Moonshot/Kimi、OpenRouter、OpenAI或任意OpenAI兼容接口（OpenCode默认使用官方`/inference/`入口并自动附带稳定会话头，支持自定义Base URL、Model ID、请求头与一键测试连接）。提供语境翻译、整篇高亮单次Prompt批量查词以及基于相似度校验的视频文稿局部纠错。核心阅读、高亮、本地清理、复习与备份均不依赖AI接口。
- **本地备份与私有仓库同步**：支持带格式版本的JSON完整导出与原子恢复；支持绑定个人GitHub私有仓库地址（HTTPS/SSH/`用户名/仓库名`）与PAT，实现PC与Android跨设备双向增量合并。

## 界面预览

### 桌面端

| 文章库主页 | 多源导入与视频文稿抓取 |
| --- | --- |
| ![文章库主页](docs/assets/preview-library.png) | ![多源导入与视频文稿抓取](docs/assets/preview-import.png) |

| 精读与结构化高亮 | 艾宾浩斯生词复习 |
| --- | --- |
| ![精读与结构化高亮](docs/assets/preview-reader.png) | ![艾宾浩斯生词复习](docs/assets/preview-review.png) |

### 移动端（Android）

<table>
  <tr>
    <td align="center"><strong>文章库</strong></td>
    <td align="center"><strong>精读与高亮</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/preview-mobile-home.png" alt="Android文章库主页" width="280" /></td>
    <td align="center"><img src="docs/assets/preview-mobile-reader.png" alt="Android精读与高亮" width="280" /></td>
  </tr>
</table>

## 下载与使用指引

### 移动端（Android）

适用系统：Android 7.0（API 24）及以上。

#### 方式一：直接下载预编译APK（推荐）

1. 打开[GitHub Releases](https://github.com/bertagnolimenghini/article_reading/releases/latest)页面，在Assets中下载最新版本的`article-reading-v1.1.0-android.apk`。
2. 在手机上点击安装包完成安装；若系统提示“未知来源应用”，按提示允许后继续即可。
3. 可选校验：下载同目录下的`SHA256SUMS.txt`核对APK哈希值，确认安装包完整未被篡改。
4. 版本升级：已有旧版本（`com.tiko.articlereading`）直接覆盖安装即可保留全部本地文章、高亮与生词数据；卸载或清除应用数据前请先导出JSON备份或同步至个人私有仓库。

#### 方式二：自行编译Android APK

环境要求：Node.js 24+、pnpm 11+（未全局安装时可用`corepack pnpm`代替）、JDK 21、Android Studio与Android SDK（API 24+，编译目标API 36）。

```bash
git clone https://github.com/bertagnolimenghini/article_reading.git
cd article_reading
pnpm install
pnpm android:apk
```

说明：

- 请确保已配置`JAVA_HOME`指向JDK 21，并在`android/local.properties`或系统环境变量`ANDROID_HOME`中指向本机Android SDK目录。
- `pnpm android:apk`会自动执行Android模式构建（强制忽略一切桌面环境变量密钥）、Capacitor资源同步与Gradle打包（Windows自动调用`gradlew.bat`，macOS/Linux自动调用`./gradlew`）。
- 编译生成的APK位于`android/app/build/outputs/apk/debug/app-debug.apk`。如需在Android Studio中签名发布版或真机调试，可执行`pnpm android:sync && pnpm android:open`。

### 电脑端（PC Web）

环境要求：Node.js 24+、pnpm 11+（未全局安装时可用`corepack pnpm`代替），推荐使用Chrome或Edge浏览器。

```bash
git clone https://github.com/bertagnolimenghini/article_reading.git
cd article_reading
pnpm install
pnpm dev
```

启动后在浏览器访问`http://127.0.0.1:4173`即可使用。

如需运行生产构建版本：

```bash
pnpm build
pnpm start
```

> 说明：电脑端推荐通过`pnpm dev`或`pnpm start`启动本机服务使用，以便内置的固定白名单本地代理正常处理TED/YouTube/Vimeo公开字幕抓取及无浏览器CORS头的OpenCode接口；核心本地阅读、高亮、复习与备份均保存在浏览器IndexedDB中，不依赖云端。

### 首次配置（PC与Android通用，均为可选项）

应用安装或启动后即可离线使用全部核心精读功能，无需注册账号，也无需配置任何密钥。以下两项按需开启：

#### 1. 配置AI接口（可选）

用于划词语境翻译、整篇高亮批量查词以及视频文稿AI局部纠错。

1. 点击页面右上角**设置**进入`/settings`。
2. 在**AI服务商预设**下拉框选择服务商（默认DeepSeek，也可切换OpenCode Go、OpenCode Zen、SiliconFlow、DashScope、BigModel、Moonshot/Kimi、OpenRouter、OpenAI或自定义OpenAI兼容接口），填入对应API Key并按需调整Base URL或Model ID。
3. 点击**保存密钥**或直接点击**测试连接**（会自动保存并验证连通性）。使用OpenCode Go时会自动附带稳定`x-opencode-session`请求头，无需手工填写；若选DeepSeek系列模型提示区域受限，请在OpenCode Console的Privacy设置中开启Global区域。
4. 密钥仅保存在当前设备（PC端存于浏览器`localStorage`，Android端存于Android Keystore），不会写入项目文件或JSON备份。

#### 2. 配置跨设备同步（可选）

用于在PC与Android间双向增量同步文章、高亮、生词与打卡记录，数据保存在用户自己的GitHub私有仓库中。

1. 在GitHub新建一个**Private（私有）**仓库（例如`my-reading-data`），切勿使用公开仓库存放个人阅读记录。
2. 前往GitHub的`Settings → Developer settings → Personal access tokens → Fine-grained tokens`创建一个仅授权该私有仓库、权限为`Contents: Read and write`的Token。
3. 在应用内打开**数据备份**（`/data`），在**云端增量同步(GitHub)**面板中直接粘贴私有仓库网址（支持`https://github.com/用户名/仓库名`、`.git`、`/tree/分支`、SSH或`用户名/仓库名`）与Token。
4. 点击**提交到GitHub**或**从GitHub拉取**即可完成双向增量合并；在另一台设备填入相同私有仓库与Token即可同步。

## 常用开发与检查命令

```bash
pnpm check:secrets   # 密钥与敏感文件检查
pnpm typecheck       # TypeScript类型检查
pnpm test            # 单元与集成测试
pnpm test:e2e        # Playwright端到端测试
pnpm build           # Web生产构建
pnpm build:android   # Android Web资源构建（不注入任何密钥）
```

## 安全与密钥边界

- **仓库零密钥**：代码仓库、JSON备份与生产构建产物（`dist/`、APK）均不包含任何API Key、GitHub Token或个人阅读数据；本地与GitHub Actions CI均运行`pnpm check:secrets`自动检查。
- **本机隔离存储**：PC端将AI密钥、接口配置和GitHub同步配置保存在当前浏览器`localStorage`；Android端通过Android Keystore加密保存AI密钥，Android构建强制忽略环境变量。
- **不可信输入隔离**：所有粘贴HTML、导入JSON与外部视频页面/字幕内容均按不可信输入处理，经DOMPurify清洗或严格结构校验后再渲染。

详见[安全策略](SECURITY.md)。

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
