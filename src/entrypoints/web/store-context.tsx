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
import { deepSeekKeyStore } from "../../integrations/security/deepseek-key-store";
import type { ApiKeyStore } from "../../shared/ports/api-key-store";
import type { ReadingStore } from "../../shared/ports/reading-store";
import type { Translator } from "../../shared/ports/translator";

interface StoreContextValue {
  store: ReadingStore;
  translator: Translator;
  apiKeyStore: ApiKeyStore;
  revision: number;
  refresh: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: PropsWithChildren) {
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => {
    setRevision((current) => current + 1);
  }, []);

  const value = useMemo(
    () => ({
      store: readingStore,
      translator: new DeepSeekTranslator(deepSeekKeyStore),
      apiKeyStore: deepSeekKeyStore,
      revision,
      refresh,
    }),
    [refresh, revision],
  );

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
