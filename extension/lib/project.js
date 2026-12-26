'use strict'
const path=require('path'),fs=require('fs'),os=require('os'),crypto=require('crypto')
const Movie=require('./movie')
const pattern=/^NumberX-[0-9a-f]{24}\.mov$/
function typesafe(raw,defaults){
  const data={}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Missing counter settings')
  for(const k of Object.keys(defaults)){
    const v=raw[k]
    if(k==='curve'){
      if(!Array.isArray(v)||v.length!==4||!v.every(n=>Number.isFinite(n)&&Math.abs(n)<3))throw Error('Invalid easing curve')
    }else if(typeof v!==typeof defaults[k] || (typeof v==='number'&&(!Number.isFinite(v)||Math.abs(v)>1e15)) ||
      (typeof v==='string'&&(v.length>128||(String(defaults[k])[0]==='#'&&!/^#[0-9a-f]{6}$/i.test(v)))) )throw Error('Invalid setting: '+k)
    data[k]=v
  }
  if(!Number.isInteger(data.precision)||data.precision<0||data.precision>10||data.pad<1||data.pad>15||
     !Number.isInteger(data.mode)||data.mode<0||data.mode>7||data.duration<.1||data.duration>60||
     data.delay<0||data.delay>10||data.hold<0||data.hold>30||data.radius>60||data.soft>40||
     data.scale>200||data.size>180||!['in','us','eu','space','custom','plain'].includes(data.format))throw Error('Unsupported counter settings')
  return data
}
function readSidecar(filename,defaults){
  if(!filename||!pattern.test(path.basename(filename)))throw Error('Select a single NumberX movie on the timeline.')
  const side=filename.slice(0,-4)+'.json'
  if(!fs.existsSync(side))throw Error('Keep the matching NumberX JSON file beside this movie.')
  const stat=fs.lstatSync(side)
  if(!stat.isFile()||stat.size>16384)throw Error('Unexpected counter data file')
  const raw=JSON.parse(fs.readFileSync(side,'utf8'))
  if(raw.schema!==1||raw.media!==path.basename(filename)||!Number.isInteger(raw.frames))throw Error('Counter and settings do not match')
  return {...raw,settings:typesafe(raw.settings,defaults)}
}
function folder(seq){
  const dir=seq.project&&path.isAbsolute(seq.project)?path.dirname(seq.project):path.join(os.homedir(),'Movies')
  return path.join(dir,'NumberX Media')
}
function bridge(cep){
  return function call(payload){
    return new Promise((resolve,reject)=>{
      const body=JSON.stringify(payload).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')
      const js='NumberXHost.run('+body+')'
      const timeout=setTimeout(()=>reject(Error('Premiere did not respond. Check the timeline before retrying.')),payload.op==='commit'?90000:18000)
      cep.evalScript(js,result=>{
        clearTimeout(timeout)
        let a
        try{a=JSON.parse(result)}catch(_){return reject(Error('Premiere bridge unavailable. Reopen NumberX from Window > Extensions.'))}
        if(!a || !a.ok)return reject(Error(a&&a.error||'Premiere returned no data'))
        resolve(a.data)
      })
    })
  }
}
async function run({call,seq,mode,settings,base,art,canvas,progress,cancelled,selected,output,testing=false}){
  const data=typesafe(settings,base)
  const frames=Movie.schedule(data,seq).frames
  if(mode==='update'&&(!selected||!seq.selection||seq.selection.media!==selected.path||seq.selection.clipId!==selected.id))
    throw Error('Selection changed. Select the original counter and click Load selected.')
  const request={mode,frames,originalFrames:selected?selected.frames:0,seq}
  if(mode!=='export')await call({...request,op:'plan'})
  const dir=testing?output:folder(seq)
  fs.mkdirSync(dir,{recursive:true})
  if(!fs.lstatSync(dir).isDirectory())throw Error('Choose a writable project folder.')
  const stem='NumberX-'+crypto.randomBytes(12).toString('hex')
  const file=path.join(dir,stem+'.mov'),side=path.join(dir,stem+'.json')
  const partial=file+'.part'
  await Movie.render({settings:data,seq,art,canvas,file:partial,progress,cancelled})
  try{
    fs.writeFileSync(side,JSON.stringify({schema:1,media:path.basename(file),frames,width:seq.width,height:seq.height,ticks:seq.ticks,settings:data},null,2),{flag:'wx'})
    fs.renameSync(partial,file)
  }catch(e){try{fs.unlinkSync(partial)}catch(_){}throw e}
  if(mode==='export')return {file,frames,action:'exported'}
  try{
    const result=await call({...request,file,op:'commit'})
    return {...result,file,frames}
  }catch(e){e.movie=file;throw e}
}
module.exports={bridge,run,folder,readSidecar,typesafe,pattern}
