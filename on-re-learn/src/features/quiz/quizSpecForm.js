export const defaultQuizCounts = { mcqCount: '6', tfCount: '3', shortCount: '1' }

export function parseQuizCounts(values) {
 const spec = {}
 for (const key of Object.keys(defaultQuizCounts)) {
  const raw = values[key]
  // ! Empty input is not zero; never silently change the requested composition.
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
   throw new Error('각 문항 수에 0 이상의 정수를 입력해 주세요.')
  }
  const value = Number(raw.trim())
  if (!Number.isSafeInteger(value) || value > 2147483647) throw new Error('문항 수가 허용 범위를 초과했습니다.')
  spec[key] = value
 }
 const total = spec.mcqCount + spec.tfCount + spec.shortCount
 if (total < 1 || total > 2147483647) throw new Error('전체 문항 수는 1 이상 2147483647 이하여야 합니다.')
 return spec
}
