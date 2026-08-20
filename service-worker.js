/* Este SW existe apenas para se auto-remover. Nao deve ser registrado novamente
   (veja index.html). Quando o navegador detectar esta nova versao, ele instala,
   ativa e se desregistra, forcando os clientes a recarregar via rede. */
self.addEventListener('install', (e) => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const clients = await self.clients.matchAll({ includeUncontrolled: true });
    await self.registration.unregister();
    clients.forEach((c) => { try { c.navigate(c.url); } catch (_) {} });
  })());
});

self.addEventListener('fetch', (e) => {
  /* sem respondWith: a requisicao segue para a rede normalmente */
});
