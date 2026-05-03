import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** После сборки подставляет канонический домен в robots.txt и sitemap.xml */
function siteSeoPlugin(): Plugin {
  const siteUrl = (process.env.VITE_PUBLIC_SITE_URL ?? 'https://vibeloot.live').replace(/\/$/, '')
  return {
    name: 'site-seo',
    closeBundle() {
      const dist = path.resolve(__dirname, 'dist')
      if (!fs.existsSync(dist)) return
      const robots = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`
      const urls: { path: string; changefreq: string; priority: string }[] = [
        { path: '/', changefreq: 'weekly', priority: '1.0' },
        { path: '/privacy', changefreq: 'monthly', priority: '0.6' },
        { path: '/login', changefreq: 'monthly', priority: '0.4' },
        { path: '/streamer/login', changefreq: 'monthly', priority: '0.4' },
      ]
      const urlBlocks = urls
        .map((u) => {
          const loc = u.path === '/' ? `${siteUrl}/` : `${siteUrl}${u.path}`
          return `  <url>\n    <loc>${loc}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
        })
        .join('\n')
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlBlocks}\n</urlset>\n`
      fs.writeFileSync(path.join(dist, 'robots.txt'), robots)
      fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap)
    },
  }
}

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
  plugins: [react(), suppressWsProxyErrors(), siteSeoPlugin()],
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('react-admin') || id.includes('@mui') || id.includes('ra-') || id.includes('@emotion')) return 'vendor-admin'
          if (id.includes('lottie')) return 'vendor-lottie'
          if (id.includes('@twurple')) return 'vendor-twurple'
          if (id.includes('socket.io')) return 'vendor-socket'
          if (id.includes('react-router')) return 'vendor-router'
          if (id.includes('react-dom')) return 'vendor-react-dom'
          if (id.includes('/react/') || id.match(/[\\/]react[\\/]/)) return 'vendor-react'
          if (id.includes('axios')) return 'vendor-axios'
          if (id.includes('date-fns')) return 'vendor-date'
          return 'vendor'
        },
      },
    },
  },
  server: {
    port: 3001,
    // Явный polling, если задано (дублирует CHOKIDAR_* для надёжности в Docker Desktop / OneDrive)
    watch:
      process.env.CHOKIDAR_USEPOLLING === 'true'
        ? { usePolling: true, interval: Number(process.env.CHOKIDAR_INTERVAL) || 300 }
        : undefined,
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
