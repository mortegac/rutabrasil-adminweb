import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { Amplify } from "aws-amplify";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import outputs from "../amplify_outputs.json";
import { store } from "./stores/store";
import App from "./App";
import "./index.css";
import { reloadOnce } from "@/components/ui/RouteError";

// Tras un despliegue, los chunks viejos dejan de existir: recarga una vez.
window.addEventListener("vite:preloadError", (e) => {
  if (reloadOnce()) e.preventDefault();
});
window.addEventListener("load", () => setTimeout(() => sessionStorage.removeItem("rb-chunk-reload"), 10000));

Amplify.configure(outputs);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
      <ToastContainer position="top-right" autoClose={3000} />
    </Provider>
  </StrictMode>
);
