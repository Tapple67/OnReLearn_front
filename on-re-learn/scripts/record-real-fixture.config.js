import { mergeConfig } from 'vite'
import base from '../vite.config.js'

export default mergeConfig(base, {
  server: { port: 5179, strictPort: true },
  plugins: [{ name: 'record-real-fixture', configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (['/login', '/home', '/subject', '/record'].includes(req.url?.split('?')[0])) {
        req.url = '/scripts/record-real-fixture.html' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '')
      }
      next()
    })
  } }],
})
