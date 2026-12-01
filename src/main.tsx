import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { StoreProvider } from "./store";
import { AppRoutes } from "./routing/AppRoutes";
import "./styles/index.css";
import { StartupScreen } from "./components/StartupScreen";
import { useEffect, useState } from "react";
import "./i18n";
import { Suspense } from "react";

function App() {
  const [showStartup, setShowStartup] = useState(
    () => window.location.pathname === "/",
  );

  useEffect(() => {
    if (!showStartup) return;
    const timer = window.setTimeout(() => setShowStartup(false), 1400);
    return () => window.clearTimeout(timer);
  }, [showStartup]);

  if (showStartup) return <StartupScreen />;

  return (
    <BrowserRouter>
      <StoreProvider>
        <AppRoutes />
      </StoreProvider>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Suspense
      fallback={
        <div className="workspace-loading" role="status">
          Loading Case Diary / কেস ডায়েরি লোড হচ্ছে…
        </div>
      }
    >
      <App />
    </Suspense>
  </React.StrictMode>,
);
