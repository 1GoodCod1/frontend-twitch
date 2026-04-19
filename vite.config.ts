import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/** В dev подавляет логи Vite "ws proxy error" / "ws proxy socket error" при закрытии сокета */
function suppressWsProxyErrors() {
  return {
    name: 'suppress-ws-proxy-errors',
    configureServer() {
      const orig = console.error
      console.error = (...args: unknown[]) => {
        const s = args.map((a) => (typeof a === 'string' ? a : (a as Error)?.message ?? '')).join(' ')
        if (s.includes('[vite] ws proxy') || /ECONNABORTED|ECONNRESET|ECONNREFUSED/i.test(s)) return
        orig.apply(console, args)
      }
    },
  }
}

/** В Docker dev укажите DEV_PROXY_TARGET=http://api:3000 или http://host.docker.internal:3000 */
const devProxyTarget = process.env.DEV_PROXY_TARGET ?? 'http://localhost:3000'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), suppressWsProxyErrors()],
  server: {
    port: 3001,
    proxy: {
      '/auth': {
        target: devProxyTarget,
        changeOrigin: true,
        secure: false,
        // НЕ проксировать /auth/callback — это фронтовый роут для React Router
        bypass(req) {
          if (req.url === '/auth/callback' || req.url?.startsWith('/auth/callback?')) {
            return '/index.html'; // Отдаём SPA для обработки React Router
          }
          return undefined; // Остальные /auth/* идут на бэкенд
        },
      },
      '/api': {
        target: devProxyTarget,
        changeOrigin: true,
        secure: false,
      },
      '/admin': {
        target: devProxyTarget,
        changeOrigin: true,
        secure: false,
        // Навигация браузера на /admin, /admin/users и т.д. должна отдавать SPA.
        // XHR react-admin на /admin/users?filter=... — Accept: application/json → прокси на API.
        bypass(req) {
          const accept = req.headers.accept ?? '';
          if (accept.includes('text/html')) {
            return '/index.html';
          }
          return undefined;
        },
      },
      '/socket.io': {
        target: devProxyTarget,
        changeOrigin: true,
        ws: true,
        configure: (proxy) => {
          // Не логируем ошибки закрытия WS (logout/disconnect) — они ожидаемы
          proxy.on('error', () => {});
        },
      },
    },
  },
})
