package com.tiko.articlereading;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeepSeekKeyPlugin.class);
        registerPlugin(DocumentPrintPlugin.class);
        registerPlugin(SelectionMenuPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
