// Service Worker cho Rubik Trainer (template dùng để scripts/generate-sw.mjs sinh dist/sw.js).
// - Cache-First cho tài nguyên precache cùng origin (GET).
// - Network-First fallback index.html (đã cache) cho điều hướng (navigation).
// - KHÔNG intercept và KHÔNG cache *.mp4 (kể cả runtime) để tránh phình cache ~90 MB.
// - Chỉ cache response HTTP 200; dọn cache cũ trong activate; skipWaiting an toàn qua message.

const CACHE_PREFIX = 'rubik-trainer-precache-'
const CACHE_VERSION = 'dev' // __SW_CACHE_VERSION__
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`
const PRECACHE_URLS = [] // __SW_PRECACHE_URLS__

function isMp4Request(url) {
  return url.pathname.toLowerCase().endsWith('.mp4')
}

function getPrecacheUrlSet() {
  return new Set(PRECACHE_URLS.map((entry) => new URL(entry, self.registration.scope).href))
}

async function networkFirstNavigation(request) {
  const scopeRootUrl = new URL('./', self.registration.scope).href
  const indexUrl = new URL('./index.html', self.registration.scope).href
  try {
    const response = await fetch(request)
    if (response && response.status === 200 && response.type === 'basic') {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(indexUrl, response.clone())
    }
    return response
  } catch {
    const cache = await caches.open(CACHE_NAME)
    const cachedIndex = await cache.match(indexUrl, { ignoreVary: true })
    if (cachedIndex) return cachedIndex
    const cachedRoot = await cache.match(scopeRootUrl, { ignoreVary: true })
    if (cachedRoot) return cachedRoot
    return new Response('Bạn đang ngoại tuyến và trang chưa được lưu sẵn.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
}

async function cacheFirstPrecached(request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request, { ignoreVary: true })
  if (cached) return cached

  const response = await fetch(request)
  // Chỉ lưu khi phản hồi đầy đủ HTTP 200 (tránh 206 partial hay lỗi mạng).
  if (response && response.status === 200 && response.type === 'basic') {
    await cache.put(request, response.clone())
  }
  return response
}

self.addEventListener('install', (event) => {
  if (PRECACHE_URLS.length === 0) return
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  // Chỉ skipWaiting khi client báo an toàn (không đang mở màn Bấm giờ).
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void self.skipWaiting()
  }
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  let url
  try {
    url = new URL(request.url)
  } catch {
    return
  }

  if (url.origin !== self.location.origin) return

  // Không intercept/cache video .mp4 và API nội bộ; video đi thẳng mạng.
  if (isMp4Request(url) || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request))
    return
  }

  const precacheSet = getPrecacheUrlSet()
  if (precacheSet.has(url.href)) {
    event.respondWith(cacheFirstPrecached(request))
  }
})
