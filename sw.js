/* Service worker — ติดตั้งเป็นแอป (PWA)
   • แคชเฉพาะ "ตัวเว็บ" (หน้า HTML, รูปใน assets/, ไอคอน) ให้เปิดเร็วและเปิดได้แม้สัญญาณหลุด
   • ไม่แคชข้อมูลจากโดเมนอื่น (โทรมาตร, สภาพอากาศ, แผนที่พื้นหลัง, ฟอนต์) — ผ่านเครือข่ายเสมอ เพื่อไม่ให้ตัวเลขเก่าดูเหมือนข้อมูลสด
   • หน้า HTML (รวมหน้าแผนที่/ฉากที่เปิดใน iframe) = network-first, assets/ (ชื่อไฟล์เป็น hash) = cache-first
   ถ้าแก้ไฟล์นี้ ให้เปลี่ยน VERSION เพื่อล้างแคชเก่า */
const VERSION = "sal-pwa-v1";
const PAGES = VERSION + "-pages", ASSETS = VERSION + "-assets";
const BASE = self.registration.scope;
const MAX_ASSETS = 160;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES)
    .then((c) => c.addAll([BASE, BASE + "manifest.webmanifest", BASE + "icons/icon-192.png"]))
    .catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
async function trim(name, max) {
  const c = await caches.open(name), ks = await c.keys();
  for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]);
}
const pageKey = (u) => { const x = new URL(u); x.search = ""; x.hash = ""; if (x.pathname.endsWith("/")) x.pathname += "index.html"; return x.href; };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate" || req.destination === "document" || req.destination === "iframe") {
    const key = pageKey(req.url);
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const cp = res.clone(); caches.open(PAGES).then((c) => c.put(key, cp)); }
      return res;
    }).catch(() => caches.match(key).then((r) => r || caches.match(BASE + "index.html")).then((r) => r || caches.match(BASE))));
    return;
  }
  if (url.pathname.includes("/assets/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const cp = res.clone(); caches.open(ASSETS).then((c) => c.put(req, cp)).then(() => trim(ASSETS, MAX_ASSETS)); }
      return res;
    })));
    return;
  }
  e.respondWith(caches.open(PAGES).then((c) => c.match(req).then((hit) => {
    const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
