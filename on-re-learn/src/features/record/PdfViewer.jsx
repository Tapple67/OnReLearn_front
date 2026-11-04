import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import 'react-pdf/dist/Page/AnnotationLayer.css'

// * 브라우저 렌더링 워커는 앱과 함께 배포한다. 백엔드 추출 실행기와는 별개다.
pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

export default function PdfViewer({ url, onPagesLoaded, onPageRendered, sidebarOpen, onToggleSidebar, onClose }) {
  const [params, setParams] = useSearchParams()
  const [pages, setPages] = useState(0)
  const [scale, setScale] = useState(1)
  const requested = Number(params.get('page') || 1)
  const validPage = Number.isSafeInteger(requested) && requested > 0 ? requested : 1
  const page = pages ? Math.min(validPage, pages) : validPage

  function changePage(next) {
    if (!pages || next < 1 || next > pages) return
    const query = new URLSearchParams(params)
    query.set('page', String(next))
    setParams(query)
  }

  return <section aria-label="PDF 뷰어">
    <div className="legacy-viewer-heading"><div><button type="button" onClick={onToggleSidebar}>{sidebarOpen ? '자료함 숨기기' : '>'}</button><button type="button" onClick={onClose}>닫기</button></div><strong>수업파일 <small>Page: {page}</small></strong><span /></div>
    <div>
      <button type="button" aria-label="PDF 축소" disabled={scale <= .2} onClick={() => setScale((v) => Math.max(.2, Number((v - .2).toFixed(1))))}>−</button>
      <span>{Math.round(scale * 100)}%</span>
      <button type="button" aria-label="PDF 확대" disabled={scale >= 3} onClick={() => setScale((v) => Math.min(3, Number((v + .2).toFixed(1))))}>+</button>
      <button type="button" disabled={!pages || page <= 1} onClick={() => changePage(page - 1)}>이전</button>
      <button type="button" disabled={!pages || page >= pages} onClick={() => changePage(page + 1)}>다음</button>
      <span>{pages ? `${page} / ${pages}` : '페이지 확인 중'}</span>
    </div>
    <div style={{ overflow: 'auto', maxWidth: '100%', maxHeight: '75vh' }}>
      <Document file={url} onLoadSuccess={({ numPages }) => { setPages(numPages); onPagesLoaded?.(numPages) }}
        loading={<p>PDF를 불러오는 중입니다.</p>}
        error={<p role="alert">PDF를 불러오지 못했습니다. PDF 링크를 다시 받아 주세요.</p>}
        onLoadError={() => setPages(0)} onSourceError={() => setPages(0)}>
        {pages > 0 && <Page pageNumber={page} scale={scale} onRenderSuccess={onPageRendered}
          loading={<p>페이지를 표시하는 중입니다.</p>}
          error={<p role="alert">이 페이지를 표시하지 못했습니다.</p>} />}
      </Document>
    </div>
  </section>
}
