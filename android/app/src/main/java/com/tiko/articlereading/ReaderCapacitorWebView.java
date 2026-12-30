package com.tiko.articlereading;

import android.content.Context;
import android.graphics.Rect;
import android.os.Build;
import android.util.AttributeSet;
import android.view.ActionMode;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;

import com.getcapacitor.CapacitorWebView;

/**
 * 阅读模式下隐藏 Android WebView 系统浮动选择菜单（复制/分享/全选），
 * 同时保留原生文本选区与拖拽手柄；在输入或正文编辑状态下自动恢复系统菜单。
 */
public class ReaderCapacitorWebView extends CapacitorWebView {
    private volatile boolean suppressSystemSelectionMenu = false;

    public ReaderCapacitorWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    public void setSuppressSystemSelectionMenu(boolean suppressed) {
        this.suppressSystemSelectionMenu = suppressed;
    }

    @Override
    public ActionMode startActionMode(ActionMode.Callback callback) {
        if (!suppressSystemSelectionMenu || callback == null) {
            return super.startActionMode(callback);
        }
        return startSuppressedActionMode(callback, ActionMode.TYPE_PRIMARY, false);
    }

    @Override
    public ActionMode startActionMode(ActionMode.Callback callback, int type) {
        if (!suppressSystemSelectionMenu || callback == null) {
            return super.startActionMode(callback, type);
        }
        return startSuppressedActionMode(callback, type, true);
    }

    private static boolean hasEditableMenuActions(Menu menu) {
        if (menu == null) {
            return false;
        }
        return menu.findItem(android.R.id.paste) != null
            || menu.findItem(android.R.id.cut) != null;
    }

    private ActionMode startSuppressedActionMode(
        ActionMode.Callback original,
        int type,
        boolean hasType
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            SuppressedCallback2 wrapped = new SuppressedCallback2(original);
            ActionMode mode = hasType
                ? super.startActionMode(wrapped, type)
                : super.startActionMode(wrapped);
            if (mode != null && !wrapped.allowSystemMenu && mode.getMenu() != null) {
                mode.getMenu().clear();
            }
            return mode;
        }

        SuppressedCallback wrapped = new SuppressedCallback(original);
        ActionMode mode = super.startActionMode(wrapped);
        if (mode != null && !wrapped.allowSystemMenu && mode.getMenu() != null) {
            mode.getMenu().clear();
        }
        return mode;
    }

    private static final class SuppressedCallback2 extends ActionMode.Callback2 {
        private final ActionMode.Callback delegate;
        boolean allowSystemMenu = false;

        SuppressedCallback2(ActionMode.Callback delegate) {
            this.delegate = delegate;
        }

        @Override
        public boolean onCreateActionMode(ActionMode mode, Menu menu) {
            boolean created = delegate.onCreateActionMode(mode, menu);
            if (hasEditableMenuActions(menu)) {
                allowSystemMenu = true;
                return created;
            }
            menu.clear();
            return created;
        }

        @Override
        public boolean onPrepareActionMode(ActionMode mode, Menu menu) {
            boolean prepared = delegate.onPrepareActionMode(mode, menu);
            if (allowSystemMenu || hasEditableMenuActions(menu)) {
                allowSystemMenu = true;
                return prepared;
            }
            menu.clear();
            return false;
        }

        @Override
        public boolean onActionItemClicked(ActionMode mode, MenuItem item) {
            return delegate.onActionItemClicked(mode, item);
        }

        @Override
        public void onDestroyActionMode(ActionMode mode) {
            delegate.onDestroyActionMode(mode);
        }

        @Override
        public void onGetContentRect(ActionMode mode, View view, Rect outRect) {
            if (allowSystemMenu && delegate instanceof ActionMode.Callback2) {
                ((ActionMode.Callback2) delegate).onGetContentRect(mode, view, outRect);
                return;
            }
            outRect.setEmpty();
        }
    }

    private static final class SuppressedCallback implements ActionMode.Callback {
        private final ActionMode.Callback delegate;
        boolean allowSystemMenu = false;

        SuppressedCallback(ActionMode.Callback delegate) {
            this.delegate = delegate;
        }

        @Override
        public boolean onCreateActionMode(ActionMode mode, Menu menu) {
            boolean created = delegate.onCreateActionMode(mode, menu);
            if (hasEditableMenuActions(menu)) {
                allowSystemMenu = true;
                return created;
            }
            menu.clear();
            return created;
        }

        @Override
        public boolean onPrepareActionMode(ActionMode mode, Menu menu) {
            boolean prepared = delegate.onPrepareActionMode(mode, menu);
            if (allowSystemMenu || hasEditableMenuActions(menu)) {
                allowSystemMenu = true;
                return prepared;
            }
            menu.clear();
            return false;
        }

        @Override
        public boolean onActionItemClicked(ActionMode mode, MenuItem item) {
            return delegate.onActionItemClicked(mode, item);
        }

        @Override
        public void onDestroyActionMode(ActionMode mode) {
            delegate.onDestroyActionMode(mode);
        }
    }
}
