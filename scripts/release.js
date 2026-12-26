'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto')
const updates=require('../extension/lib/updates')
const root=path.resolve(__dirname,'..'),panel=path.join(root,'extension')
const version=process.argv[2], repository=process.argv[3]||''
if(!updates.newer(version,'0.0.0')||(repository&&!updates.repoOK(repository)))throw Error('Expected a numeric version and optional OWNER/NumberX.')
const keyfile=process.env.NUMBERX_KEY
if(!keyfile||!path.isAbsolute(keyfile)||path.resolve(keyfile).startsWith(root+path.sep))throw Error('Set NUMBERX_KEY to a protected private key path outside the source tree.')
if(!fs.existsSync(keyfile)){
  if(process.env.INIT_NUMBERX_KEY!=='yes')throw Error('Signing key unavailable.')
  const k=crypto.generateKeyPairSync('ed25519')
  fs.writeFileSync(keyfile,k.privateKey.export({format:'pem',type:'pkcs8'}),{flag:'wx',mode:0o600})
}
const privateKey=crypto.createPrivateKey(fs.readFileSync(keyfile))
const publicKey=crypto.createPublicKey(privateKey).export({format:'pem',type:'spki'})
const info=path.join(panel,'release.json')
if(fs.existsSync(info)&&JSON.parse(fs.readFileSync(info)).publicKey!==publicKey)throw Error('Wrong release key.')
const manifest=path.join(panel,'CSXS/manifest.xml')
fs.writeFileSync(manifest,fs.readFileSync(manifest,'utf8')
 .replace(/ExtensionBundleVersion="[^"]+"/,'ExtensionBundleVersion="'+version+'"')
 .replace(/(Id="com\.numberx\.premiere\.panel" Version=")[^"]+"/,'$1'+version+'"'))
fs.writeFileSync(info,JSON.stringify({version,repository,publicKey},null,2)+'\n')
const pkgFile=path.join(root,'package.json')
const meta=JSON.parse(fs.readFileSync(pkgFile,'utf8'))
meta.version=version
fs.writeFileSync(pkgFile,JSON.stringify(meta,null,2)+'\n')
const files={}
for(const file of updates.names)files[file]=fs.readFileSync(path.join(panel,file),'utf8')
const body=JSON.stringify({version,files})
const signature=crypto.sign(null,Buffer.from(body),privateKey).toString('base64')
if(!updates.verify({body,signature},{publicKey,repository,version:'0.0.0'}))throw Error('Release verification failed.')
fs.writeFileSync(path.join(root,'numberx-update.json'),JSON.stringify({body,signature})+'\n')
console.log('Verified signed NumberX version '+version+(repository?' for '+repository:' (offline channel)'))
