// Builds a self-contained script for a user-opened Wowhead page. No browser profile access.
const fs = require('fs'), path = require('path');

function browserCollector(ids) {
  if (!ids.length) {
    console.info('TalkingHead Ru: все страницы NPC уже собраны. Запросы не нужны.');
    return;
  }
  if (location.origin !== 'https://www.wowhead.com' || !/^\/forever\/ru\/npc=\d+/.test(location.pathname)) {
    throw Error('Open a Russian Wowhead Forever NPC page first.');
  }
  if (window.__talkingHeadWowheadCollector) throw Error('Collector is already open in this tab.');
  const state = {schema:'talkinghead-wowhead-evidence-v1', startedAt:new Date().toISOString(),
    requestedNPCs:ids, records:[], completed:false};
  let running=false, stop=false;
  const panel=document.createElement('div');
  Object.assign(panel.style,{position:'fixed',top:'12px',right:'12px',zIndex:2147483647,
    background:'#181818',color:'#fff',padding:'16px',border:'2px solid #c9a45c',maxWidth:'380px',font:'14px sans-serif'});
  const title=document.createElement('div');title.textContent='TalkingHead Ru — облики Wowhead';
  const progress=document.createElement('p');progress.textContent=`NPC: ${ids.length}. Запросы идут последовательно с паузой 2 секунды.`;
  const start=document.createElement('button');start.textContent='Начать';
  const halt=document.createElement('button');halt.textContent='Остановить';halt.disabled=true;
  const save=document.createElement('button');save.textContent='Сохранить JSON';save.disabled=true;
  const close=document.createElement('button');close.textContent='Закрыть';
  panel.append(title,progress,start,halt,save,close);document.body.append(panel);
  const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
  const exact=(url,id)=>{const u=new URL(url);return u.origin===location.origin && new RegExp('^/forever/ru/npc='+id+'(?:/[^?#]*)?$').test(u.pathname) && !u.search && !u.hash;};
  function evidence(html,url,id) {
    if (!exact(url,id)) throw Error('Response URL identifies a different NPC or edition');
    const doc=new DOMParser().parseFromString(html,'text/html');
    const canon=[...doc.querySelectorAll('link[rel="canonical"]')],heads=[...doc.querySelectorAll('h1')];
    if(canon.length!==1 || !exact(canon[0].href,id) || heads.length!==1) throw Error('NPC page identity not confirmed');
    const models=[...doc.querySelectorAll('[data-mv-type="1"][data-mv-type-id]')].filter(e=>e.getAttribute('data-mv-type-id')===String(id));
    const displays=new Set(models.map(e=>Number(e.getAttribute('data-mv-display-id'))));
    const matches=[...html.matchAll(/linksButton\.dataset\.displayId\s*=\s*(\d+)\s*;/g)];
    const scripts=new Set(matches.map(m=>Number(m[1])));
    const displayID=[...displays][0];
    if(displays.size!==1 || scripts.size!==1 || !Number.isSafeInteger(displayID) || displayID<=0 || !scripts.has(displayID)) throw Error('Missing or conflicting display evidence');
    // Keep only original public NPC evidence, not account markup or page scripts.
    return canon[0].outerHTML+'\n'+heads[0].outerHTML+'\n'+models.map(e=>e.outerHTML).join('\n')+
      '\n<script>'+matches.map(m=>m[0]).join('\n')+'</script>';
  }
  save.onclick=()=>{
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
    a.download='wowhead-appearance-evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  };
  halt.onclick=()=>{stop=true;progress.textContent='Останавливаю после текущего запроса…';};
  close.onclick=()=>{if(running){stop=true;return;}panel.remove();delete window.__talkingHeadWowheadCollector;};
  start.onclick=async()=>{
    if(running)return;running=true;start.disabled=true;halt.disabled=false;close.disabled=true;
    try {
      for(const id of ids) {
        if(stop)break;
        if(state.records.length)await new Promise(r=>setTimeout(r,2000));
        if(stop)break;
        const row={npcID:id,checkedAt:new Date().toISOString()};
        try {
          const response=await fetch(`/forever/ru/npc=${id}`,{credentials:'same-origin',signal:AbortSignal.timeout(30000)});
          row.url=response.url;row.httpStatus=response.status;
          if(!response.ok)throw Error('HTTP '+response.status);
          const html=await response.text();row.evidenceHtml=evidence(html,response.url,id);
          row.bodySHA256=await hash(html);row.evidenceSHA256=await hash(row.evidenceHtml);row.status='verified';
        } catch(error) {row.status='unresolved';row.error=String(error.message||error);stop=true;state.stoppedReason=row.error;}
        state.records.push(row);save.disabled=false;
        progress.textContent=`Проверено ${state.records.length}/${ids.length}. Подтверждено: ${state.records.filter(r=>r.status==='verified').length}.`;
      }
      state.completed=state.records.length===ids.length && state.records.every(r=>r.status==='verified');
    } finally {
      state.finishedAt=new Date().toISOString();running=false;halt.disabled=true;close.disabled=false;
      progress.textContent+=(state.completed?' Готово.':' Сбор остановлен; непроверенные NPC сохранены в списке.')+' Нажми «Сохранить JSON».';
    }
  };
  window.__talkingHeadWowheadCollector={state};
}

function generate(input,output) {
  const rows=JSON.parse(fs.readFileSync(input,'utf8'));
  const ids=[...new Set(rows.map(r=>r.npcID))];
  if(ids.length>500 || ids.some(n=>!Number.isSafeInteger(n)||n<=0||n>=900000000))throw Error('Invalid NPC list');
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,`/* Paste on a user-opened Wowhead Forever NPC page. Requests stop on any refusal. */\n(${browserCollector.toString()})(${JSON.stringify(ids)});\n`);
  console.log(`Prepared ${ids.length} NPCs: ${output}`);
}
module.exports={browserCollector,generate};
if(require.main===module)generate(process.argv[2]||'artifacts/review/wowhead-model-map/voting-pending.json',process.argv[3]||'artifacts/review/wowhead-model-map/collect-in-browser.js');
