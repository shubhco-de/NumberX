'use strict'
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const {test}=require('node:test')
const source=fs.readFileSync(require.resolve('../extension/host/NumberX.jsx'),'utf8')
const ticks=8467200000,t=n=>({ticks:String(n*ticks)})
const old='/tmp/NumberX-abcdef123456abcdef123456.mov',file='/tmp/NumberX-7890abcdef123456abcdef12.mov'
const list=(items,field='numItems')=>Object.defineProperty(items,field,{get(){return this.length}})
function media(path){
  return {nodeId:path,type:1,getMediaPath(){return path},canChangeMediaPath:()=>true,changeMediaPath(next){path=next;return 0},getInPoint:()=>t(0),getOutPoint:()=>t(60)}
}
function clip(m,start,end,selected=false){
  return {nodeId:m.nodeId+start,start:t(start),end:t(end),inPoint:t(0),projectItem:m,isSelected:()=>selected,setSelected(v){selected=v}}
}
function track(...items){
  const tr={clips:list(items),transitions:list([]),isMuted:()=>false,isLocked:()=>false,overwriteClip(m,time){
    const s=Number(time)/ticks
    assert(Number.isInteger(s));tr.clips.push(clip(m,s,s+60))
  }}
  return tr
}
function init(counter=false){
  const src=clip(media(counter?old:'/tmp/video.mov'),30,90,true)
  const seq={sequenceID:'x',name:'Demo "A" \\ test',timebase:String(ticks),getSettings:()=>({videoFrameWidth:1080,videoFrameHeight:1920}),
    getPlayerPosition:()=>t(40),videoTracks:list([track(src),track(),track()],'numTracks'),getSelection:()=>[src]}
  const project={activeSequence:seq,path:'/tmp/demo.prproj',sequences:list([seq],'numSequences'),
    rootItem:{children:list([]),createBin(name){let b={type:2,name,children:list([])};this.children.push(b);return b}},
    importFiles(files,quiet,bin){bin.children.push(media(files[0]));return true}}
  const ctx=vm.createContext({app:{project},ProjectItemType:{BIN:2},File:function(p){this.fsName=p;this.exists=true}})
  vm.runInContext(source,ctx)
  const ask=(obj)=>JSON.parse(vm.runInContext('NumberXHost.run('+JSON.stringify(obj)+')',ctx))
  const base=ask({op:'state'}).data
  const req={op:'commit',seq:base,mode:counter?'update':'create',file,frames:60,originalFrames:60}
  return {seq,ask,req,src,project}
}
test('uses first visible clear video track at the playhead',()=>{
  const {seq,ask,req}=init()
  assert.equal(req.seq.sequenceName,seq.name)
  assert.deepEqual(ask(req),{ok:true,data:{track:1,action:'created'}})
  assert.equal(seq.videoTracks[1].clips[0].start.ticks,t(40).ticks)
  assert.equal(seq.videoTracks[0].clips[0].projectItem.getMediaPath(),'/tmp/video.mov')
})
test('aligns to one selected clip, refuses a counter longer than that clip',()=>{
  const {ask,req,seq}=init();req.mode='align'
  assert.match(ask({...req,frames:61}).error,/Shorten/)
  assert.equal(ask(req).data.track,1)
  assert.equal(seq.videoTracks[1].clips[0].start.ticks,t(30).ticks)
})
test('occupied, muted and locked tracks, transitions and moving targets are protected',()=>{
  const {ask,req,seq,project}=init()
  seq.videoTracks[1].isMuted=()=>true;seq.videoTracks[2].isLocked=()=>true
  assert.match(ask(req).error,/clear video/)
  seq.videoTracks[2].isLocked=()=>false
  seq.videoTracks[2].transitions.push(clip(media('fx'),50,55))
  assert.equal(ask(req).ok,false)
  seq.sequenceID='other';assert.match(ask(req).error,/changed/)
  assert.equal(project.rootItem.children.length,0)
})
test('same-duration relink edits one original overlay without overwriting its old movie',()=>{
  const {ask,req,src}=init(true)
  assert.match(ask({...req,frames:90}).error,/existing duration/)
  assert.equal(ask(req).data.action,'updated');assert.equal(src.projectItem.getMediaPath(),file)
})
test('duplicated, trimmed, unrecognised and stale overlay selections refuse update',()=>{
  const {ask,req,seq,src}=init(true)
  seq.videoTracks[2].clips.push(clip(src.projectItem,100,160));assert.match(ask(req).error,/used more than once/)
  seq.videoTracks[2].clips.pop();src.inPoint=t(1);assert.match(ask(req).error,/trimmed/)
  src.setSelected(false);assert.equal(ask(req).ok,false)
  assert.equal(src.projectItem.getMediaPath(),old)
  const b=init();assert.equal(b.ask({...b.req,mode:'update'}).ok,false)
})
test('an occupied target during import prevents overwrite',()=>{
  const {ask,seq,project,req}=init()
  const real=project.importFiles
  project.importFiles=(...args)=>{seq.videoTracks[1].clips.push(clip(media('new'),55,60));return real(...args)}
  assert.match(ask(req).error,/changed during import/);assert.equal(seq.videoTracks[1].clips.length,1)
})

test('a playhead move during render preserves the originally requested frame',()=>{
  const {seq,ask,req}=init()
  assert.equal(ask({...req,op:'plan'}).data.start,40)
  seq.getPlayerPosition=()=>t(135)
  assert.equal(ask(req).ok,true)
  assert.equal(seq.videoTracks[1].clips[0].start.ticks,t(40).ticks)
})
