import { chromium } from 'file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const stage = process.argv[2] || 'before';
const browser = await chromium.launch({headless:true, executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page = await browser.newPage();
let processingMode = 'DONE';
await page.route('**/*', async route => {
 const url = new URL(route.request().url());
 if (!url.pathname.startsWith('/api/')) {
   const file = url.pathname.startsWith('/assets/') ? 'dist/assets/'+url.pathname.split('/').pop() : 'dist/index.html';
   const contentType = file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'application/javascript' : 'text/html';
   return route.fulfill({body:await readFile(file),contentType});
 }
 const path = new URL(route.request().url()).pathname;
 let body = [];
 if(path === '/api/subjects/workspace') body={grades:[{id:'g1',year:2026,term:2},{id:'g2',year:2026,term:1}],subjects:[{id:'s1',name:'데이터베이스 시스템'},{id:'s2',name:'운영체제와 컴퓨터 시스템의 구조를 이해하는 심화 학습 과목'},{id:'s3',name:'자료구조'}],selectedGradeId:'g1',selectedSubjectId:'s1'};
 if(path === '/api/materials/status') body={materialId:url.searchParams.get('materialId'),status:processingMode,attempts:1,maxAttempts:3};
 if(path === '/api/materials') body=[{id:'m1',week:1,title:'관계형 데이터베이스와 SQL 기초'},{id:'m2',week:2,title:'트랜잭션과 동시성 제어: 긴 파일 제목이 표시되는 학습 자료'}];
 if(path === '/api/summary/summaries') body={summary:{summaryId:'sum1',sourceHash:'fixture',content:'관계형 데이터베이스는 테이블을 통해 데이터를 관리합니다.',adaptive:'',reused:false}};
 if(path === '/api/quiz/quiz-sets') body={quizSets:[{id:'q1',title:'관계형 모델과 기본 SQL 복습',createdAt:'2026-11-01T10:00:00Z',itemCount:3,latestAttempt:null}]};
 if(path === '/api/materials/status' && processingMode === 'error') return route.fulfill({status:503,json:{error:'합성 상태 조회 실패'}});
 await route.fulfill({json:body});
});
await mkdir('.hallmark/'+stage,{recursive:true});
const report=[];
for(const width of [1440,1920,1024,768,390,320]) {
 await page.setViewportSize({width,height:900});
 await page.goto('http://hallmark.test/subject?gradeId=g1&subjectId=s1&materialId=m1');
 await page.locator('.legacy-content-card h3').last().waitFor({state:'attached'});
 await page.screenshot({path:`.hallmark/${stage}/${width}.png`,fullPage:true});
 if([1440,390,320].includes(width)) {
   const menu=page.getByLabel('관계형 데이터베이스와 SQL 기초 파일 작업 메뉴');
   await menu.click();
   await page.getByText('텍스트 추출 완료',{exact:true}).first().waitFor();
   await page.screenshot({path:`.hallmark/${stage}/${width}-file-menu.png`,fullPage:true});
   await menu.click();
 }

 if(width===390) {
   await page.getByRole('button',{name:'컨텐츠',exact:true}).click();
   await page.screenshot({path:`.hallmark/${stage}/390-content.png`,fullPage:true});
   await page.getByRole('button',{name:'학기/과목',exact:true}).click();
   await page.screenshot({path:`.hallmark/${stage}/390-subjects.png`,fullPage:true});
 }

 report.push(await page.evaluate(() => ({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,panels:[...document.querySelectorAll('.workspace-columns>.workspace-panel')].map(p=>({width:p.getBoundingClientRect().width,visible:getComputedStyle(p).display!=='none'}))})));
}
await writeFile(`.hallmark/${stage}/report.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
await page.setViewportSize({width:1440,height:900});
await page.goto('http://hallmark.test/subject?gradeId=g1&subjectId=s1&materialId=m1');
await page.locator('.legacy-content-card h3').last().waitFor();
if(stage.startsWith('coral') || stage.startsWith('almanac')) {
 const selectedStyles=await page.locator('.legacy-grade-grid button[aria-pressed=true], .workspace-tabs button[aria-pressed=true], .workspace-header a[aria-current=page], .workspace-items>li:has([aria-current=page])').evaluateAll(elements=>elements.map(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,fontWeight:getComputedStyle(el).fontWeight})));
 const chroma=color=>Number(color.match(/oklch\([^ ]+ ([^ ]+)/)?.[1] ?? 1);
 if(selectedStyles.some(style=>chroma(style.background)>.03)) throw Error('selected background is too saturated: '+JSON.stringify(selectedStyles));
 const grade=page.locator('.legacy-grade-grid button[aria-pressed=true]');
 await grade.hover();
 const hovered=await grade.evaluate(el=>getComputedStyle(el).backgroundColor);
 if(chroma(hovered)>.03) throw Error('selected hover is too saturated: '+hovered);
 await grade.focus();
 const focus=await grade.evaluate(el=>({style:getComputedStyle(el).outlineStyle,width:getComputedStyle(el).outlineWidth}));
 if(focus.style==='none' || parseFloat(focus.width)<2) throw Error('selected keyboard focus missing');
 console.log('PASS: selected navigation/semester/subject/file/filter backgrounds have chroma <= 0.03; selected hover stays muted and keyboard focus remains visible');
}
const divider=page.getByRole('button',{name:'왼쪽 패널 크기 조절'});
const initial=await page.locator('.panel-subjects').evaluate(el=>el.getBoundingClientRect().width);
await divider.focus(); await page.keyboard.press('ArrowLeft');
const changed=await page.locator('.panel-subjects').evaluate(el=>el.getBoundingClientRect().width);
if(!(changed<initial)) throw Error('keyboard panel resize failed');
const chooser=page.waitForEvent('filechooser');
await page.getByRole('button',{name:'파일 추가',exact:true}).click();
await (await chooser).setFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 fixture')});
await page.getByRole('dialog').waitFor();
await page.getByRole('dialog').getByRole('button',{name:'닫기'}).click();
await page.getByRole('group',{name:'콘텐츠 유형 필터'}).getByRole('button',{name:'퀴즈',exact:true}).click();
if(await page.getByRole('heading',{name:'관계형 데이터베이스와 SQL 기초 요약'}).count()) throw Error('content filtering failed');
const fileMenu=page.getByLabel('관계형 데이터베이스와 SQL 기초 파일 작업 메뉴');
await fileMenu.click();
for(const [mode,label] of [['PENDING','텍스트 추출 대기 중'],['RUNNING','텍스트 추출 중'],['FAILED','텍스트 추출 실패'],['error','합성 상태 조회 실패'],['DONE','텍스트 추출 완료']]) {
 processingMode=mode;
 const refresh=page.locator('.panel-materials .workspace-menu[open] .workspace-processing button');
 await refresh.click();
 await page.locator('.panel-materials .workspace-menu[open] .workspace-processing-message').filter({hasText:label}).waitFor();
}
const alignment=await page.locator('.panel-materials .workspace-menu[open] .workspace-menu-items').evaluate(menu=>{
 const items=[...menu.querySelectorAll(':scope>button,:scope>a,:scope>.workspace-processing>button,:scope>.workspace-processing>.workspace-processing-message')];
 return items.map(el=>({text:el.textContent.trim(),left:el.getBoundingClientRect().left+parseFloat(getComputedStyle(el).paddingLeft),font:getComputedStyle(el).fontSize}));
});
if(new Set(alignment.map(x=>x.font)).size!==1 || Math.max(...alignment.map(x=>x.left))-Math.min(...alignment.map(x=>x.left))>1) throw Error('menu text alignment failed: '+JSON.stringify(alignment));
console.log('PASS: DONE/PENDING/RUNNING/FAILED/error/retry states; menu text shares font size and left inset');
console.log('PASS: keyboard divider resize, upload file chooser/modal, content filter, mobile panel switch');
await browser.close();


