import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Initialize localStorage with default values if not present
if (!localStorage.getItem('vrwiki_user_role')) {
  localStorage.setItem('vrwiki_user_role', 'inspector');
}

createRoot(document.getElementById("root")!).render(<App />);
