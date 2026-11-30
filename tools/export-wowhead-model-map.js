// Offline evidence join. NPC IDs and display IDs are separate namespaces.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const {dataTable} = require('./import-forever-audio');
const root = path.resolve(__dirname, '..');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const positive = n => Number.isSafeInteger(n) && n > 0;

function resolveModel(displayID, readMetadata, prepared) {
  if (!positive(displayID)) return {status:'missing-display'};
  const evidence = [];
  function read(relative) {
    const value = readMetadata(relative);
    if (!value) return null;
    const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value);
    const url = '/modelviewer/classicplus/' + relative;
    const sha256 = hash(bytes);
    const expected = prepared?.files?.find(f => f.url === url)?.sha256;
    if (expected && expected !== sha256) throw Error('Cached metadata hash differs from prepared evidence: ' + relative);
    evidence.push({url:'https://wow.zamimg.com' + url, sha256});
    return JSON.parse(bytes);
  }
  const npc = read(`meta/npc/${displayID}.json`);
  if (!npc) return {status:'missing-metadata', evidence};
  let modelFileID = npc.Model;
  const character = npc.Character;
  if (!positive(modelFileID) && positive(character?.ChrModelId)) {
    modelFileID = read(`meta/character/${character.ChrModelId}.json`)?.Model;
  }
  if (!positive(modelFileID)) return {status:'unresolved-model', evidence};
  if (prepared?.fileID && prepared.fileID !== modelFileID) return {
    status:'model-conflict', metadataModelFileID:modelFileID, renderedModelFileID:prepared.fileID, evidence};
  return {status:'mapped', modelFileID, evidence,
    ...(character ? {wowheadCharacter:{raceID:character.Race, genderID:character.Gender, chrModelID:character.ChrModelId}} : {})};
}

function generate(output) {
  const read = p => JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
  const db = dataTable(path.join(root,'src/Speakers.lua'));
  const origins = read('docs/internal/speakers-manifest.json').origins.npcs;
  const supplements = read('docs/internal/npc-appearance-supplements.json').npcs;
  const cache = path.join(root,'artifacts/voice-vote-model-cache');
  const manifest = JSON.parse(fs.readFileSync(path.join(cache,'manifest.json'),'utf8'));
  const voting = read('artifacts/voice-vote-deploy/catalogue/site-catalogue.json');
  const rows = Object.entries(db.npcs).filter(([id]) => Number(id)>0 && Number(id)<900000000).map(([id,n]) => {
    const npcID = Number(id), displayID = n.displayID || null;
    const supplement = supplements[id];
    const mapping = resolveModel(displayID, relative => {
      const file = path.join(cache,'modelviewer/classicplus',relative);
      return fs.existsSync(file) ? fs.readFileSync(file) : null;
    },manifest.portraits[displayID]);
    return {npcID,name:n.name || '',displayID,
      displaySource:origins[id]?.displayID || null,
      wowheadPage:`https://www.wowhead.com/forever/ru/npc=${id}`,
      npcPageVerified:!!supplement && supplement.displayID === displayID,
      ...(supplement?.displayID === displayID ? {npcPageEvidence:supplement} : {}),
      race:n.race || null,sex:n.sex || null,
      roles:['givers','finishers'].flatMap(role => Object.entries(db[role]).filter(([,v])=>v.npcID===npcID).map(([questID])=>({questID:Number(questID),role}))),
      votingQuests:voting.quests.filter(q=>q.npc.id===npcID).map(q=>q.questID),...mapping};
  });
  const counts = rows.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{});
  const report = {generatedAt:new Date().toISOString(),edition:'classicplus',
    note:'npcPageVerified confirms saved exact-NPC page evidence. Mapped alone confirms display-to-model metadata; the NPC-to-display link may come from a library. Raw character race/gender do not overwrite project classifications.',
    counts,rows};
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,'npc-model-map.json'),JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(path.join(output,'pending.json'),JSON.stringify(rows.filter(r=>r.status!=='mapped'),null,2)+'\n');
  const cell = x => '"'+String(x??'').replaceAll('"','""')+'"';
  const fields = ['npcID','name','displayID','modelFileID','displaySource','npcPageVerified','status','wowheadPage'];
  fs.writeFileSync(path.join(output,'npc-model-map.csv'),'\uFEFF'+[fields.join(','),...rows.map(r=>fields.map(f=>cell(r[f])).join(','))].join('\r\n')+'\r\n');
  const votingPending = rows.filter(r=>r.votingQuests.length && r.status!=='mapped');
  fs.writeFileSync(path.join(output,'voting-pending.json'),JSON.stringify(votingPending,null,2)+'\n');
  const pendingFields = ['npcID','name','displayID','status','votingQuests','wowheadPage'];
  fs.writeFileSync(path.join(output,'voting-pending.csv'),'\uFEFF'+[pendingFields.join(','),...votingPending.map(r=>pendingFields.map(f=>cell(Array.isArray(r[f])?r[f].join(' '):r[f])).join(','))].join('\r\n')+'\r\n');
  console.log(JSON.stringify({output,counts,npcPagesVerified:rows.filter(r=>r.npcPageVerified).length}));
}
module.exports = {resolveModel,generate};
if (require.main === module) generate(path.resolve(process.argv[2] || path.join(root,'artifacts/review/wowhead-model-map')));
