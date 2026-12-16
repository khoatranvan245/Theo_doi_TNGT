import { createExcelStore } from "./excelStore.js";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import "./styles/application.css";

const apiUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
window.TNGT_CREATE_EXCEL_STORE = createExcelStore;
window.TNGT_API_URL = (path = "") => `${apiUrl}${path}`;

createRoot(document.getElementById("root")).render(<App />);
