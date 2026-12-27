export interface ApiKeyStore {
  clearKey(): Promise<void>;
  getKey(): Promise<string | null>;
  hasKey(): Promise<boolean>;
  setKey(value: string): Promise<void>;
}
