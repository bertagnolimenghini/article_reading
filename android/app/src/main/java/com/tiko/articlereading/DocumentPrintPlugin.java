package com.tiko.articlereading;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DocumentPrint")
public class DocumentPrintPlugin extends Plugin {
    @PluginMethod
    public void print(PluginCall call) {
        String documentName = call.getString("documentName", "Article Reading");

        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                PrintManager printManager = (PrintManager) getContext()
                    .getSystemService(Context.PRINT_SERVICE);
                WebView webView = getBridge().getWebView();
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(documentName);
                printManager.print(
                    documentName,
                    adapter,
                    new PrintAttributes.Builder().build()
                );
                call.resolve();
            } catch (Exception exception) {
                call.reject("无法打开 PDF 保存界面。", exception);
            }
        });
    }
}
