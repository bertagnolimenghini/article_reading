import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import { readingStore } from "../../integrations/storage";
import { DeepSeekTranslator } from "../../integrations/ai/deepseek-translator";
import { httpPageFetcher } from "../../integrations/http/page-fetcher";
import { aiConfigStore } from "../../integrations/security/ai-config-store";
import { deepSeekKeyStore } from "../../integrations/security/deepseek-key-store";
import type { AiConfigStore } from "../../shared/ports/ai-config-store";
import type { ApiKeyStore } from "../../shared/ports/api-key-store";
import type { PageFetcher } from "../../shared/ports/page-fetcher";
import type { ReadingStore } from "../../shared/ports/reading-store";
import type { TranscriptCorrector } from "../../shared/ports/transcript-corrector";
import type { Translator } from "../../shared/ports/translator";

interface StoreContextValue {
  store: ReadingStore;
  translator: Translator;
  transcriptCorrector: TranscriptCorrector;
  pageFetcher: PageFetcher;
  apiKeyStore: ApiKeyStore;
  aiConfigStore: AiConfigStore;
  revision: number;
  refresh: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: PropsWithChildren) {
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => {
    setRevision((current) => current + 1);
  }, []);

  const value = useMemo(() => {
    const translator = new DeepSeekTranslator(deepSeekKeyStore, aiConfigStore);
    return {
      store: readingStore,
      translator,
      transcriptCorrector: translator,
      pageFetcher: httpPageFetcher,
      apiKeyStore: deepSeekKeyStore,
      aiConfigStore,
      revision,
      refresh,
    };
  }, [refresh, revision]);

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const value = useContext(StoreContext);

  if (!value) {
    throw new Error("useStore 必须在 StoreProvider 内使用。");
  }

  return value;
}
