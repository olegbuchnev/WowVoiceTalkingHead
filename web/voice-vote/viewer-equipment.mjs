// A shoulder component can exist for only one side (ExtraData 0/1).
// The audited viewer's selector returns 0 for the absent side, but its caller
// still constructs a model and requests 0.m2. Keep valid geometry/textures;
// leave the absent side without a model, as the equipment loader expects.
export function adaptViewerEquipment(bytes) {
  let script=bytes.toString('utf8');
  for (const [key,side] of [['i',0],['s',1]]) {
    const select=`Dl.a(r.ModelFiles[${key}],${side},e,n,t)`;
    const before=`this.c=new Bl(this.k,this.k.renderer,${select}),this.c.a()`;
    const after=`(()=>{const fileID=${select};if(fileID){this.c=new Bl(this.k,this.k.renderer,fileID);this.c.a()}})()`;
    if(script.split(before).length!==2) throw Error('Viewer equipment changed: review shoulder model adapter');
    script=script.replace(before,after);
  }
  return Buffer.from(script);
}
