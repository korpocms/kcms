import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/presentation/app";
import "./app/presentation/style.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element was not found");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
