import { mergeConfig } from 'vite'
import base from '../vite.config.js'
export default mergeConfig(base, {
 server: { port: 5178, proxy: { '/api': null } },
 plugins: [{ name: 'result-fixture-route', configureServer(server) {
  server.middlewares.use((req, res, next) => {
   if (req.url?.split('?')[0] === '/quiz/result') req.url = '/scripts/result-fixture.html' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '')
   next()
  })
 } }],
})
