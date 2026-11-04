import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import PdfViewer from '../src/features/record/PdfViewer.jsx'

import pdf from './syntheticPdf.js'
const url = `data:application/pdf;base64,${btoa(pdf)}`
createRoot(document.getElementById('root')).render(<BrowserRouter><h1>합성 PDF 뷰어 시험</h1><PdfViewer url={url} /></BrowserRouter>)

