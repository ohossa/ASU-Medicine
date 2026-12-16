import { PortalEntry } from "./PortalEntry";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import "./styles/index.css";
import { ErrorBoundary } from "./app/components/ErrorBoundary";
import { initWebVitals } from "./app/lib/vitals";
import { initAnalytics, trackWebVitalsTelemetry } from "./app/lib/analytics";

// 1. Initialize Google Analytics 4 & Search Console telemetry suite
initAnalytics();

// 2. Initialize Core Web Vitals performance tracker with GA4 telemetry forwarding
initWebVitals((metric) => {
  trackWebVitalsTelemetry(metric);
});

// Remove the update marker once the app entry and its dependencies have loaded.
document.documentElement.setAttribute("data-app-entry-loaded", "");
const entryUrl = new URL(window.location.href);
if (entryUrl.searchParams.has("asu_reload")) {
  entryUrl.searchParams.delete("asu_reload");
  window.history.replaceState(window.history.state, "", entryUrl);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <PortalEntry />
      <Analytics />
    </ErrorBoundary>
  </StrictMode>,
);

// 2. Service Worker registration & background lifecycle listeners
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        console.log(
          "ServiceWorker registration successful with scope: ",
          registration.scope,
        );

        // Notify client if an updated worker is already waiting
        if (registration.waiting) {
          window.dispatchEvent(
            new CustomEvent("asu:sw-update-available", {
              detail: { registration },
            }),
          );
        }

        registration.addEventListener("updatefound", () => {
          const installingWorker = registration.installing;
          if (installingWorker) {
            installingWorker.addEventListener("statechange", () => {
              if (
                installingWorker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                window.dispatchEvent(
                  new CustomEvent("asu:sw-update-available", {
                    detail: { registration },
                  }),
                );
              }
            });
          }
        });

        // Listen for explicit apply requests from UI
        window.addEventListener("asu:apply-update", () => {
          if (registration.waiting) {
            registration.waiting.postMessage({ type: "SKIP_WAITING" });
          }
        });

        // Proactively check for service worker updates on page load, focus, and visibility
        registration
          .update()
          .catch((err) => console.warn("Failed to check for sw update:", err));

        window.addEventListener("focus", () => {
          registration.update().catch(() => {});
        });

        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            registration.update().catch(() => {});
          }
        });
      })
      .catch((err) => {
        console.error("ServiceWorker registration failed: ", err);
      });
  });
}
