import test from 'node:test'
import assert from 'node:assert/strict'
import { persistAnswers } from './persistAnswers.js'

test('saves changed answers sequentially before allowing submission', async () => {
 const items = [{id:'a'}, {id:'b'}, {id:'c'}]
 const responses = new Map([['a',{value:false}],['b',{selectedIndex:0}],['c',{text:''}]])
 const saved = new Map([['c',{text:''}]])
 const events = []
 await persistAnswers('attempt',items,responses,saved,(id,value) => {
  events.push('ack:'+id); saved.set(id,value)
 },new AbortController().signal, async (id,item,response) => {
  events.push('save:'+item.id); assert.deepEqual(response,responses.get(item.id))
 })
 events.push('submit')
 assert.deepEqual(events,['save:a','ack:a','save:b','ack:b','submit'])
})

test('failure preserves acknowledged progress and stops later saves/submission; retry resumes', async () => {
 const items = [{id:'a'}, {id:'b'}, {id:'c'}]
 const responses = new Map(items.map(item => [item.id,{text:item.id}]))
 const saved = new Map()
 const ack = (id,value) => saved.set(id,value)
 const calls = []
 await assert.rejects(persistAnswers('attempt',items,responses,saved,ack,new AbortController().signal,
  async (id,item) => { calls.push(item.id); if(item.id==='b') throw new Error('failed') }),/failed/)
 assert.deepEqual(calls,['a','b'])
 assert.deepEqual([...saved.keys()],['a'])
 await persistAnswers('attempt',items,responses,saved,ack,new AbortController().signal,async (id,item) => { calls.push(item.id) })
 assert.deepEqual(calls,['a','b','b','c'])
 assert.deepEqual(saved,responses)
})
