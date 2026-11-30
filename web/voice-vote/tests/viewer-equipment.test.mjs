import assert from 'node:assert/strict';
import {test} from 'node:test';
import {adaptViewerEquipment} from '../viewer-equipment.mjs';

const original=Buffer.from(`({left(){this.c=new Bl(this.k,this.k.renderer,Dl.a(r.ModelFiles[i],0,e,n,t)),this.c.a()},right(){this.c=new Bl(this.k,this.k.renderer,Dl.a(r.ModelFiles[s],1,e,n,t)),this.c.a()}})`);
test('absent shoulder creates no model; valid sides retain their exact file and load',()=>{
  const adapted=adaptViewerEquipment(original),requests=[];
  for(const files of [[143233,0],[0,143234],[143233,143234],[0,0]]) {
    requests.length=0;
    const Bl=class {constructor(k,renderer,id){assert(id>0);this.id=id}a(){requests.push(this.id)}};
    const Dl={a:(models,side)=>{assert.equal(models[side],files[side]);return models[side]}};
    const actor=Function('Bl','Dl','r','i','s','e','n','t','return '+adapted)(Bl,Dl,{ModelFiles:{component:files}},'component','component',0,0,0);
    actor.k={renderer:{}};actor.c=null;actor.left();assert.equal(actor.c?.id||0,files[0]);
    actor.c=null;actor.right();assert.equal(actor.c?.id||0,files[1]);
    assert.deepEqual(requests,files.filter(Boolean));
  }
  assert(original.toString().includes('Dl.a(r.ModelFiles[i],0,e,n,t)),this.c.a()'),'source cache stays untouched');
});
test('vendor changes and duplicate patches are rejected',()=>{
  assert.throws(()=>adaptViewerEquipment(Buffer.from('different viewer')),/equipment changed/);
  assert.throws(()=>adaptViewerEquipment(adaptViewerEquipment(original)),/equipment changed/);
});
