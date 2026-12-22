import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/global.css'
import './styles/layout.css'
import './styles/components.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD && !navigator.webdriver) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`
    const activateIfSafe = (worker: ServiceWorker | null) => {
      if (!worker) return
      // Tránh kích hoạt bản mới khi người dùng đang ở màn Bấm giờ để không làm gián đoạn lượt đo.
      if (document.querySelector('.timer-workspace')) return
      worker.postMessage({ type: 'SKIP_WAITING' })
    }

    navigator.serviceWorker
      .register(swUrl)
      .then((registration) => {
        if (registration.waiting) {
          activateIfSafe(registration.waiting)
        }
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing
          if (!installing) return
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              // Ghi nhận bản mới nhưng không tự reload trang giữa phiên để tránh reset timer.
              activateIfSafe(registration.waiting ?? installing)
            }
          })
        })
      })
      .catch(() => undefined)
  })
}
