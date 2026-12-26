'use strict'
// Never run a downloaded script to perform an update. Only accept the fixed
// file list in a release signed with the matching NumberX maintainer key.
const https=require('https'),fs=require('fs'),path=require('path'),os=require('os')
const crypto=require('crypto'),{Buffer}=require('buffer')
const names=['CSXS/manifest.xml','host/NumberX.jsx','index.html','panel.css','panel.js','core.js','motion.js','lib/project.js','lib/movie.js','lib/updates.js','release.json']
const repoOK=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/NumberX$/i.test(s)
const semver=x=>typeof x==='string'&&/^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/.test(x)
function newer(a,b){
  if(!semver(a)||!semver(b))throw Error('Invalid NumberX version')
  const [A,B]=[a,b].map(v=>v.split('.').map(Number))
  for(let i=0;i<3;i++)if(A[i]!==B[i])return A[i]>B[i]
  return false
}
function get(repo){
  if(!repoOK(repo))return Promise.reject(Error('No GitHub release channel configured.'))
  return new Promise((resolve,reject)=>{
    const req=https.get('https://raw.githubusercontent.com/'+repo+'/main/numberx-update.json',
      {headers:{'User-Agent':'NumberX-Mac-Updater','Accept':'application/json'}},res=>{
        if(res.statusCode!==200){res.resume();reject(Error('Release channel unavailable ('+res.statusCode+').'));return}
        const chunks=[];let size=0
        res.on('data',chunk=>{size+=chunk.length;if(size>2000000)req.destroy(Error('Release too large'));else chunks.push(chunk)})
        res.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch(e){reject(e)}})
        res.on('error',reject)
      })
    req.setTimeout(12000,()=>req.destroy(Error('GitHub did not respond.')))
    req.on('error',reject)
  })
}
function verify(env,current){
  if(!env||typeof env.body!=='string'||typeof env.signature!=='string'||!current.publicKey||
    !crypto.verify(null,Buffer.from(env.body,'utf8'),current.publicKey,Buffer.from(env.signature,'base64')))throw Error('Update signature not recognised.')
  const pkg=JSON.parse(env.body)
  if(!newer(pkg.version,current.version))return null
  if(Object.keys(pkg.files).length!==names.length||!names.every(f=>typeof pkg.files[f]==='string'))throw Error('Unexpected update files.')
  const info=JSON.parse(pkg.files['release.json'])
  if(info.version!==pkg.version||info.publicKey!==current.publicKey||info.repository!==current.repository)throw Error('Update identity changed.')
  return pkg
}
function apply(dir,pkg,home=os.homedir()){
  const base=path.join(home,'Library','Application Support','Adobe','CEP')
  if(path.resolve(dir)!==path.join(base,'extensions','com.numberx.premiere')||fs.realpathSync(dir)!==fs.realpathSync(base)+'/extensions/com.numberx.premiere')throw Error('Auto-update needs a standard user installation.')
  if(!semver(pkg.version))throw Error('Invalid version')
  const backupRoot=path.join(base,'NumberX Backups')
  fs.mkdirSync(backupRoot,{recursive:true})
  const tmp=fs.mkdtempSync(path.join(backupRoot,'update-'))
  const next=path.join(tmp,'new'),old=path.join(tmp,'previous')
  for(const f of names){const target=path.join(next,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,pkg.files[f],{flag:'wx'})}
  fs.renameSync(dir,old)
  try{fs.renameSync(next,dir)}catch(e){fs.renameSync(old,dir);throw e}
  return old
}
async function check(root){
  const config=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'))
  if(!config.repository)return 'The GitHub release channel has not been published yet.'
  const pkg=verify(await get(config.repository),config)
  if(!pkg)return 'NumberX '+config.version+' is up to date.'
  apply(root,pkg)
  return 'Installed NumberX '+pkg.version+'. Restart Premiere to use it.'
}
module.exports={names,verify,apply,check,newer,repoOK}
