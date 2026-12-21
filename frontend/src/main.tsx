import React from "react";
import ReactDOM from "react-dom/client";
import { composeApp } from "./app/composition/compose-app";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element was not found");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>{composeApp()}</React.StrictMode>,
);
