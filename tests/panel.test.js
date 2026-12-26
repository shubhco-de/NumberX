/* Exercise the panel against small test doubles. These tests do not emulate CSS or Premiere. */
const {test}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')

const noop=()=>{}
const fakeCtx=()=>new Proxy({measureText:()=>({width:58}),createLinearGradient:()=>({addColorStop:noop})},{get:(obj,k)=>obj[k]??noop})
class Element {
  constructor(tag,attrs=''){
    this.tagName=tag.toUpperCase();this.attributes={};this.dataset={};this.els=[];this.style={setProperty:noop}
    this.clientWidth=tag==='canvas'?450:960;this.clientHeight=230;this.scrollTop=0
    this.innerText='';this._html=''
    this.classList={toggle:noop,contains:()=>false,remove:noop}
    for(let m of attrs.matchAll(/([a-z0-9-]+)="([^"]*)"/gi)){
      const [,k,v]=m
      if(k.startsWith('data-'))this.dataset[k.substring(5)]=v
      else this[k]=v
      this.attributes[k]=v
    }
    if(this.id==='screen')this.clientWidth=488
    this.value=this.value||''
    if(tag==='canvas')this.getContext=()=>this.context??=fakeCtx()
  }
  closest(q){return q===this.tagName.toLowerCase()?this:null}
  set innerHTML(str){
    this._html=str;this.els=[]
    const stack=[this]
    for(const m of str.matchAll(/<(\/?)([\w-]+)([^>]*)>/g)){
      let [,end,tag,attrs]=m
      if(end){if(stack.length>1)stack.pop();continue}
      let child=new Element(tag,attrs);stack.at(-1).els.push(child)
      if(!['meta','br','input','link','hr','img'].includes(tag)&&!attrs.endsWith('/'))stack.push(child)
    }
  }
  get innerHTML(){return this._html}
  get firstChild(){return this.els[0]}
  addEventListener(){}
  scrollIntoView(){}
  getAttribute(k){return this.attributes[k]}
  setAttribute(k,v){this.attributes[k]=v}
  querySelectorAll(q){
    let results=[]
    function visit(s){
      for(const e of s.els){
        let match=false
        if(q[0]==='#')match=e.id===q.slice(1)
        else if(q[0]==='.')match=(e.class||'').split(' ').includes(q.slice(1))
        else if(q.includes('[')){
          const [,tag,key,val]=q.match(/^([a-z]*)\[([a-z-]+)(?:="?([^"\]]+)"?)?\]/)||[]
          match=(!tag||tag===e.tagName.toLowerCase())&&(key in e.attributes)&&(!val||e.attributes[key]===val)
        }else match=q===e.tagName.toLowerCase()
        if(match)results.push(e)
        visit(e)
      }
    }
    visit(this);return results
  }
  querySelector(q){return this.querySelectorAll(q)[0]}
  getElementById(q){return this.querySelector('#'+q)}
  click(){return this.onclick({target:this})}
  focus(){}
  showModal(){this.open=true}
  close(){this.open=false}
}
test('panel and bridge run create, read settings, update and align using a temporary project and mock host',async()=>{
 const os=require('node:os'),url=require('node:url')
 const prefix=path.resolve(__dirname,'..','extension')
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'nx ui '))
 const sequence={project:path.join(scratch,'sample.prproj'),sequence:'1',sequenceName:'Reel',width:180,height:320,ticks:8467200000,head:34,count:0,selection:null}
 const actions=[]
 const host={run(q){
   if(q.op==='state')return JSON.stringify({ok:true,data:sequence})
   if(q.op==='plan')return JSON.stringify({ok:true,data:{track:1}})
   if(q.op==='commit'){
     actions.push(q.mode)
     sequence.selection={media:q.file,clipId:'item',start:34,end:34+q.frames,track:1}
     return JSON.stringify({ok:true,data:{action:q.mode==='update'?'updated':'created',track:1}})
   }
 }}
 try{
  const doc=new Element('document')
  doc.innerHTML=fs.readFileSync(path.join(prefix,'index.html'),'utf8').split('<body>')[1].split('<script src')[0]
  doc.createElement=()=>require('@napi-rs/canvas').createCanvas(1,1)
  const win={location:{href:url.pathToFileURL(path.join(prefix,'index.html')).href},cep_node:{require},__adobe_cep__:{evalScript:(script,callback)=>callback(vm.runInNewContext(script,{NumberXHost:host}))},innerWidth:384,addEventListener:noop}
  const env=vm.createContext({document:doc,window:win,performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame:noop,setTimeout:noop,clearTimeout:noop,ResizeObserver:class{observe(){}},localStorage:{getItem:key=>key==='numberx.auto'?'off':null,setItem:noop}})
  for(const name of ['core','motion','panel'])vm.runInContext(fs.readFileSync(path.join(prefix,name+'.js'),'utf8'),env)
  await new Promise(setImmediate)
  const el=q=>doc.getElementById(q)
  assert.match(el('state').textContent,/Reel/)
  assert.equal(doc.querySelectorAll('.mode').length,8)
  for(const t of doc.querySelectorAll('.tab'))t.click()
  doc.querySelectorAll('.tab')[1].click();assert.equal(doc.querySelectorAll('.style').length,58)
  doc.querySelectorAll('.tab')[0].click()
  el('presets').click();assert.equal(doc.querySelectorAll('.load').length,20)
  doc.querySelectorAll('.load')[5].click()
  await el('create').click()
  assert.deepEqual(actions,['create'],el('state').textContent)
  assert.match(el('state').textContent,/Editing/)
  const live=sequence.selection.media
  assert(fs.existsSync(live))
  const field=doc.querySelectorAll('[data-k="to"]')[0];field.value='7.3'
  el('edit').oninput({target:field})
  await el('create').click()
  assert.deepEqual(actions,['create','update'])
  assert.notEqual(sequence.selection.media,live)
  await el('timeline').click()
  assert.match(el('state').textContent,/7.3×/)
  assert.equal(fs.readdirSync(path.dirname(live)).length,4)
  el('apply').click()
  await el('apply').click();assert.deepEqual(actions,['create','update','align'])
 }finally{fs.rmSync(scratch,{recursive:true,force:true})}
})


test('standalone HTML produces a matching MOV and a panel-readable JSON file without Premiere',async()=>{
 const os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto')
 const build=require('../scripts/build-offline')
 const src=build()
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'nx web '))
 const doc=new Element('document'),urls=new Map()
 try{
  doc.innerHTML=src.split('<body>')[1].split('<script>')[0]
  const {createCanvas}=require('@napi-rs/canvas')
  doc.createElement=()=>createCanvas(1,1)
  const win={innerWidth:900,addEventListener:noop}
  const env=vm.createContext({document:doc,window:win,crypto:crypto.webcrypto,performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame:noop,setTimeout,clearTimeout,ResizeObserver:class{observe(){}},localStorage:{getItem:key=>key==='numberx.auto'?'off':null,setItem:noop},TextEncoder,Blob,URL:{createObjectURL(blob){const u='blob:'+urls.size;urls.set(u,blob);return u},revokeObjectURL(u){urls.delete(u)}}})
  const js=Array.from(src.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1])
  assert.equal(js.length,3)
  for(const name of js){
    assert(src.includes("'sha256-"+crypto.createHash('sha256').update(name).digest('base64')+"'"))
    vm.runInContext(name,env)
  }
  const el=q=>doc.getElementById(q)
  el('apply').click()
  el('ratioPick').value='9:16';el('ratePick').value='29.97';el('confirmSize').click()
  const field=doc.querySelectorAll('[data-k="duration"]')[1]
  field.value='.2'
  el('edit').oninput({target:field})
  await el('create').click()
  assert(el('saveMovie'),el('modal').innerHTML)
  for(let item of [el('saveMovie'),el('saveInfo')]){
    const data=Buffer.from(await urls.get(item.href).arrayBuffer())
    fs.writeFileSync(path.join(scratch,item.download),data)
  }
  const file=path.join(scratch,el('saveMovie').download)
  const nx=require('../extension/core'),project=require('../extension/lib/project')
  const info=project.readSidecar(file,nx.base)
  assert.equal(info.frames,24);assert.equal(info.width,1080);assert.equal(info.height,1920)
  const ART=vm.runInNewContext(fs.readFileSync(require.resolve('../extension/motion'),'utf8')+';ART',{NX:nx})
  const approved=path.join(scratch,'from-cep.mov')
  await require('../extension/lib/movie').render({settings:info.settings,seq:info,art:ART,canvas:createCanvas(1,1),file:approved})
  assert(fs.readFileSync(approved).equals(fs.readFileSync(file)))
  cp.execFileSync('ffmpeg',['-v','error','-xerror','-i',file,'-f','null','-'])
 }finally{fs.rmSync(scratch,{recursive:true,force:true})}
})
