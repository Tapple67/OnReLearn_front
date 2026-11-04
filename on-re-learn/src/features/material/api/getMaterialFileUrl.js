export async function getMaterialFileUrl(materialId, signal) {
  const response = await fetch(`/api/materials/file_url?materialId=${encodeURIComponent(materialId)}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : 'PDF 열기 링크를 받지 못했습니다.')
  // ! 서명 URL은 단기 접근 권한이므로 HTTPS만 새 탭에 전달하고 저장하거나 로그에 남기지 않는다.
  if (typeof body?.signedUrl !== 'string') throw new Error('PDF 열기 링크 형식이 올바르지 않습니다.')
  let url
  try {
    url = new URL(body.signedUrl)
  } catch {
    throw new Error('PDF 열기 링크 형식이 올바르지 않습니다.')
  }
  if (url.protocol !== 'https:') throw new Error('안전하지 않은 PDF 열기 링크입니다.')
  return url.href
}
