const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const NX=require('../extension/core.js')
const {value,base,phase,length,label,numeral,presets,styles,modes}=NX
test('20 essential templates and 58 independent visual styles',()=>{
  assert.equal(presets.length,20);assert.equal(new Set(presets.map(p=>p.id)).size,20)
  assert.equal(new Set(styles.map(p=>p.name)).size,58)
  for(const {data} of styles)for(const k of ['to','from','before','after','font','duration','mode'])assert(!(k in data))
})
test('Indian grouping boundaries, custom separators and countdowns',()=>{
  for(const [n,str] of [[0,'0'],[999,'999'],[1000,'1,000'],[99999,'99,999'],[100000,'1,00,000'],[10000000,'1,00,00,000'],[15305066,'1,53,05,066'],[-180000,'−1,80,000']]) assert.equal(numeral(n,base),str)
  assert.equal(numeral(1234.5,{...base,precision:2,format:'eu',point:','}),'1.234,50')
  assert.equal(numeral(9876,{...base,format:'custom',sep:' $& '}),'9 $& 876')
  assert.equal(numeral(0,{...base,pad:2}),'00')
  assert.equal(numeral(3.5,{...base,precision:10}),'3.5000000000')
  assert.equal(label(249.99,presets[4].data),'$249.99')
  assert.equal(label(1.53,presets[2].data),'₹1.53 Cr')
})
test('all easings land exactly on both endpoints in either direction',()=>{
  for(const ease of [...Object.keys(NX.curves),'Custom']) for(const [from,to] of [[-52,77.19],[100,0],[10,10],[.02,.03]]){
    const d={...base,ease,from,to,duration:2,delay:1,hold:1}
    assert.equal(value(phase(.95,d),d),from)
    for(let i=0;i<=240;i++)assert(Number.isFinite(value(phase(i/60,d),d)))
    assert.equal(value(phase(3,d),d),to);assert.equal(value(phase(length(d),d),d),to)
  }
})
test('motion drawing uses finite geometry and balanced canvas transforms for 8 modes × 20 presets × 6 frames',()=>{
  const ART=vm.runInNewContext(fs.readFileSync(require.resolve('../extension/motion.js'),'utf8')+'; ART',{NX})
  let depth=0,count=0
  const check=(...args)=>{for(let v of args)if(typeof v==='number')assert(Number.isFinite(v));count++}
  const ctx=new Proxy({save(){depth++},restore(){depth--;assert(depth>=0)},measureText(){return {width:60,actualBoundingBoxAscent:74,actualBoundingBoxDescent:1}},createLinearGradient(...args){check(...args);return {addColorStop:check}}},{get:(o,k)=>k in o?o[k]:check,set(o,k,v){check(v);o[k]=v;return true}})
  for(let mode=0;mode<modes.length;mode++)for(const {data} of presets)for(const p of [0,.05,.39,.65,.97,1]){
    ART.render(ctx,{...data,mode,shadow:true,stroke:true,glow:true,wiggle:true,unit:'Letters',mb:true},p*data.duration,1920,1080)
    assert.equal(depth,0)
  }
  assert(count>100000)
})
