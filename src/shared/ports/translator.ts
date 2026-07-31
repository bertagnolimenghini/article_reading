export interface Translator {
  translate(
    prefixText: string,
    selectedText: string,
    suffixText: string,
  ): Promise<string>;
}
