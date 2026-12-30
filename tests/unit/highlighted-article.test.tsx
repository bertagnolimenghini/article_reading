import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const selectionMenuMocks = vi.hoisted(() => ({
  setNativeSelectionMenuSuppressed: vi.fn(),
}));

vi.mock("../../src/integrations/native/selection-menu", () => ({
  setNativeSelectionMenuSuppressed:
    selectionMenuMocks.setNativeSelectionMenuSuppressed,
}));

import { HighlightedArticle } from "../../src/entrypoints/web/components/highlighted-article";

const sampleContent = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "Curiosity makes reading deeper." }],
    },
  ],
};

function selectWordInEditor(word: string) {
  const docEl = document.querySelector(".reading-document");
  if (!docEl) {
    throw new Error("未找到正文容器");
  }
  const walker = document.createTreeWalker(docEl, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const idx = node.data.indexOf(word);
    if (idx >= 0) {
      const range = document.createRange();
      range.setStart(node, idx);
      range.setEnd(node, idx + word.length);
      range.getBoundingClientRect = () =>
        ({
          left: 120,
          top: 200,
          right: 200,
          bottom: 224,
          width: 80,
          height: 24,
          x: 120,
          y: 200,
          toJSON: () => ({}),
        }) as DOMRect;
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      return node.parentElement ?? docEl;
    }
    node = walker.nextNode() as Text | null;
  }
  throw new Error(`未找到文本：${word}`);
}

describe("HighlightedArticle 选区消失自动收起与触控停靠", () => {
  beforeEach(() => {
    selectionMenuMocks.setNativeSelectionMenuSuppressed.mockReset();
    window.getSelection()?.removeAllRanges();
  });

  it("选中单词后取消选区（灰色选择消失），高亮选择卡会立即关闭", async () => {
    render(
      <HighlightedArticle
        articleContentVersion={1}
        articleId="article-1"
        content={sampleContent}
        highlights={[]}
        highlightsReady
        language="en"
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onInteractionError={vi.fn()}
        onUpdateKind={vi.fn()}
        targetHighlightId={null}
      />,
    );

    await waitFor(() => {
      expect(document.querySelector(".reading-document")).not.toBeNull();
    });

    const target = selectWordInEditor("Curiosity");
    fireEvent.touchStart(target);
    fireEvent.touchEnd(target);

    const toolbar = await screen.findByRole("toolbar", { name: "创建高亮" });
    expect(toolbar).toBeInTheDocument();
    // 触控模式下不设 inline top/left，改为底部居中停靠，避开平板系统菜单
    expect(toolbar.style.top).toBe("");

    // 模拟点击页面其他位置后浏览器清空文字选区并触发 selectionchange
    act(() => {
      window.getSelection()?.removeAllRanges();
      document.dispatchEvent(new Event("selectionchange"));
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("toolbar", { name: "创建高亮" }),
      ).not.toBeInTheDocument();
    });
  });

  it("进入正文编辑模式时解除原生选择菜单隐藏并切换为可编辑，退出时恢复", async () => {
    const onSaveContent = vi.fn().mockResolvedValue(undefined);
    const onCancelEditContent = vi.fn();

    const { rerender } = render(
      <HighlightedArticle
        articleContentVersion={1}
        articleId="article-1"
        content={sampleContent}
        editingContent={false}
        highlights={[]}
        highlightsReady
        language="en"
        onCancelEditContent={onCancelEditContent}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onInteractionError={vi.fn()}
        onSaveContent={onSaveContent}
        onUpdateKind={vi.fn()}
        targetHighlightId={null}
      />,
    );

    await waitFor(() => {
      expect(selectionMenuMocks.setNativeSelectionMenuSuppressed).toHaveBeenLastCalledWith(
        true,
      );
    });

    rerender(
      <HighlightedArticle
        articleContentVersion={1}
        articleId="article-1"
        content={sampleContent}
        editingContent
        highlights={[]}
        highlightsReady
        language="en"
        onCancelEditContent={onCancelEditContent}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onInteractionError={vi.fn()}
        onSaveContent={onSaveContent}
        onUpdateKind={vi.fn()}
        targetHighlightId={null}
      />,
    );

    await waitFor(() => {
      expect(selectionMenuMocks.setNativeSelectionMenuSuppressed).toHaveBeenLastCalledWith(
        false,
      );
      expect(document.querySelector(".reading-document")).toHaveAttribute(
        "contenteditable",
        "true",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "保存正文" }));
    await waitFor(() => {
      expect(onSaveContent).toHaveBeenCalledTimes(1);
    });
  });
});
