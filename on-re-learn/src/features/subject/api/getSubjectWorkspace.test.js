import test from 'node:test'
import assert from 'node:assert/strict'
import { getSubjectWorkspace } from './getSubjectWorkspace.js'

test('omits blank selections and preserves explicit owned selection', async () => {
  const original = globalThis.fetch
  const urls = []
  try {
    globalThis.fetch = async (url) => { urls.push(url); return Response.json({ grades: [], subjects: [] }) }
    await getSubjectWorkspace('gradeId=&subjectId=')
    await getSubjectWorkspace('gradeId=grade-a&subjectId=subject-a')
    assert.deepEqual(urls, ['/api/subjects/workspace', '/api/subjects/workspace?gradeId=grade-a&subjectId=subject-a'])
  } finally { globalThis.fetch = original }
})

test('does not hide server failure as an empty workspace', async () => {
  const original = globalThis.fetch
  try {
    globalThis.fetch = async () => Response.json({ error: '합성 서버 오류' }, { status: 500 })
    await assert.rejects(getSubjectWorkspace(''), /합성 서버 오류/)
  } finally { globalThis.fetch = original }
})
