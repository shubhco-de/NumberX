'use strict'
// Pack the shared panel editor and movie writer into a local, network-free page.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
function build(){
  const get=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8').replace(/\r\n/g,'\n')
  const render=get('extension/lib/movie.js')
  const app=get('extension/panel.js')
  const before=(s,t)=>{if(!s.includes(t))throw Error('Build marker missing '+t);return s.slice(0,s.indexOf(t))}
  const after=(s,t)=>{if(!s.includes(t))throw Error('Build marker missing '+t);return s.slice(s.indexOf(t))}
  const lib=get('scripts/browser-bytes.js')+'\n'+before(after(render,'const concat='),'module.exports=')+'\nreturn {render,schedule,ratio}'
  const shell=before(app,'let rootPath,requireNode')
  const keys=before(after(app,"document.addEventListener('keydown'"),'adapt();sync();draw();connect()')
  const code=shell+'\nconst offlineMovie=(()=>{\n'+lib+'\n})()\n'+get('scripts/offline-ui.js')+'\n'+keys+'\nadapt();sync();draw();showSpecs()\n})()'
  const scripts=[get('extension/core.js'),get('extension/motion.js'),code]
  const hashes=scripts.map(s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'").join(' ')
  for(const s of scripts){if(s.includes('</script'))throw Error('Unsafe script boundary');new Function(s)}
  return before(get('extension/index.html'),'<script src=')
    .replace("script-src 'self'",'script-src '+hashes)
    .replace('<title>NumberX</title>','<title>NumberX · Offline renderer</title>')
    .replace('<link rel="stylesheet" href="./panel.css">',()=>'<style>'+get('extension/panel.css')+'\na.action{display:flex;align-items:center;justify-content:center;text-decoration:none;color:inherit}a.primary{color:#271008}</style>')
    .replace('Connecting to Premiere…','Offline renderer')
    .replace(/<button id="timeline".*?<\/button>/,'<button id="timeline" class="row tool" data-icon="save">Save preset</button>')
    .replace('title="Add a transparent overlay at the start of the selected video clip"','title="Choose frame size and rate"')
    .replace('Align to clip','Output')
    .replace('Create counter','Render MOV')
    +scripts.map(s=>'<script>'+s+'</script>').join('\n')+'</body></html>\n'
}
module.exports=build
if(require.main===module){
  const target=process.argv[2]||path.resolve(__dirname,'../dist/NumberX-Offline.html')
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.writeFileSync(target,build())
}
