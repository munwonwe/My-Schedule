import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,mkdir} from 'node:fs/promises';
const target=process.env.SCHEDULE_TEST_URL || 'http://127.0.0.1:4174/My-Schedule/';
const server=process.env.SCHEDULE_TEST_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--base','/My-Schedule/','--host','127.0.0.1','--port','4174','--strictPort'],{stdio:'inherit'});
let browser;
try {
 for(let i=0;i<50;i++){try{if((await fetch(target)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({...(process.env.CI?{}:{channel:'chrome'}),headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(target);await page.getByRole('button',{name:'＋ 새 일정'}).click();
 await page.getByLabel('일정 제목',{exact:true}).fill('업무 회의');await page.getByLabel('상세 메모').fill('프로젝트 검토');await page.locator('dialog select').nth(0).selectOption('업무');await page.getByRole('button',{name:'저장',exact:true}).click();
 await page.getByRole('status').waitFor();assert.equal(await page.locator('.agenda-row').count(),1);
 await page.reload();assert.equal(await page.locator('.agenda-row').count(),1);
 await page.locator('.agenda-title').click();await page.getByLabel('일정 제목',{exact:true}).fill('수정 회의');await page.getByRole('button',{name:'저장',exact:true}).click();
 await page.getByRole('checkbox',{name:'수정 회의 완료'}).check();
 await page.getByLabel('완료 상태 필터').selectOption('open');assert.equal(await page.locator('.agenda-row').count(),0);await page.getByLabel('완료 상태 필터').selectOption('done');assert.equal(await page.locator('.agenda-row').count(),1);
 await page.getByLabel('완료 상태 필터').selectOption('all');
 await page.getByLabel('일정 검색').fill('프로젝트');assert.equal(await page.locator('.agenda-row').count(),1);await page.getByLabel('일정 검색').fill('없는 일정');assert.equal(await page.locator('.agenda-row').count(),0);await page.getByLabel('일정 검색').fill('');
 await page.locator('.categories').getByRole('button',{name:'개인',exact:true}).click();assert.equal(await page.locator('.agenda-row').count(),0);await page.locator('.categories').getByRole('button',{name:'전체',exact:true}).click();
 for(const name of ['주간','일간','월간'])await page.getByRole('button',{name,exact:true}).click();
 await page.getByRole('button',{name:'＋ 새 일정'}).click();await page.getByLabel('일정 제목',{exact:true}).fill('반복 운동');await page.getByLabel('종일 일정').check();await page.locator('dialog select').nth(2).selectOption('daily');await page.getByRole('button',{name:'저장',exact:true}).click();
 await page.locator('.agenda-title').filter({hasText:'반복 운동'}).click();await page.getByLabel('일정 제목',{exact:true}).fill('개별 운동');await page.getByRole('button',{name:'저장',exact:true}).click();
 assert.equal(await page.locator('.agenda-title').filter({hasText:'개별 운동'}).count(),1);
 const jsonPromise=page.waitForEvent('download');await page.getByRole('button',{name:'↓ JSON 백업'}).click();const json=await jsonPromise;const backup=await readFile(await json.path(),'utf8');assert.equal(JSON.parse(backup).events.length,2);
 const icsPromise=page.waitForEvent('download');await page.getByRole('button',{name:'↓ ICS 내보내기'}).click();const ics=await icsPromise;assert.ok((await readFile(await ics.path(),'utf8')).endsWith('END:VCALENDAR\r\n'));
 await page.locator('.agenda-title').filter({hasText:'수정 회의'}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'삭제',exact:true}).click();assert.equal(await page.locator('.agenda-title').filter({hasText:'수정 회의'}).count(),0);
 page.once('dialog',d=>d.accept());await page.locator('input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(backup)});await page.getByText('백업이 복원되었습니다.').waitFor();assert.equal(await page.locator('.agenda-row').count(),2);
 await page.locator('input[type=file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.getByRole('alert').waitFor();
 await page.getByRole('button',{name:'☾ 다크 모드'}).click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await mkdir('test-results',{recursive:true});
 await page.screenshot({path:'test-results/desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS: browser CRUD, recurrence, filters, views, persistence, JSON/ICS, invalid import, dark, mobile, console');
} finally {await browser?.close();server?.kill()}

