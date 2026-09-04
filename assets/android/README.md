# Android 图标资产

- `app-icon-style-reference.png`：项目所有者于 2026-08-12 提供的风格参考，只用于确认深黑背景与白色 `AR` 的方向，不直接缩放为启动图标。
- `app-icon-432.png`：432×432 普通图标审核稿，`#111111` 背景铺满画布，白色 `AR` 水平和垂直居中。
- `app-icon-foreground-432.png`：透明自适应前景层，只包含居中的白色 `AR`。
- `app-icon-round-432.png`：旧版 Android 圆形图标审核稿，透明画布内使用黑色圆形与白色 `AR`。

Android 的 `mipmap-*` 启动图标按 mdpi–xxxhdpi 生成普通、圆形和自适应前景三组资源；Android 8.0 及以上由纯黑背景层与透明 `AR` 前景层组合，避免把参考图中的尺寸或边距带入最终图标。该资产只用于本项目 App 图标。
