const assert = require('assert/strict');
const {resolveModel} = require('../tools/export-wowhead-model-map');
const entries = {
  'meta/npc/10.json':{Model:123},
  'meta/npc/20.json':{Model:0,Character:{ChrModelId:5,Race:3,Gender:0}},
  'meta/character/5.json':{Model:456},
};
const read = p => entries[p] ? JSON.stringify(entries[p]) : null;
assert.equal(resolveModel(10,read).modelFileID,123);
const character = resolveModel(20,read,{fileID:456});
assert.equal(character.modelFileID,456);
assert.equal(character.evidence.length,2);
assert.equal(character.wowheadCharacter.raceID,3);
assert.equal(resolveModel(20,read,{fileID:789}).status,'model-conflict');
assert.equal(resolveModel(null,()=>{throw Error('Must not look up NPC ID as display ID');}).status,'missing-display');
assert.equal(resolveModel(999,read).status,'missing-metadata');
assert.throws(()=>resolveModel(10,read,{files:[{url:'/modelviewer/classicplus/meta/npc/10.json',sha256:'bad'}]}),/hash differs/);
console.log('PASS: separate display namespace, direct/character models, metadata provenance, missing data and rendered-model conflicts');
