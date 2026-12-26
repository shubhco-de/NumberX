'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto')
const U=require('../extension/lib/updates')
test('newer verified updates install atomically and retain prior files',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'nx-test-'))
 try{
  const dir=path.join(temp,'Library/Application Support/Adobe/CEP/extensions/com.numberx.premiere')
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(path.join(dir,'previous.flag'),'old')
  const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519')
  const config={version:'0.2.0',publicKey:publicKey.export({type:'spki',format:'pem'}),repository:'example/NumberX'}
  const files=Object.fromEntries(U.names.map(n=>[n,'new']))
  files['release.json']=JSON.stringify({...config,version:'0.2.1'})
  const sign=data=>{const body=JSON.stringify(data);return {body,signature:crypto.sign(null,Buffer.from(body),privateKey).toString('base64')}}
  const pkg={version:'0.2.1',files},env=sign(pkg)
  assert.throws(()=>U.verify({...env,body:env.body+' '},config))
  assert.throws(()=>U.verify(sign({...pkg,files:{...files,'../unknown':'abc'}}),config))
  assert.equal(U.verify(env,{...config,version:'0.2.1'}),null)
  const ok=U.verify(env,config)
  const old=U.apply(dir,ok,temp)
  assert.equal(fs.readFileSync(path.join(old,'previous.flag'),'utf8'),'old')
  assert.equal(fs.readFileSync(path.join(dir,'panel.js'),'utf8'),'new')
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
})
test('release config and files agree with the signed channel',()=>{
 const cfg=require('../extension/release.json'),env=require('../numberx-update.json')
 const pkg=U.verify(env,{...cfg,version:'0.0.0'})
 assert.equal(pkg.version,cfg.version)
 for(const f of U.names)assert.equal(pkg.files[f],fs.readFileSync(path.resolve(__dirname,'../extension',f),'utf8'),f)
 assert(!U.repoOK('example/NumberX/../other'))
})
test('the configured GitHub check verifies the published format, current version and tampering',async t=>{
 const https=require('node:https'),{EventEmitter}=require('node:events'),{Readable}=require('node:stream')
 const root=path.resolve(__dirname,'../extension')
 const config=require('../extension/release.json')
 const payload=require('../numberx-update.json')
 let response=JSON.stringify(payload),calls=0
 t.mock.method(https,'get',(url,options,cb)=>{
   calls++
   assert.equal(url,'https://raw.githubusercontent.com/shubhco-de/NumberX/main/numberx-update.json')
   const req=new EventEmitter()
   req.setTimeout=()=>{}
   const res=Readable.from([Buffer.from(response)])
   res.statusCode=200
   process.nextTick(()=>cb(res))
   return req
 })
 assert.equal(await U.check(root),'NumberX '+config.version+' is up to date.')
 response=JSON.stringify({...payload,body:payload.body+' '})
 await assert.rejects(U.check(root),/signature/)
 assert.equal(calls,2)
})
