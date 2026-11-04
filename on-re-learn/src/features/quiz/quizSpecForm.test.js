import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultQuizCounts, parseQuizCounts } from './quizSpecForm.js'

test('defaults and custom counts preserve zero and produce numeric API fields', () => {
 assert.deepEqual(parseQuizCounts(defaultQuizCounts), {mcqCount:6,tfCount:3,shortCount:1})
 assert.deepEqual(parseQuizCounts({mcqCount:' 0 ',tfCount:'2',shortCount:'05'}), {mcqCount:0,tfCount:2,shortCount:5})
 assert.equal(parseQuizCounts({mcqCount:'2147483647',tfCount:'0',shortCount:'0'}).mcqCount,2147483647)
 assert.equal(defaultQuizCounts.mcqCount,'6')
})
test('invalid input and empty/overflow totals do not become another composition', () => {
 for (const invalid of ['', ' ', '-1', '1.5', '1e2', 'Infinity', 'NaN', '2147483648', '9007199254740993']) {
  assert.throws(()=>parseQuizCounts({...defaultQuizCounts,mcqCount:invalid}))
 }
 assert.throws(()=>parseQuizCounts({mcqCount:'0',tfCount:'0',shortCount:'0'}))
 assert.throws(()=>parseQuizCounts({mcqCount:'2147483647',tfCount:'1',shortCount:'0'}))
})
