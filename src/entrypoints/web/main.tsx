import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import {
  findMissingBrowserCapabilities,
  StartupFailurePage,
  UnsupportedBrowserPage,
} from "./browser-capabilities";
import "./styles.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("无法找到应用根节点。");
}

const root = createRoot(rootElement);
const missingCapabilities = findMissingBrowserCapabilities();

if (missingCapabilities.length > 0) {
  root.render(
    <StrictMode>
      <UnsupportedBrowserPage
        missingCapabilities={missingCapabilities}
      />
    </StrictMode>,
  );
} else {
  void import("./supported-app")
    .then(({ SupportedApp }) => {
      root.render(
        <StrictMode>
          <SupportedApp />
        </StrictMode>,
      );
    })
    .catch(() => {
      root.render(
        <StrictMode>
          <StartupFailurePage />
        </StrictMode>,
      );
    });
}
