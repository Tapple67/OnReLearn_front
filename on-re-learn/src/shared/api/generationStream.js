// * Fetch preserves the existing POST/CSRF contract while consuming incremental SSE events.
export async function readGenerationStream(response, onEvent) {
  if (response.status === 401) throw new Error('로그인이 필요합니다.')
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || '생성 요청에 실패했습니다.')
  }
  if (!response.body) throw new Error('생성 응답을 읽을 수 없습니다.')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = '', result, completed = false
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n')
      let boundary
      while ((boundary = buffer.indexOf('\n\n')) >= 0) {
        const frame = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        const data = frame.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n')
        if (!data) continue
        const event = JSON.parse(data)
        if (event.type === 'error') {
          // * Stage and code are fixed server diagnostics, safe to show so failures can be told apart.
          const detail = [event.stage, event.code].filter(Boolean).join(' · ')
          throw new Error((event.message || '생성이 중단됐습니다.') + (detail ? ` (${detail})` : ''))
        }
        if (event.type === 'done') { result = event.value; completed = true }
        else onEvent(event)
      }
      if (done) break
    }
    if (!completed) throw new Error('생성이 중단됐습니다. 저장된 결과를 확인해 주세요.')
    return result
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}
