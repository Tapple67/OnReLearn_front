import React from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Link } from 'react-router'
import App from '../src/App.jsx'
import '../src/index.css'
const time='2026-10-10T00:00:00Z'
let mode='normal'
let release
let completed=false
const saved=new Map([['m',{selectedIndex:0}],['t',{value:false}],['s',{text:'original'}]])
const events=[]
const items=[
 {id:'m',order:0,type:'mcq',question:'MCQ',choices:['First','Second'],answerKey:{correctIndex:0}},
 {id:'t',order:1,type:'tf',question:'TF',choices:null,answerKey:{correct:false}},
 {id:'s',order:2,type:'short',question:'Short',choices:null,answerKey:{accepted:['original']}},
].map(item=>({...item,points:1,topic:null,explanation:'Synthetic explanation'}))
function log(value) { events.push(value); document.getElementById('events').textContent=events.join(' | ') }
window.fetch=async (url,options={})=>{
 const path=new URL(url,location.href).pathname
 if(path==='/api/auth/csrf') {document.cookie='XSRF-TOKEN=synthetic; path=/';return Response.json({headerName:'X-XSRF-TOKEN'})}
 if(options.method==='POST' && options.headers['X-XSRF-TOKEN']!=='synthetic') throw new Error('Missing CSRF')
 const body=options.body?JSON.parse(options.body):{}
 if(path==='/api/attempt/start') {
  if(mode==='start-fail') return Response.json({error:'Synthetic start failure'},{status:503})
  if(completed || mode==='completed') return Response.json({code:'ALREADY_SUBMITTED',attemptId:'attempt'},{status:409})
  return Response.json({attemptId:'attempt',quizSet:{id:body.quizSetId,title:'Synthetic quiz',items},
   existingAnswers:[...saved].map(([quizItemId,response])=>({quizItemId,response,updatedAt:time}))})
 }
 if(path==='/api/attempt/answer') {
  log('save:'+body.quizItemId+':'+JSON.stringify(body.response))
  if(mode==='delay') await new Promise(resolve=>{release=resolve})
  if(mode==='save-fail' && body.quizItemId==='t') return Response.json({error:'Synthetic save failure'},{status:500})
  if(mode==='conflict') {completed=true;return Response.json({error:'Already submitted'},{status:409})}
  saved.set(body.quizItemId,body.response);return Response.json({ok:true})
 }
 if(path==='/api/attempt/submit') {
  log('submit')
  if(mode==='submit-fail') return Response.json({error:'Synthetic submit failure'},{status:500})
  completed=true
  return Response.json({ok:true,attemptId:'attempt',score:0,maxScore:100})
 }
 if(path==='/api/attempt/result') return Response.json({attempt:{
  id:'attempt',status:'GRADED',score:0,maxScore:100,startedAt:time,submittedAt:time,gradedAt:time,
  quizSet:{id:'set',materialId:'A',title:'Synthetic result',items},
  answers:items.map(item=>({quizItemId:item.id,response:saved.get(item.id),earned:0,isCorrect:false,feedback:null})),
 }})
 throw new Error('Unexpected synthetic request')
}
// eslint-disable-next-line react-refresh/only-export-components -- standalone fixture
function Fixture() {return <>
 <aside><label>Mode <select onChange={e=>{mode=e.target.value}} defaultValue="normal">
 {['normal','start-fail','save-fail','submit-fail','conflict','completed','delay'].map(value=><option key={value}>{value}</option>)}
 </select></label>
 <button onClick={()=>{mode='normal';release?.()}}>Release</button>
 <Link to="/quiz/take?quizSetId=set">Take</Link>{' '}
 <Link to="/quiz/take?quizSetId=other">Other</Link>
 <p id="events" aria-label="Requests"></p>
 </aside><App />
 </>}
const router=createBrowserRouter([{path:'*',element:<Fixture/>}])
createRoot(document.getElementById('root')).render(<React.StrictMode><RouterProvider router={router}/></React.StrictMode>)
