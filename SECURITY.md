# 安全策略

## 密钥与数据边界

- 仓库零密钥：本仓库不保存任何真实的AI API Key、GitHub PAT、签名Keystore或私钥。本地与CI均通过`pnpm check:secrets`做提交和构建产物扫描。
- 本机隔离存储：PC端将AI密钥、接口配置和GitHub同步配置保存在当前浏览器`localStorage`；Android端通过Android Keystore加密保存AI密钥，Android构建强制忽略电脑环境变量，APK不包含密钥。
- 个人数据同步：使用GitHub增量同步时，请务必配置为你自己的Private仓库，不要将个人文章、高亮和生词同步到公开仓库。
- 外部输入校验：粘贴的HTML、导入的JSON备份文件以及抓取的视频网页和字幕内容均按不可信输入处理，经过DOMPurify清洗或严格结构校验后再进入应用。

## 报告安全问题

如果发现XSS、代理越权、密钥泄露等安全隐患，请不要在公开Issue中直接公开可利用细节或贴出真实密钥：

1. 优先通过GitHub仓库页面的Security→Report a vulnerability私密提交；
2. 如果私密通道暂未开启，可先开一条不含敏感细节的普通Issue说明情况，待维护者联系后再提供复现信息。
