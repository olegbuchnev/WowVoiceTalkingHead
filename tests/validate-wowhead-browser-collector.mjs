import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {firefox} from '../web/voice-vote/node_modules/playwright/index.mjs';
const require=createRequire(import.meta.url);
const {browserCollector}=require('../tools/prepare-wowhead-browser-collector.cjs');
const fixture=id=>`<link rel="canonical" href="https://www.wowhead.com/forever/ru/npc=${id}">
<h1>NPC ${id}</h1><a data-mv-type="1" data-mv-type-id="${id}" data-mv-display-id="1507"></a>
<script>linksButton.dataset.displayId = 1507;</script><div id="private-account">DO_NOT_EXPORT</div>`;
const browser=await firefox.launch({headless:true});
try {
  const page=await browser.newPage();const requests=[];
  await page.route('**/*',route=>{
    const request=route.request(),url=new URL(request.url());
    assert.equal(url.origin,'https://www.wowhead.com');
    if(request.isNavigationRequest())return route.fulfill({contentType:'text/html',body:'<html><body>NPC page</body></html>'});
    const id=Number(url.pathname.match(/npc=(\d+)/)?.[1]);requests.push(id);
    return route.fulfill(id===919?{status:403,body:'Forbidden'}:{contentType:'text/html',body:fixture(id)});
  });
  await page.goto('https://www.wowhead.com/forever/ru/npc=918');
  await page.evaluate(`(${browserCollector.toString()})([918,919,920])`);
  assert.deepEqual(requests,[],'Only an explicit Start click sends requests');
  await page.getByRole('button',{name:'Начать',exact:true}).click();
  await page.waitForFunction(()=>window.__talkingHeadWowheadCollector.state.finishedAt);
  const state=await page.evaluate(()=>window.__talkingHeadWowheadCollector.state);
  assert.deepEqual(requests,[918,919]);assert.equal(state.completed,false);
  assert.equal(state.records[0].status,'verified');assert.equal(state.records[1].httpStatus,403);
  assert(!JSON.stringify(state).includes('DO_NOT_EXPORT'));
  const hash=await page.evaluate(async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join(''),state.records[0].evidenceHtml);
  assert.equal(hash,state.records[0].evidenceSHA256);
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'Сохранить JSON',exact:true}).click();
  assert.equal((await downloaded).suggestedFilename(),'wowhead-appearance-evidence.json');
  console.log('PASS: user-started same-origin requests, stop on 403, compact public evidence, checksums and one download');
} finally {await browser.close();}
