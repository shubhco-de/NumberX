const rates={'23.976':10594584000,'24':10584000000,'25':10160640000,'29.97':8475667200,'30':8467200000,'50':5080320000,'59.94':4237833600,'60':4233600000}
let rateName='30',stopRequested=false,downloads=[]
function showSpecs(){
  const [w,h]=sizes[aspect]
  fps=offlineMovie.ratio(rates[rateName]).fps
  $('state').textContent='Offline · '+w+' × '+h+' · '+rateName+' fps · '+(s.back?'Solid background':'Transparent MOV')
  $('refresh').title='Output settings';$('refresh').setAttribute('aria-label','Output settings')
  resize()
}
function outputDialog(){
  modal('Output settings',field('Frame size','<select id="ratioPick">'+options(Object.fromEntries(Object.entries(sizes).map(([k,[w,h]])=>[k,k+' · '+w+' × '+h])),aspect)+'</select>')+field('Frame rate','<select id="ratePick">'+options(Object.keys(rates).sort((a,b)=>a-b),rateName)+'</select>')+'<p class="note">Match your Premiere sequence. This page renders locally and leaves your project unchanged.</p><button class="action primary" id="confirmSize">Done</button>')
  on('confirmSize',()=>{aspect=$('ratioPick').value;rateName=$('ratePick').value;showSpecs();dlg.close()})
}
actionUI=()=>{$('create').innerHTML=icon('down')+'Render MOV';$('apply').textContent='Output';showSpecs()}
async function renderLocal(){
  if(busy)return
  if(document.querySelector('.invalid'))return toast('Correct the highlighted value first.')
  busy=true;stopRequested=false
  try{
    for(const u of downloads)URL.revokeObjectURL(u)
    downloads=[]
    const [width,height]=sizes[aspect],ticks=rates[rateName],seq={width,height,ticks},settings=copy(s),out={}
    const token=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
    const stem='NumberX-'+token
    modal('Rendering locally','<p class="note" id="progressMsg">Preparing frames…</p><progress id="meter" max="1" value="0"></progress><button class="action" id="cancelJob">Cancel</button>')
    $('exit').hidden=true
    on('cancelJob',()=>{stopRequested=true;$('cancelJob').disabled=true})
    const frames=await offlineMovie.render({settings,seq,canvas:document.createElement('canvas'),art:ART,file:out,cancelled:()=>stopRequested,progress:(n,total)=>{
      $('meter').value=n/total;$('progressMsg').textContent='Frame '+n+' of '+total
    }})
    const info={schema:1,media:stem+'.mov',frames,width,height,ticks,settings}
    downloads.push(URL.createObjectURL(new Blob(out.parts,{type:'video/quicktime'})))
    downloads.push(URL.createObjectURL(new Blob([JSON.stringify(info,null,2)],{type:'application/json'})))
    modal('Movie ready','<p class="message">'+width+' × '+height+' · '+frames+' frames · '+(out.size/1048576).toFixed(1)+' MB</p><a id="saveMovie" class="action primary" download="'+stem+'.mov">Save MOV</a><a id="saveInfo" class="action" download="'+stem+'.json">Save settings</a><p class="note">Save both files in the same folder. Import the MOV into Premiere and place it above the footage. The NumberX panel can reload the settings from the matching JSON.</p>')
    $('saveMovie').href=downloads[0];$('saveInfo').href=downloads[1]
  }catch(e){
    if(stopRequested){dlg.close();toast('Render cancelled')}
    else modal('Render stopped','<p class="message">'+esc(e.message)+'</p>')
  }finally{busy=false}
}
on('timeline',savePreset);on('create',renderLocal)
for(const id of ['apply','spec','ratio','refresh'])on(id,outputDialog)
on('menu',()=>{
  modal('NumberX · Offline','<button id="outputMenu" class="action">Output settings</button><button class="action" id="resetOffline">Reset counter</button><p class="note">The local renderer creates a QuickTime Animation movie and an optional JSON settings file. For automatic placement and editing open the panel inside Premiere.</p>')
  on('outputMenu',outputDialog)
  on('resetOffline',()=>{push();s=copy(presets[0].data);tab='Count';sync();dlg.close();stopAtEnd()})
})
dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
