import { mergeConfig } from 'vite'
import base from '../vite.config.js'
export default mergeConfig(base, { server: { port: 5178, proxy: { '/api': null } },
 plugins: [{name:'take-fixture',configureServer(server) {
 server.middlewares.use((req,res,next) => {
 if (['/quiz/take','/quiz/result'].includes(req.url?.split('?')[0])) req.url='/scripts/take-fixture.html'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):'')
 next()
 })
 }}],
})
