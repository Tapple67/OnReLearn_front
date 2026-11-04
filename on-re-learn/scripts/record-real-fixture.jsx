import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import App from '../src/App.jsx'
import pdf from './syntheticPdf.js'
import '../src/index.css'

const originalFetch = globalThis.fetch.bind(globalThis)
globalThis.fetch = async (input, options = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.origin)
  if (url.origin === 'https://record-fixture.invalid') {
    return new Response(pdf, { headers: { 'Content-Type': 'application/pdf',
      'Content-Length': String(pdf.length) } })
  }
  const response = await originalFetch(input, options)
  if (url.pathname !== '/api/materials/file_url' || !response.ok) return response
  const body = await response.json()
  // ! The real Spring signing call must succeed; only the browser-facing HTTP fixture URL is replaced.
  if (typeof body.signedUrl !== 'string'
      || !body.signedUrl.startsWith('http://127.0.0.1:18085/storage/v1/object/sign/materials/')) {
    throw new Error('Unexpected synthetic signed URL')
  }
  return Response.json({ signedUrl: 'https://record-fixture.invalid/synthetic.pdf' })
}

const router = createBrowserRouter([{ path: '*', element: <App /> }])
createRoot(document.getElementById('root')).render(<RouterProvider router={router} />)
