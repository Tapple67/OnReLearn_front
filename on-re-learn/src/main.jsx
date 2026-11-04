import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// * 노트 저장 전 뒤로가기까지 보호할 수 있도록 데이터 라우터를 사용한다.
import { createBrowserRouter, RouterProvider } from 'react-router'
import './index.css'
import App from './App.jsx'

const root = document.getElementById('root')
if (!root) throw new Error('앱 시작 요소를 찾지 못했습니다.')
const router = createBrowserRouter([{ path: '*', element: <App /> }])

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
