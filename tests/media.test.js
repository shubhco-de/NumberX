const {test}=require('node:test')
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),cp=require('node:child_process'),os=require('node:os')
const Movie=require('../extension/lib/movie'),Project=require('../extension/lib/project')
const NX=require('../extension/core')
const ART=vm.runInNewContext(fs.readFileSync(require.resolve('../extension/motion'),'utf8')+';ART',{NX})
const {createCanvas}=require('@napi-rs/canvas')
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'NumberX-'))
const decode=(f,args)=>cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-i',f,...args],{maxBuffer:64*1024*1024})
require('node:test').after(()=>fs.rmSync(scratch,{force:true,recursive:true}))
function rgba(cv){
  const a=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data
  return Buffer.from(a.buffer,a.byteOffset,a.byteLength)
}
test('All eight animations decoded with transparency and exact final-frame pixels',async()=>{
  const seq={ticks:8475667200,width:320,height:180},frameBytes=320*180*4
  for(let mode=0;mode<8;mode++){
    const settings={...NX.presets[0].data,mode,duration:.45,hold:0}
    const out=await Project.run({seq,mode:'export',settings,base:NX.base,art:ART,canvas:createCanvas(1,1),testing:true,output:scratch})
    assert.equal(out.frames,13)
    const raw=decode(out.file,['-pix_fmt','rgba','-f','rawvideo','-'])
    assert.equal(raw.length,frameBytes*out.frames)
    assert.equal(raw[3],0)
    const check=createCanvas(320,180)
    ART.render(check.getContext('2d'),settings,1,320,180)
    const expected=rgba(check)
    assert(expected.some((x,i)=>i%4===3&&x>200))
    assert(!raw.subarray(0,frameBytes).equals(expected))
    assert(raw.subarray(-frameBytes).equals(expected),'Decoded pixels differ for '+NX.modes[mode])
    const entry=Project.readSidecar(out.file,NX.base)
    assert.deepEqual(entry.settings,settings)
  }
})
test('QuickTime run-length packets survive noisy RGB, alpha and span boundaries',()=>{
  for(const w of [2,126,127,128,255,1024]){
    const raw=Buffer.alloc(w*6*4)
    for(let i=0;i<raw.length;i++)raw[i]=i%4===1?(i*17)%251:127
    const file=path.join(scratch,w+'.mov'),writer=new Movie.Writer(file,w,6,24,1)
    writer.frame(raw);writer.frame(raw);writer.close()
    assert(decode(file,['-pix_fmt','rgba','-f','rawvideo','-']).equals(Buffer.concat([raw,raw])))
  }
})
test('supports exact broadcast and integer rates',()=>{
  for(const [rate,step] of [[24000,1001],[30000,1001],[60000,1001],[24,1],[30,1],[50,1],[60,1],[120,1]]){
    const v=Movie.ratio(254016000000*step/rate)
    assert.equal(v.rate,rate);assert.equal(v.step,step)
  }
})
test('cancel removes partial media, does not import or write metadata',async()=>{
  const dir=fs.mkdtempSync(path.join(scratch,'cancel-')),calls=[]
  await assert.rejects(Project.run({call:p=>calls.push(p.op),mode:'create',seq:{ticks:8467200000,width:180,height:320},settings:NX.base,base:NX.base,art:ART,canvas:createCanvas(1,1),output:dir,testing:true,cancelled:()=>true}),/cancelled/)
  assert.deepEqual(calls,['plan']);assert.deepEqual(fs.readdirSync(dir),[])
})
test('vertical 1080p at 30 fps, hold, 4K and zero-alpha background',async()=>{
  for(const [width,height] of [[1080,1920],[3840,2160]]){
    const f=path.join(scratch,'test'+width+'.mov')
    const settings={...NX.presets[1].data,duration:.2,hold:.1}
    await Movie.render({settings,seq:{width,height,ticks:8467200000},art:ART,canvas:createCanvas(1,1),file:f})
    const hashes=decode(f,['-pix_fmt','rgba','-f','framemd5','-']).toString().split('\n').filter(l=>/^0,/.test(l)).map(l=>l.split(',').at(-1))
    assert.equal(hashes.length,9)
    assert.equal(hashes[6],hashes[8]);assert.notEqual(hashes[0],hashes[8])
  }
})

test('rounding does not lose the first or final count frame',()=>{
  const settings={...NX.base,duration:.1,delay:0,hold:0}
  const s=Movie.schedule(settings,{ticks:254016000000})
  assert.equal(s.at(0),0)
  assert.equal(NX.phase(s.at(s.frames-1),settings),1)
  settings.delay=.7;settings.duration=.2
  assert.equal(NX.phase(settings.delay+settings.duration,settings),1)
})
test('large negative rolling counts with high display precision use bounded work',()=>{
 const canvas=createCanvas(480,270)
 for(const mode of [1,2,3,7]){
   ART.render(canvas.getContext('2d'),{...NX.base,from:-987654321098765,to:-888888888888888,precision:10,mode},.42,480,270)
   assert(rgba(canvas).some(n=>n>0))
 }
})
