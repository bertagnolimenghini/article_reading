export interface WordExplanation {
  phonetic?: string | undefined;
  meaning: string;
}

export interface AiConnectionTestResult {
  providerName: string;
  model: string;
  reply: string;
}

export interface Translator {
  translate(
    prefixText: string,
    selectedText: string,
    suffixText: string,
  ): Promise<string>;

  explainWord?(
    word: string,
    sentence: string,
  ): Promise<WordExplanation>;

  explainWords?(
    items: Array<{ word: string; sentence: string }>,
  ): Promise<Map<string, WordExplanation>>;

  testConnection?(): Promise<AiConnectionTestResult>;
}
