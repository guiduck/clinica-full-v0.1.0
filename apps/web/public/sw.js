const NOTIFICATION_FALLBACK = {
  title: "Clínica Full",
  body: "Você tem uma nova atualização.",
  url: "/dashboard",
};

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Dados clínicos e páginas autenticadas não são armazenados em cache neste worker.
self.addEventListener("push", (event) => {
  let payload = NOTIFICATION_FALLBACK;
  try {
    payload = { ...NOTIFICATION_FALLBACK, ...(event.data?.json() ?? {}) };
  } catch {
    payload = { ...NOTIFICATION_FALLBACK, body: event.data?.text() || NOTIFICATION_FALLBACK.body };
  }
  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: "/icons/icon-192.svg",
    badge: "/icons/icon-192.svg",
    data: { url: payload.url },
    tag: payload.tag || "clinica-full-update",
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const requestedUrl = new URL(event.notification.data?.url || "/dashboard", self.location.origin);
  const url = requestedUrl.origin === self.location.origin ? requestedUrl.href : `${self.location.origin}/dashboard`;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = clients.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.focus();
      return existing.navigate(url);
    }
    return self.clients.openWindow(url);
  })());
});
