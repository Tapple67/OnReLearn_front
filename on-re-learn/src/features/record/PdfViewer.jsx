import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import 'react-pdf/dist/Page/AnnotationLayer.css'

// * 브라우저 렌더링 워커는 앱과 함께 배포한다. 백엔드 추출 실행기와는 별개다.
pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

// * zoom이 null이면 패널 폭에 맞춘다. 페이지 이동과 도구 줄은 RecordFile이 관리한다.
export default function PdfViewer({ url, page, zoom, width, onPagesLoaded, onPageLoaded, onPageRendered }) {
  const size = zoom === null ? { width: width || undefined } : { scale: zoom }
  return <section aria-label="PDF 뷰어">
    <Document file={url} onLoadSuccess={({ numPages }) => onPagesLoaded(numPages)}
      loading={<p>PDF를 불러오는 중입니다.</p>}
      error={<p role="alert">PDF를 불러오지 못했습니다. PDF 링크를 다시 받아 주세요.</p>}
      onLoadError={() => onPagesLoaded(0)} onSourceError={() => onPagesLoaded(0)}>
      <Page pageNumber={page} {...size} onLoadSuccess={onPageLoaded} onRenderSuccess={onPageRendered}
        loading={<p>페이지를 표시하는 중입니다.</p>}
        error={<p role="alert">이 페이지를 표시하지 못했습니다.</p>} />
    </Document>
  </section>
}
