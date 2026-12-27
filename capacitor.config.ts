import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.tiko.articlereading",
  appName: "Article Reading",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
