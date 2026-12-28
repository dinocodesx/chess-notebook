/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface WindowEventMap {
  "sw-update-available": CustomEvent<ServiceWorkerRegistration>;
}
