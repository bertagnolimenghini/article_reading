/// <reference types="vite/client" />

declare module "*.module.css" {
  const classes: Record<string, string>;
  export default classes;
}

declare module "*.css";

declare const __ARTICLE_READING_DESKTOP_DEEPSEEK_API_KEY__: string;
