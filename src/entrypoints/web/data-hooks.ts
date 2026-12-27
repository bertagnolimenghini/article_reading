import { useEffect, useState } from "react";

import type { Article, Highlight } from "../../shared/domain";
import { useStore } from "./store-context";

interface AsyncState<T> {
  data: T;
  loading: boolean;
  error: string | null;
}

export function useArticles(search = "") {
  const { store, revision } = useStore();
  const [state, setState] = useState<AsyncState<Article[]>>({
    data: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    void store
      .listArticles(search)
      .then((articles) => {
        if (active) {
          setState({ data: articles, loading: false, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            data: [],
            loading: false,
            error: error instanceof Error ? error.message : "读取文章失败。",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [revision, search, store]);

  return state;
}

export function useArticle(articleId: string | undefined) {
  const { store, revision } = useStore();
  const [state, setState] = useState<AsyncState<Article | undefined>>({
    data: undefined,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;

    if (!articleId) {
      setState({ data: undefined, loading: false, error: "缺少文章 ID。" });
      return;
    }

    setState((current) => ({ ...current, loading: true, error: null }));
    void store
      .getArticle(articleId)
      .then((article) => {
        if (active) {
          setState({ data: article, loading: false, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            data: undefined,
            loading: false,
            error: error instanceof Error ? error.message : "读取文章失败。",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [articleId, revision, store]);

  return state;
}

export function useArticleHighlights(articleId: string | undefined) {
  const { store, revision } = useStore();
  const [state, setState] = useState<AsyncState<Highlight[]>>({
    data: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;

    if (!articleId) {
      setState({ data: [], loading: false, error: null });
      return;
    }

    setState((current) => ({
      ...current,
      loading: current.data.length === 0,
      error: null,
    }));
    void store
      .listHighlightsByArticle(articleId)
      .then((highlights) => {
        if (active) {
          setState({ data: highlights, loading: false, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            data: [],
            loading: false,
            error: error instanceof Error ? error.message : "读取高亮失败。",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [articleId, revision, store]);

  return state;
}

export function useAllHighlights() {
  const { store, revision } = useStore();
  const [state, setState] = useState<AsyncState<Highlight[]>>({
    data: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    void store
      .listHighlights()
      .then((highlights) => {
        if (active) {
          setState({ data: highlights, loading: false, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            data: [],
            loading: false,
            error: error instanceof Error ? error.message : "读取高亮失败。",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [revision, store]);

  return state;
}
