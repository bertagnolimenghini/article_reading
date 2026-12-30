import { Capacitor, registerPlugin } from "@capacitor/core";

interface SelectionMenuPluginInterface {
  setSuppressed(options: { suppressed: boolean }): Promise<void>;
}

const SelectionMenu = registerPlugin<SelectionMenuPluginInterface>(
  "SelectionMenu",
);

/**
 * 通知 Android 原生 WebView 在阅读模式下隐藏系统浮动复制/分享菜单，
 * 避免遮挡高亮选择卡；Web 端自动忽略。
 */
export function setNativeSelectionMenuSuppressed(suppressed: boolean): void {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  void SelectionMenu.setSuppressed({ suppressed }).catch(() => {
    // 忽略旧环境或不可用插件错误
  });
}
