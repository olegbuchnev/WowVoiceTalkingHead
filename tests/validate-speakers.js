const assert = require('assert/strict');
const {merge,generate,POLICY} = require('../tools/generate-speakers');
const {creatureVoiceMetadata} = require('../tools/creature-voice-metadata');
assert.deepEqual(creatureVoiceMetadata([
  {npcID:1,voice:'creature/ancient'},{npcID:1,voice:'ancient-male'},
  {npcID:2,voice:'furbolg-male'},{npcID:2,voice:'furbolg-female'},
  {npcID:3,voice:'ancient-male'},{npcID:3,voice:'furbolg-male'},
  {npcID:4,voice:'ancient-male'},{npcID:4,voice:'skyborne-male'},
  {npcID:0,voice:'furbolg-male'},{voice:'ancient-male'},
  {npcID:5,voice:'creature/banshee'},
  {npcID:6,voice:'elemental-water'},
  {npcID:7,voice:'elemental-water'},{npcID:7,voice:'elemental-fire'},
  {npcID:8,voice:'imp-male'},
  {npcID:9,voice:'imp-male'},{npcID:9,voice:'goblin-male'},
  {npcID:10,voice:'creature/dreadlord'},
  {npcID:11,voice:'satyr-male'},
  {npcID:12,voice:'creature/dreadlord'},{npcID:12,voice:'creature/satyr'},
  {npcID:13,voice:'elemental-earth'},{npcID:14,voice:'ogre-male'},
]),{1:{voiceRace:'ancient'},2:{voiceRace:'furbolg'},5:{voiceRace:'banshee'},6:{voiceRace:'elemental_water'},8:{voiceRace:'imp',voiceSex:'male'},10:{voiceRace:'dreadlord'}},'Exact creature labels normalize without guessing ambiguous speakers');
const inputs = {
  classic:{First:{1:{q:1,i:10,n:'Имя',ei:20,en:'Получатель'}}, Item:{1:{q:2,i:99}},
    Priority:{1:{q:7,i:70,n:'Классическое имя'},2:{q:8,i:80},3:{q:9,i:90}},
    Conflict:{1:{q:4,i:30},2:{q:4,i:40}}},
  pins:{givers:{1:998,2:false,3:30,5:false,7:70,10:false,11:false,12:121}},
  wayfarer:{givers:{1:998,2:99,12:120},finishers:{1:21,12:121},npcs:{10:{displayID:112,name:'Wayfarer English'},
    20:{name:'Имя Wayfarer'},30:{displayID:334},70:{displayID:700,name:'Имя Wayfarer'},120:{name:'Новый NPC'}}},
  cat:{tables:{NpcData:{10:{1:'human',2:'male',3:111,4:'Name'},20:{3:222,4:'Новое имя'},30:{3:333},70:{4:'Новое русское имя'}},
    QuestGiver:{1:999,2:99,4:30,5:30,6:30},QuestFinisher:{1:20}}},
  supplements:{schemaVersion:1,npcs:Object.fromEntries([10,70,90].map(id=>[id,{
    displayID:900,source:`https://www.wowhead.com/forever/npc=${id}`,
    verifiedOn:'2026-10-13',evidence:'Exact NPC display ID on its page',
  }]))}
};
const result = merge(inputs);
const manualInputs=structuredClone(inputs);
manualInputs.cat.tables.NpcData[10181]={1:'skyborne',2:'female',3:11657,4:'Sylvanas'};
manualInputs.speakerOverrides={schemaVersion:1,givers:{},finishers:{},npcs:{10181:{
  race:'scourge',sex:'female',reason:'User-approved exact NPC category'}}};
const manualCategory=merge(manualInputs);
assert.equal(manualCategory.database.npcs[10181].race,'scourge');
assert.equal(manualCategory.database.npcs[10181].sex,'female');
assert.equal(manualCategory.origins.npcs[10181].race,'manual-npc-category');
assert.deepEqual(manualCategory.database.npcs[10],result.database.npcs[10],'Manual category must not affect other NPCs');
// Simulate an upstream update changing both the raw label and the appearance.
manualInputs.cat.tables.NpcData[10181]={1:'bloodelf',2:'male',3:1258,4:'Sylvanas'};
manualInputs.raceClassifications={schemaVersion:1,appearances:{1258:{race:'centaur',modelFileID:123170}},
  models:{123170:{race:'centaur',file:'creature/centaur/centaur.m2',source:'https://example.test/model'}}};
const updatedManual=merge(manualInputs);
assert.equal(updatedManual.database.npcs[10181].race,'scourge','User category survives source and appearance updates');
assert.equal(updatedManual.database.npcs[10181].sex,'female');
assert.equal(updatedManual.database.npcs[10181].displayID,1258,'Manual category does not freeze the portrait');
assert.equal(updatedManual.origins.npcs[10181].sex,'manual-npc-category');
manualInputs.speakerOverrides.npcs[10181]={race:null,sex:null,reason:'Reviewed model contradicts the voice preset'};
const uncertainManual=merge(manualInputs);
assert.equal(uncertainManual.database.npcs[10181].race,undefined);
assert.equal(uncertainManual.database.npcs[10181].sex,undefined);
assert.equal(uncertainManual.database.npcs[10181].displayID,1258,'Clearing unverified categories preserves the appearance');
delete manualInputs.speakerOverrides.npcs[10181].race;
assert.throws(()=>merge(manualInputs),/Invalid NPC category override/,'Clearing requires explicit null');
manualInputs.speakerOverrides.npcs[10181].race=null;
manualInputs.speakerOverrides.npcs[999999]={race:'scourge',sex:'female',reason:'Missing NPC'};
assert.throws(()=>merge(manualInputs),/Invalid NPC category override/,'Stale NPC IDs must not silently create phantom speakers');
const fireInputs=structuredClone(inputs);
fireInputs.cat.tables.NpcData[271481]={3:1070};
fireInputs.cat.tables.NpcData[1072]={1:'dwarf',2:'male'};
fireInputs.cat.tables.QuestGiver[87491]=271481;
fireInputs.cat.tables.QuestFinisher[87491]=1072;
fireInputs.catAudio={entries:{'87491a':{voice:'elemental-fire'},'87491c':{voice:'dwarf-male'}}};
const fire=merge(fireInputs);
assert.equal(fire.database.npcs[271481].race,'elemental_fire','Exact CatQuest label establishes the fire elemental category');
assert.equal(fire.database.npcs[271481].sex,'male','Fire elementals use the user-approved default sex');
assert.equal(fire.origins.npcs[271481].sex,'default-creature-sex');
assert.equal(fire.origins.npcs[271481].race,'catquest-voice');
assert.equal(fire.database.npcs[1072].race,'dwarf','Completion keeps its own NPC category');
assert.equal(fire.database.npcs[1072].sex,'male');
fireInputs.cat.tables.NpcData[271481][2]='female';
assert.equal(merge(fireInputs).database.npcs[271481].sex,'female','An explicit counterexample is retained for reviewing the default');
delete fireInputs.cat.tables.NpcData[271481][2];
fireInputs.cat.tables.QuestGiver[87492]=271481;
fireInputs.catAudio.entries['87492a']={voice:'elemental-water'};
assert.equal(merge(fireInputs).database.npcs[271481].race,undefined,'Conflicting elemental labels remain unclassified');
fireInputs.catAudio.entries['87491a'].voice='fire-elemental';
delete fireInputs.catAudio.entries['87492a'];
assert.equal(merge(fireInputs).database.npcs[271481].race,undefined,'An unverified spelling is not an exact CatQuest label');
assert.deepEqual(creatureVoiceMetadata([
  {npcID:1,voice:'dragon-male'},{npcID:1,voice:'creature/dragon'},
  {npcID:2,voice:'dragon-female'}, {npcID:3,voice:'creature/dragon'},
  {npcID:4,voice:'dragon-male'},{npcID:4,voice:'dragon-female'},
  {npcID:5,voice:'dragon-male'},{npcID:5,voice:'bloodelf-male'},
]),{1:{voiceRace:'dragon',voiceSex:'male'},2:{voiceRace:'dragon',voiceSex:'female'},3:{voiceRace:'dragon'}},
  'Dragon labels retain sex and reject conflicting or generic observations');
const dragonInputs=structuredClone(inputs);
dragonInputs.cat.tables.NpcData[10]={1:'skyborne',3:6374};
dragonInputs.cat.tables.NpcData[20]={1:'bloodelf',2:'male',3:10199};
dragonInputs.cat.tables.QuestGiver[60]=10;
dragonInputs.cat.tables.QuestFinisher[60]=20;
dragonInputs.catAudio={entries:{'60a':{voice:'creature/dragon'}}};
dragonInputs.wayfarer.npcs[10]={voiceRace:'dragon',voiceSex:'male'};
dragonInputs.wayfarer.npcs[20]={voiceRace:'dragon',voiceSex:'female'};
const dragons=merge(dragonInputs);
assert.equal(dragons.database.npcs[10].race,'dragon');
assert.equal(dragons.database.npcs[10].sex,'male','Wayfarer supplies sex for the matching sexless CatQuest category');
assert.equal(dragons.origins.npcs[10].race,'catquest-voice');
assert.equal(dragons.database.npcs[20].race,'dragon');
assert.equal(dragons.database.npcs[20].sex,'female','Female dragons must not inherit a generic NPC male label');
assert.equal(dragons.database.npcs[20].displayID,10199,'Voice category never replaces the actual portrait');
assert.equal(dragons.database.finishers[60].npcID,20,'Receiving speaker retains independent identity');
delete dragonInputs.wayfarer.npcs[10];
assert.equal(merge(dragonInputs).database.npcs[10].sex,undefined,'Sexless dragon label does not invent male sex');
assert.deepEqual(creatureVoiceMetadata([
  {npcID:1,voice:'centaur-male'},
  {npcID:2,voice:'centaur-male'},{npcID:2,voice:'ogre-male'},
  {npcID:3,voice:'named/5398'},
]),{1:{voiceRace:'centaur',voiceSex:'male'}},'Only an unambiguous centaur label supplies race and sex');
const centaurInputs=structuredClone(inputs);
centaurInputs.cat.tables.NpcData[10]={2:'male',3:1258};
centaurInputs.wayfarer.npcs[20]={voiceRace:'centaur',voiceSex:'male'};
centaurInputs.raceClassifications={schemaVersion:1,appearances:{1258:{race:'centaur',modelFileID:123170}},
  models:{123170:{race:'centaur',file:'creature/centaur/centaur.m2',source:'https://example.org/listfile'}}};
let centaurs=merge(centaurInputs).database.npcs;
assert.equal(centaurs[10].race,'centaur','Verified Varug appearance supplies the missing race');
assert.equal(centaurs[10].sex,'male');
assert.equal(centaurs[20].race,'centaur','Explicit Wayfarer voice supplies the category independently of the appearance');
assert.equal(centaurs[20].sex,'male');
assert.equal(centaurs[30].race,undefined,'An unverified NPC does not inherit another appearance classification');
delete centaurInputs.cat.tables.NpcData[10][2];
assert.equal(merge(centaurInputs).database.npcs[10].sex,undefined,'Appearance alone does not assign centaur sex');
const classifiedInputs=structuredClone(inputs);
classifiedInputs.cat.tables.NpcData[10]={1:'tauren',2:'female',3:111};
classifiedInputs.cat.tables.NpcData[20]={1:'tauren',2:'male',3:222};
classifiedInputs.raceClassifications={schemaVersion:1,appearances:{111:{race:'furbolg',modelFileID:124118}},
  models:{124118:{race:'furbolg',file:'creature/furbolg/furbolg.m2',source:'https://example.org/listfile'}}};
const classified=merge(classifiedInputs);
assert.equal(classified.database.npcs[10].race,'furbolg','A verified furbolg appearance overrides a tauren voice category');
assert.equal(classified.database.npcs[10].sex,'male','Furbolg voting has a single canonical sex group');
assert.equal(classified.database.npcs[20].race,'tauren','Other tauren remain tauren');
assert.equal(classified.origins.npcs[10].race,'verified-appearance');
classifiedInputs.cat.tables.NpcData[10][3]=333;
assert.equal(merge(classifiedInputs).database.npcs[10].race,'tauren','A changed appearance must not inherit a stale correction');
classifiedInputs.raceClassifications.appearances[111].race='orc';
assert.throws(()=>merge(classifiedInputs),/Invalid NPC race classification/,'Classification must match its model evidence');
const db = result.database;
const quilboarInputs=structuredClone(inputs);
quilboarInputs.cat.tables.NpcData[10]={2:'male',3:1346};
quilboarInputs.cat.tables.NpcData[20]={3:222};
quilboarInputs.raceClassifications={schemaVersion:1,appearances:{1346:{race:'quilboar',modelFileID:125497}},
  models:{125497:{race:'quilboar',file:'creature/quillboar/quillboar.m2',source:'https://example.org/listfile'}}};
assert.equal(merge(quilboarInputs).database.npcs[10].race,'quilboar','Verified Mangletooth appearance supplies missing race');
assert.equal(merge(quilboarInputs).database.npcs[10].sex,'male','Quilboar classification preserves known sex');
assert.equal(merge(quilboarInputs).database.npcs[20].race,undefined,'Unverified appearances are not inferred from other NPCs');
delete quilboarInputs.cat.tables.NpcData[10][2];
assert.equal(merge(quilboarInputs).database.npcs[10].sex,undefined,'Quilboar appearance alone does not supply sex');
const stoneInputs=structuredClone(inputs);
stoneInputs.cat.tables.NpcData[10]={2:'male',3:6589};
stoneInputs.cat.tables.NpcData[20]={3:222};
stoneInputs.cat.tables.QuestGiver[60]=10;
stoneInputs.cat.tables.QuestGiver[61]=20;
stoneInputs.catAudio={entries:{'60a':{voice:'elemental-golem'},'61a':{voice:'elemental-golem'}}};
stoneInputs.raceClassifications={schemaVersion:1,appearances:{6589:{race:'stone_construct',modelFileID:126072}},
  models:{126072:{race:'stone_construct',file:'creature/stonekeeper/stonekeeper.m2',source:'https://example.org/listfile'}}};
const stone=merge(stoneInputs);
assert.equal(stone.database.npcs[10].race,'stone_construct','Verified stonekeeper appearance establishes the category');
assert.equal(stone.database.npcs[10].sex,'male');
assert.equal(stone.database.npcs[20].race,undefined,'Shared elemental-golem voice does not classify other creatures');
delete stoneInputs.cat.tables.NpcData[10][2];
assert.equal(merge(stoneInputs).database.npcs[10].sex,undefined,'Stone appearance does not invent NPC sex');
const giantInputs=structuredClone(stoneInputs);
giantInputs.cat.tables.NpcData[10]={1:'ogre',3:1918};
giantInputs.catAudio.entries['60a'].voice='elemental-earth';
giantInputs.catAudio.entries['61a'].voice='ogre-male';
giantInputs.raceClassifications.appearances[1918]={race:'mountain_giant',modelFileID:124952};
giantInputs.raceClassifications.models[124952]={race:'mountain_giant',file:'creature/mountaingiant/mountaingiant.m2',source:'https://example.org/listfile'};
const giant=merge(giantInputs);
assert.equal(giant.database.npcs[10].race,'mountain_giant','Verified giant appearance overrides broad ogre metadata');
assert.equal(giant.database.npcs[10].sex,undefined);
assert.equal(giant.database.npcs[20].race,undefined,'An ogre voice alone is not mountain giant evidence');
const dreadlordInputs=structuredClone(inputs);
dreadlordInputs.cat.tables.NpcData[10]={1:'scourge',2:'female',3:111};
dreadlordInputs.cat.tables.NpcData[20]={2:'male',3:222};
dreadlordInputs.cat.tables.NpcData[30]={};
dreadlordInputs.cat.tables.QuestGiver[61]=10;
dreadlordInputs.cat.tables.QuestGiver[62]=20;
dreadlordInputs.cat.tables.QuestGiver[63]=30;
dreadlordInputs.cat.tables.QuestGiver[64]=70;
dreadlordInputs.catAudio={entries:{'61a':{voice:'creature/dreadlord'},'62a':{voice:'creature/banshee'},'63a':{voice:'creature/dreadlord'},'64a':{voice:'satyr-male'}}};
dreadlordInputs.raceClassifications={schemaVersion:1,appearances:{222:{race:'dreadlord',modelFileID:123673}},
  models:{123673:{race:'dreadlord',file:'creature/dreadlord/dreadlord.m2',source:'https://example.org/listfile'}}};
const dreadlords=merge(dreadlordInputs);
assert.equal(dreadlords.database.npcs[10].race,'dreadlord','Exact CatQuest voice alone establishes the category');
assert.equal(dreadlords.database.npcs[10].sex,'female','Dreadlord label does not force male');
assert.equal(dreadlords.origins.npcs[10].race,'catquest-voice');
assert.equal(dreadlords.database.npcs[20].race,'dreadlord','Verified appearance overrides a different voice label');
assert.equal(dreadlords.origins.npcs[20].race,'verified-appearance');
assert.equal(dreadlords.database.npcs[30].race,'dreadlord');
assert.equal(dreadlords.database.npcs[30].sex,undefined,'Unknown dreadlord sex is not guessed');
assert.equal(dreadlords.database.npcs[70].race,undefined,'Generic satyr voice cannot classify a dreadlord');
const creatureInputs=structuredClone(inputs);
creatureInputs.cat.tables.QuestGiver[50]=500;
creatureInputs.cat.tables.QuestFinisher[50]=501;
creatureInputs.cat.tables.NpcData[500]={1:'skyborne',2:'female'};
creatureInputs.cat.tables.QuestGiver[52]=504;
creatureInputs.cat.tables.NpcData[504]={1:'troll',2:'female'};
creatureInputs.catAudio={entries:{'50a':{voice:'creature/ancient'},'50c':{voice:'creature/furbolg'},'51a':{voice:'creature/ancient'}}};
creatureInputs.catAudio.entries['52a']={voice:'creature/banshee'};
creatureInputs.cat.tables.QuestGiver[53]=505;
creatureInputs.catAudio.entries['53a']={voice:'elemental-water'};
creatureInputs.wayfarer.npcs[506]={voiceRace:'elemental_water'};
creatureInputs.wayfarer.givers[51]=502;
creatureInputs.wayfarer.npcs[500]={voiceRace:'furbolg'};
creatureInputs.wayfarer.npcs[503]={voiceRace:'ancient'};
creatureInputs.wayfarer.npcs[504]={voiceRace:'furbolg'};
creatureInputs.cat.tables.NpcData[507]={1:'goblin',2:'female'};
creatureInputs.cat.tables.QuestGiver[54]=507;
creatureInputs.catAudio.entries['54a']={voice:'goblin-male'};
creatureInputs.wayfarer.npcs[507]={voiceRace:'imp',voiceSex:'male'};
const creatures=merge(creatureInputs);
assert.equal(creatures.database.npcs[507].race,'imp','Explicit Wayfarer imp beats broad CatQuest NPC and goblin voice');
assert.equal(creatures.database.npcs[507].sex,'male','Exact imp-male label supplies speaker sex');
assert.equal(creatures.origins.npcs[507].race,'wayfarer-voice');
assert.equal(creatures.database.npcs[500].race,'ancient','CatQuest explicit creature label wins over broad NPC and Wayfarer categories');
assert.equal(creatures.database.npcs[500].sex,'male','Ancients do not split by legacy NPC sex');
assert.equal(creatures.database.npcs[501].race,'furbolg','Completion speaker has its own category');
assert.equal(creatures.database.npcs[502].race,undefined,'No voice transfer to another source\'s giver');
assert.equal(creatures.database.npcs[503].race,'ancient','Wayfarer explicit creature category is preserved');
assert.equal(creatures.database.npcs[504].race,'banshee','CatQuest banshee label wins even over a conflicting Wayfarer creature category');
assert.equal(creatures.database.npcs[504].sex,'female','Banshee does not use the unsexed male group');
for(const id of [505,506]) {
  assert.equal(creatures.database.npcs[id].race,'elemental_water','Both libraries supply the water elemental category');
  assert.equal(creatures.database.npcs[id].sex,'male','Water elementals use one canonical group without a biological sex claim');
}
assert.deepEqual(POLICY.givers,['catquest','wayfarer','pins','classic']);
assert.equal(db.givers[1].npcID,999,'CatQuest wins over Pins and Classic');
assert.equal(db.npcs[10].displayID,111,'Model enriches the same NPC chosen by another source');
assert.equal(db.npcs[10].name,'Имя','Russian name wins even when a higher-priority source only has English');
assert.equal(db.npcs[20].name,'Новое имя','CatQuest Russian name wins over Classic Russian name');
assert.equal(db.givers[7].npcID,70,'Pins wins over Classic');
assert.equal(db.givers[7].name,'Новое русское имя');
assert.equal(db.givers[8].npcID,80,'Classic fills gaps after current Pins');
assert.equal(db.givers[9].npcID,90,'Classic remains the final fallback');
assert.equal(db.givers[10],false,'Ambiguous Pins starter must not turn into an NPC');
assert.equal(db.givers[11],false,'Multiple current Pins starters must not turn into one NPC');
assert.equal(db.givers[12].npcID,120,'Wayfarer wins over Pins');
assert.equal(db.finishers[12].npcID,121,'Wayfarer supplies a distinct receiver');
const pinsFinishers = merge({...inputs,pins:{...inputs.pins,finishers:{1:800,12:801,999:802,998:false}}});
assert.equal(pinsFinishers.database.finishers[1].npcID,20,'CatQuest receiver wins over Pins');
assert.equal(pinsFinishers.database.finishers[12].npcID,121,'Wayfarer receiver wins over Pins');
assert.equal(pinsFinishers.database.finishers[999].npcID,802,'Pins supplies its own receiver');
assert.equal(pinsFinishers.database.finishers[998],false,'Pins object/ambiguous receiver is not an NPC');
assert.equal(db.npcs[70].displayID,700,'Wayfarer fills a missing CatQuest model');
assert.equal(db.npcs[30].displayID,333,'CatQuest model wins over Wayfarer');
assert(result.appearanceConflicts.some(c=>c.npcID===30 && c.selected==='catquest'));
assert.equal(db.finishers[1].npcID,20);
assert.equal(db.npcs[20].displayID,222);
assert.equal(db.givers[2],false,'Explicit non-NPC starter blocks all lower sources');
assert.equal(db.givers[3].npcID,30,'Current Pins fills absent detailed data');
assert.equal(db.givers[4],false,'Ambiguous Classic identities must not become a guessed NPC');
assert.equal(db.givers[5],false,'Multiple Pins starters block lower sources');
assert.equal(db.givers[6].npcID,30);
assert(result.conflicts.some(c=>c.questId===1&&c.selected==='catquest'&&c.rejected==='pins'));
assert.equal(result.exclusions[2].reason,'multiple-or-conflicting-starters');
assert.equal(db.npcs[999]?.displayID,undefined,'No appearance transfer across different IDs');
assert.equal(db.npcs[90].displayID,900,'Verified evidence fills a missing exact-NPC appearance');
assert.equal(result.origins.npcs[90].displayID,'verified-supplement');
assert.equal(db.givers[9].npcID,90,'Appearance supplements do not change quest roles');
assert.throws(()=>merge({...inputs,supplements:{schemaVersion:1,npcs:{90:{
  ...inputs.supplements.npcs[90],source:'https://www.wowhead.com/forever/npc=91',
}}}}),/Invalid appearance supplement/,'Reject evidence for another NPC');
const report=generate(true);
const localizedInputs=structuredClone(inputs);
localizedInputs.cat.tables.NpcData[90]={4:'English name'};
localizedInputs.cat.tables.QuestFinisher[9]=90;
for (const id of [10,70,90]) Object.assign(localizedInputs.supplements.npcs[id],{
  nameRu:'Имя с Wowhead',source:`https://www.wowhead.com/forever/ru/npc=${id}`,
});
const localized=merge(localizedInputs);
assert.equal(localized.database.npcs[90].name,'Имя с Wowhead','Verified Russian name replaces English');
assert.equal(localized.database.givers[9].name,'Имя с Wowhead','Giver receives the localized name');
assert.equal(localized.database.finishers[9].name,'Имя с Wowhead','Finisher receives the localized name');
assert.equal(localized.origins.npcs[90].name,'verified-supplement');
assert.equal(localized.database.npcs[10].name,'Имя','Existing Russian library name keeps priority');
assert.equal(localized.database.npcs[70].name,'Новое русское имя');
assert.equal(localized.database.npcs[10].displayID,111,'Localization cannot override a library appearance');
localizedInputs.supplements.npcs[90].source='https://www.wowhead.com/forever/npc=90';
assert.throws(()=>merge(localizedInputs),/Invalid Russian name supplement/,'Russian name requires the exact localized source');
const children=merge({...inputs,cat:{tables:{
  NpcData:{101:{1:'orc',2:'male'},102:{1:'child',2:'female'}},
  QuestGiver:{21:100,22:101,23:102,24:103},QuestFinisher:{21:104},
}},catAudio:{entries:{'21a':{voice:'child-female'},'21c':{voice:'child-male'},
  '22a':{voice:'child-male'},'23a':{voice:'child-male'},'24a':{voice:'child-female'},
  '24p':{voice:'child-male'},'25a':{voice:'child-female'}}},
  wayfarer:{givers:{25:105},finishers:{},npcs:{100:{ageGroup:'child',sex:'male'},106:{ageGroup:'child',sex:'female'}}},
}).database;
assert.deepEqual(children.npcs[100],{ageGroup:'child',sex:'female'},'CatQuest child voice wins over Wayfarer fallback');
assert.equal(children.npcs[101].race,'orc_child','Known orc race and child age form a separate group, not a human child');
assert.equal(children.npcs[101].ageGroup,'child','Age is independent of the known orc race');
assert.equal(children.npcs[100].race,undefined,'Unknown race stays unknown for a child voice');
assert.equal(children.npcs[102].sex,'female','Explicit NPC sex wins over voice label');
assert.equal(children.npcs[103].sex,'female','Unknown progress speaker cannot alter the giver');
assert.deepEqual(children.npcs[104],{ageGroup:'child',sex:'male'});
assert.deepEqual(children.npcs[105],{},'No voice transfer to another source\'s NPC');
assert.deepEqual(children.npcs[106],{ageGroup:'child',sex:'female'},'Wayfarer child metadata fills missing facts');
const narrated=merge({...inputs,
  catAudio:{entries:{'7a':{voice:'narrator'},'8c':{voice:'narrator'}}},
  wayfarer:{...inputs.wayfarer,givers:{...inputs.wayfarer.givers,1:'narrator',9:'narrator',12:'narrator'}},
});
assert.deepEqual(narrated.database.givers[7],{narrator:true},'CatQuest narrator blocks Pins/Classic NPCs');
assert.equal(narrated.database.givers[1].npcID,999,'Lower-priority narrator cannot replace a known CatQuest speaker');
assert.deepEqual(narrated.database.givers[9],{narrator:true},'Wayfarer narrator blocks Classic');
assert.deepEqual(narrated.database.givers[12],{narrator:true},'Wayfarer narrator blocks Pins');
assert.equal(narrated.database.finishers[12].npcID,121,'Description narration keeps the receiving NPC');
assert.equal(narrated.database.givers[8].npcID,80,'Completion narration does not change the description speaker');
assert(!('undefined' in narrated.database.npcs));
const overrides={schemaVersion:1,reason:'Reviewed narration',
  givers:{7:{expectedNPC:70,narrator:true},2:{expectedNPC:99,narrator:true}},
  finishers:{1:{expectedNPC:20,narrator:true}}};
const manual=merge({...inputs,speakerOverrides:overrides});
assert.deepEqual(manual.database.givers[7],{narrator:true},'Explicit narration overrides the library speaker');
assert.equal(manual.origins.givers[7],'manual-narrator');
assert.deepEqual(manual.database.finishers[1],{narrator:true},'Narration applies to the reviewed receiving role');
assert.equal(manual.database.givers[1].npcID,999,'Receiving narration never changes the quest giver');
assert.equal(manual.database.givers[2],false,'Manual narration cannot undo a protected exclusion');
assert.equal(manual.database.givers[8].npcID,80,'Unreviewed quests stay untouched');
assert.deepEqual(manual.database.npcs,result.database.npcs,'Narration never rewrites NPC identities or appearances');
assert.throws(()=>merge({...inputs,speakerOverrides:{...overrides,givers:{7:{expectedNPC:999,narrator:true}}}}),/no longer matches/);
assert.deepEqual(merge({...inputs,catAudio:{entries:{'7a':{voice:'narrator'}}},speakerOverrides:overrides}).database.givers[7],
  {narrator:true},'A later library narrator label remains compatible with the manual decision');
const {dataTable}=require('../tools/import-forever-audio');
const current=dataTable(require('path').join(__dirname,'../src/Speakers.lua'),'TalkingHeadRuSpeakers');
for (const id of [10321,9459,10740,15192,13020]) {
  assert.equal(current.npcs[id].race,'dragon','Reviewed dragon voice categories survive regeneration');
  assert.equal(current.npcs[id].sex,'male');
}
for (const id of [5353,10976,10929]) assert.equal(current.npcs[id].race,'bloodelf','Verified elf appearances override dragon voices');
assert.equal(current.npcs[10929].sex,'female');
assert.equal(current.npcs[10929].displayID,10199,'Haleh retains her elf appearance');
assert.equal(current.npcs[222478].race,'nightelf','Exact display 7603 confirms the sentinel race');
assert.equal(current.npcs[222478].sex,'female','ClassicPlus Character.Gender confirms the sentinel sex');
assert.equal(current.npcs[247473].race,'goblin');
assert.equal(current.npcs[247473].sex,'female');
assert.equal(current.npcs[248367].race,'dryad','Verified display 2722 belongs to the approved dryad category');
assert.equal(current.npcs[248367].sex,'female');
assert.equal(current.npcs[255683].race,undefined,'Unidentified model 124036 remains unclassified');
assert.equal(current.npcs[253285].race,'skyborne','Actual Skyborne remain separate from dragons');
const rankingGroups=require('../server/voice-vote/src/main/resources/ranking-groups.json');
assert(rankingGroups.some(group=>group.race==='dryad' && group.sex==='female'), 'Hyacinth creates a populated dryad group');
const populatedGroups=[...new Set([...Object.values(current.givers),...Object.values(current.finishers)]
  .filter(role=>!role.narrator && !role.itemID && !role.objectID).map(role=>current.npcs[role.npcID])
  .filter(npc=>npc?.race && ['male','female'].includes(npc.sex)).map(npc=>npc.race+'/'+npc.sex))].sort();
assert.deepEqual(rankingGroups.map(group=>group.race+'/'+group.sex).sort(),populatedGroups,
  'Server ranking registry must contain every populated group and no empty categories');
assert.equal(current.npcs[267158].race,undefined,'Reviewed avian appearance invalidates the dragon voice preset');
assert.equal(current.npcs[267158].sex,undefined,'Rejected voice preset cannot supply unverified sex');
assert.equal(current.npcs[267158].displayID,142089,'Exact NPC evidence retains the ravenlord portrait');
assert.equal(current.npcs[258935].race,'human');
assert.equal(current.npcs[258935].sex,'male');
assert.equal(current.npcs[260383].race,'orc');
assert.equal(current.npcs[260383].sex,'female');
assert.equal(current.npcs[259158].race,'gnoll','Verified gnoll belongs to the approved separate category');
assert.equal(current.npcs[259158].sex,'male','Independent sex survives species correction');
for(const id of [260825,268168]) {
  assert.equal(current.npcs[id].race,'harpy');
  assert.equal(current.npcs[id].sex,'female');
}
assert(rankingGroups.some(g=>g.race==='gnoll'&&g.sex==='male'));
assert(rankingGroups.some(g=>g.race==='harpy'&&g.sex==='female'));
for(const id of [264089,265586]) assert.equal(current.npcs[id].race,'dryad');
assert.equal(current.givers[96939].npcID,267158);
assert(!rankingGroups.some(group=>group.race==='dragon' && group.sex==='female'),
  'A voice preset alone must not recreate the rejected female dragon group');
assert(!rankingGroups.some(group=>group.race==='child'),'Unrelated ambient children must not create quest ranking groups');
for(const race of ['human_child','orc_child']) for(const sex of ['male','female'])
  assert(rankingGroups.some(group=>group.race===race && group.sex===sex),'Children with quest roles retain their race/sex group');
for (const [rescue,find,npcID] of [[648,351,7784],[836,485,7806],[2767,2766,7807]]) {
  assert.deepEqual(current.givers[rescue],{narrator:true},'OOX descriptions use the reviewed narrator policy');
  assert.deepEqual(current.finishers[find],{narrator:true},'Reading at the robot uses the narrator');
  assert.equal(current.finishers[rescue].npcID,7406,'Oglethorpe retains his own completion dialogue');
  assert.equal(current.npcs[npcID].displayID,6909,'The physical robot is preserved in the NPC database');
  assert.equal(current.npcs[npcID].race,undefined,'Narrator policy does not make a robot a gnome');
}
assert.equal(current.finishers[3721].npcID,7406,'The mechanical chicken reward quest still belongs to Oglethorpe');
assert.equal(current.npcs[3430].race,'quilboar','Mangletooth classification survives regeneration');
for(const id of [5398,12238,13716,13717,253066]) {
  assert.equal(current.npcs[id].race,'centaur','Exact centaur metadata survives regeneration');
  assert.equal(current.npcs[id].sex,'male');
}
assert.equal(current.givers[1381].npcID,5398);
assert.equal(current.npcs[3430].sex,'male');
for(const id of [878,879,906,5052]) assert.equal(current.givers[id].npcID,3430,'Existing quest links are preserved');
assert.equal(current.npcs[14470].race,'imp','Impsy classification survives regeneration');
assert.equal(current.npcs[14470].sex,'male');
assert.equal(current.npcs[7918].race,'stone_construct');
assert.equal(current.npcs[7918].sex,'male');
assert.equal(current.npcs[7765].race,'mountain_giant','Rockbiter uses the verified mountain giant category');
assert.equal(current.npcs[7765].sex,undefined,'An ogre-male voice cannot establish the mountain giant sex');
for (const id of [15079,250929,7765])
  assert.notEqual(current.npcs[id].race,'stone_construct','Robots, unverified golems and mountain giants remain separate');
for (const id of [2425,9516]) {
  assert.equal(current.npcs[id].race,'dreadlord','Confirmed dreadlords survive regeneration');
  assert.equal(current.npcs[id].sex,'male');
}
for (const [id,race,sex] of [[14444,'orc_child','male'],[268684,'orc_child','female'],[14305,'human_child','male'],[249713,'human_child','female']]) {
  assert.equal(current.npcs[id].race,race,'Verified child race survives regeneration');
  assert.equal(current.npcs[id].sex,sex,'Child sex remains a separate demographic');
  assert.equal(current.npcs[id].ageGroup,'child');
}
assert.equal(current.givers[5502].npcID,14444);
assert.notEqual(current.npcs[14444].race,current.npcs[14305].race,'Orc and human boys must not share a voting group');
assert.equal(current.npcs[4606].race,'banshee','A banshee voice category must not become a troll');
assert.equal(current.npcs[4606].sex,'female','Banshee keeps the female speaker metadata');
assert.equal(current.givers[87491].npcID,271481);
assert.equal(current.npcs[271481].race,'elemental_fire','CatQuest fire elemental label survives regeneration');
assert.equal(current.npcs[271481].sex,'male','Fire elemental default survives regeneration');
assert.equal(current.finishers[87491].npcID,1072);
assert.equal(current.npcs[1072].race,'dwarf','Fire classification does not leak to the receiving dwarf');
for (const id of [5895,11862,13278])
  assert(current.npcs[id].race==='elemental_water' && current.npcs[id].sex==='male','Water elemental labels survive shared database regeneration');
for (const id of [3897,8405,11554,11555,11556,11557,15395])
  assert(current.npcs[id].race==='furbolg' && current.npcs[id].sex==='male','Known furbolg NPCs have one shared category');
for (const id of [1244,3616,9598,14524,14525,14526,270269])
  assert(current.npcs[id].race==='ancient' && current.npcs[id].sex==='male','Ancients form one category independent of elf and tauren voices');
assert.equal(current.givers[940].npcID,3519,'Quest 940 uses Arynia from maintained sources');
assert.equal(current.npcs[10181].race,'scourge','Sylvanas retains the user-approved broad undead category');
assert.equal(current.npcs[10181].sex,'female');
assert.equal(current.npcs[10181].displayID,11657);
assert.equal(current.givers[5961].npcID,10181);
assert.equal(current.finishers[95803].npcID,10181);
assert(current.npcs[3519].displayID>0,'Arynia has a portrait');
assert.equal(current.givers[99260].npcID,253285,'Fillion quest keeps its distinct NPC ID');
assert.equal(current.npcs[253285].displayID,137707,'Fillion portrait is confirmed by its exact Wowhead page');
assert.deepEqual(current.givers[98247],{narrator:true},'Shipping label has a narrator');
assert.equal(current.finishers[98247].npcID,256390,'Marcy remains the shipping label receiver');
assert.equal(current.givers[94007].npcID,254084,'Elayaa is the hunter quest starter');
assert.equal(current.npcs[254084].displayID,137999,'Elayaa portrait is verified by exact NPC ID');
assert(!('forever' in report.sources));
assert(!('forever' in report.inputHashes));
assert(!Object.values(report.origins.givers).includes('forever'));
console.log('PASS: unified NPC models, distinct roles, source conflicts, exclusions, Russian names and reproducible metadata');
