import { getCsrfToken } from '../../auth/api/csrfToken.js'

export async function uploadMaterial({ subjectId, week, title, file }, signal) {
  // * CSRF 토큰을 받은 뒤 브라우저가 multipart 경계를 직접 만들도록 FormData를 전송한다.
  const csrf = await getCsrfToken(signal)
  const form = new FormData()
  form.append('subjectId', subjectId)
  form.append('week', String(week))
  form.append('title', title)
  form.append('file', file)
  const response = await fetch('/api/materials', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: form,
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : 'PDF 업로드에 실패했습니다.')
  if (typeof body?.id !== 'string' || typeof body.storagePath !== 'string') {
    throw new Error('업로드 결과가 올바르지 않습니다.')
  }
  return body
}
