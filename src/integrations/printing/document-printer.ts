import { Capacitor, registerPlugin } from "@capacitor/core";

interface NativeDocumentPrintPlugin {
  print(options: { documentName: string }): Promise<void>;
}

const nativeDocumentPrint =
  registerPlugin<NativeDocumentPrintPlugin>("DocumentPrint");

export async function printCurrentDocument(documentName: string) {
  if (Capacitor.isNativePlatform()) {
    await nativeDocumentPrint.print({ documentName });
    return;
  }

  window.print();
}
