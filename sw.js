// Network-only service worker: intentionally never stores sales, tokens or API responses.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
// This POS requires connectivity to authenticate and confirm cloud sales.
