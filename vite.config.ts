import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function apiPreconnectPlugin(): Plugin {
  return {
    name: 'api-preconnect',
    transformIndexHtml() {
      const apiUrl = (process.env.VITE_API_URL || '').replace(/\/$/, '')
      if (!apiUrl.startsWith('https://')) return []
      return [
        { tag: 'link', attrs: { rel: 'preconnect', href: apiUrl, crossOrigin: 'anonymous' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'dns-prefetch', href: apiUrl }, injectTo: 'head' },
      ]
    },
  }
}

function siteSeoPlugin(): Plugin {
  const siteUrl = (process.env.VITE_PUBLIC_SITE_URL ?? 'https://1mpstudio.xyz').replace(/\/$/, '')
  return {
    name: 'site-seo',
    closeBundle() {
      const dist = path.resolve(__dirname, 'dist')
      if (!fs.existsSync(dist)) return
      const robots = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`
      const urls: { path: string; changefreq: string; priority: string }[] = [
        { path: '/', changefreq: 'weekly', priority: '1.0' },
        { path: '/draw', changefreq: 'weekly', priority: '0.9' },
        { path: '/leaderboard', changefreq: 'daily', priority: '0.8' },
        { path: '/fairness/how', changefreq: 'monthly', priority: '0.7' },
        { path: '/search', changefreq: 'weekly', priority: '0.8' },
        { path: '/privacy', changefreq: 'monthly', priority: '0.6' },
        { path: '/terms', changefreq: 'monthly', priority: '0.6' },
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

const destProxyTarget = process.env.DEV_PROXY_TARGET ?? 'http://localhost:3000'

const nestHttpProxy = {
  target: destProxyTarget,
  changeOrigin: true,
  secure: false,
} as const

/** Nest HTTP prefixes the SPA calls on the same origin in dest (empty VITE_API_URL). */
const nestApiPrefixes = [
  '/giveaways',
  '/winners',
  '/notes',
  '/deposits',
  '/streamer-airdrop',
  '/skin-drops',
  '/sites',
  '/streamer-blocks',
  '/streamer-assistant',
  '/channel-bot',
  '/public',
  // Только API зрителя: сама страница /fairness остаётся у фронта
  '/fairness/viewer',
  '/participants',
  '/users',
  '/streamers',
  '/twitch-chat',
  '/extension',
  '/webhooks',
  '/monitoring',
  '/metrics',
]

export default defineConfig({
  plugins: [react(), apiPreconnectPlugin(), suppressWsProxyErrors(), siteSeoPlugin()],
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
    watch:
      process.env.CHOKIDAR_USEPOLLING === 'true'
        ? { usePolling: true, interval: Number(process.env.CHOKIDAR_INTERVAL) || 300 }
        : undefined,
    proxy: {
      '/auth': {
        ...nestHttpProxy,
        bypass(req) {
          if (req.url === '/auth/callback' || req.url?.startsWith('/auth/callback?')) {
            return '/index.html'
          }
          return undefined
        },
      },
      '/api': nestHttpProxy,
      '/admin': {
        ...nestHttpProxy,
        bypass(req) {
          const accept = req.headers.accept ?? ''
          if (accept.includes('text/html')) {
            return '/index.html'
          }
          return undefined
        },
      },
      '/socket.io': {
        ...nestHttpProxy,
        ws: true,
        configure: (proxy) => {
          proxy.on('error', () => {})
        },
      },
      ...Object.fromEntries(nestApiPrefixes.map((prefix) => [prefix, nestHttpProxy])),
    },
  },
})
