package com.tiko.articlereading;

import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SelectionMenu")
public class SelectionMenuPlugin extends Plugin {
    @PluginMethod
    public void setSuppressed(PluginCall call) {
        boolean suppressed = Boolean.TRUE.equals(call.getBoolean("suppressed", false));

        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                if (getBridge() != null) {
                    WebView webView = getBridge().getWebView();
                    if (webView instanceof ReaderCapacitorWebView) {
                        ((ReaderCapacitorWebView) webView)
                            .setSuppressSystemSelectionMenu(suppressed);
                    }
                }
                call.resolve();
            } catch (Exception exception) {
                call.reject("切换系统选择菜单状态失败。", exception);
            }
        });
    }
}
