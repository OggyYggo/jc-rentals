let registrationPromise: Promise<ServiceWorkerRegistration> | undefined;

export function ensureServiceWorker() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  registrationPromise ??= navigator.serviceWorker.getRegistration("/")
    .then((existing) => existing ?? navigator.serviceWorker.register("/sw.js", { scope: "/" }))
    .finally(() => { registrationPromise = undefined; });
  return registrationPromise;
}
