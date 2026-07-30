import { BrowserRouter } from "react-router-dom";

import { App } from "./app";
import { StoreProvider } from "./store-context";

export function SupportedApp() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <App />
      </StoreProvider>
    </BrowserRouter>
  );
}
