/* NumberX · Premiere Pro CEP panel for Mac */
(()=>{
'use strict'
const {clamp,base,modes,formats,curves,styles,presets,length,phase,value,label}=NX
const $=id=>document.getElementById(id)
const all=(q,e=document)=>Array.from(e.querySelectorAll(q))
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icons={
 undo:'M4 11 10 5M4 11l6 6M4 11h10q6 0 6 8',
 redo:'M20 11 14 5m6 6-6 6m6-6H10q-6 0-6 8',
 grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 dots:'M4 12h.1m7.9 0h.1m7.9 0h.1',
 dock:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2zM14 4v16',
 safe:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5m4-7h10v8H7z',
 alpha:'M3 3h18v18H3zM4 4h7v7H4zm8 8h8v8h-8z',
 expand:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
 shrink:'M9 4v5H3m12-5v5h6M3 15h6v5m6 0v-5h6',
 play:'M6.5 4.3Q6.5 3.2 7.5 3.9L20 11.4Q21 12 20 12.6L7.5 20.1Q6.5 20.8 6.5 19.7Z',
 pause:'M6 4h3v16H6zM15 4h3v16h-3z',
 loop:'M3 10V9q0-3 4-3h13m-3-3 3 3-3 3m4 5v1q0 3-4 3H4m3-3-3 3 3 3',
 replay:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 count:'M10 3 6 21m12-18-4 18M4 9h17M3 15h17',
 style:'M12 3c-5 0-9 4-9 9s4 9 9 9q3 0 2-3t3-3q5 0 4-5-2-7-9-7M7 12h.5M9 8h.5M14 7h.5M17 10h.5',
 text:'M3 8V5h13v3M9.5 5v14m-3 0h6M15 12v-1h7v1m-3.5-1v8m-2 0h4',
 effects:'M11 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 3v5m-2.5-2.5h5M4 3v4M2 5h4',
 motion:'M3 18c9 0 9-12 18-12M3 13c6 0 6-10 15-10M6 21c9 0 9-10 15-10',
 swap:'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',
 timeline:'M4 5h16v5H4zm0 9h10v5H4zM18 12v9',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',down:'M6 9l6 6 6-6',
 close:'M6 6l12 12M6 18 18 6',star:'m12 3 2.9 5.9 6.5 1-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-1z',
 check:'M4 12l5 5L20 6',save:'M6 4h12v17l-6-4-6 4z',
 trash:'M4 6h16M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7'
}
function icon(k){return '<svg class="icon" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='dots'?4:1.65)+'" style="'+(k==='dots'?'stroke-width:4':'')+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(k==='alpha'?'<path fill="currentColor" stroke="none" d="M3 3h9v9H3zM12 12h9v9h-9z"/>':'')+'<path d="'+icons[k]+'"/></svg>'}
function bindIcons(el=document){for(const b of all('[data-icon]',el)){b.innerHTML=icon(b.dataset.icon)+b.innerHTML;if(b.title&&!b.innerText.trim())b.setAttribute('aria-label',b.title)}}
bindIcons()
const press=(b,v)=>b.setAttribute('aria-pressed',String(v))
const on=(id,fn)=>$(id).onclick=fn
const copy=obj=>JSON.parse(JSON.stringify(obj))
let s=copy(presets[0].data),time=length(s),playing=false,loop=false,raf,start,tab='Count',aspect='16:9',fps=30,guides=false,alpha=false,expanded=false
let selected=null,dirty=false,busy=false,undo=[],redo=[],lastEdit='',lastTime=0,activeStyle='All',timer
let saved=[],stars=[],recent=[],persist=true
const key='numberx.library.v1'
try {const prefs=JSON.parse(localStorage.getItem(key)||'{}');({saved=[],stars=[],recent=[]}=prefs)} catch{persist=false}
function store(){
  try{localStorage.setItem(key,JSON.stringify({saved,stars,recent}))}catch{persist=false}
}
function toast(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,2600)}
const data=()=>({s})
function historyUI(){$('undo').disabled=!undo.length;$('redo').disabled=!redo.length}
function push(k){
  const now=performance.now()
  if(!k||lastEdit!==k||now-lastTime>720){undo.push(copy(data()));if(undo.length>90)undo.shift()}
  lastTime=now;lastEdit=k;redo=[];historyUI()
}
function restore(from,to){
  if(!from.length)return
  to.push(copy(data()));({s}=from.pop());lastEdit='';mark();sync();stopAtEnd()
}
on('undo',()=>restore(undo,redo));on('redo',()=>restore(redo,undo))
const cv=$('view'),ctx=cv.getContext('2d')
const sizes={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080],'4:5':[1080,1350],'4K':[3840,2160]}
function resize(){
  const [a,b]=sizes[aspect],screen=$('screen'),frame=$('frame')
  const w=Math.min(screen.clientWidth,screen.clientHeight*a/b),h=w*b/a
  if(w<=0)return
  frame.style.width=w+'px';frame.style.height=h+'px'
  const dpr=Math.max(1.5,Math.min(3,window.devicePixelRatio||1))
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)
  $('safeBox').classList.toggle('reel',aspect==='9:16')
  $('ratio').innerHTML=aspect+icon('down')
  $('spec').textContent=a+' × '+b+'  ·  '+Number(fps.toFixed(3))+' fps'
  draw()
}
function rail(el){el.style.setProperty('--amount',clamp((+el.value-el.min)/(el.max-el.min))*100+'%')}
function draw(){
  const dur=length(s)
  time=clamp(time,0,dur)
  const frame=Math.floor((time+1e-6)*fps)
  const sample=time>=dur?dur:frame>=Math.max(1,Math.min(Math.round(dur*fps)-1,Math.round((s.delay+s.duration)*fps)))?Math.max(s.delay+s.duration,frame/fps):frame/fps
  ART.render(ctx,s,sample,cv.width,cv.height)
  $('seek').max=dur;$('seek').value=time;rail($('seek'))
  if(!playing)cv.setAttribute('aria-label',label(value(phase(sample,s),s),s))
  $('time').textContent=time.toFixed(2)+'s';$('total').textContent=dur.toFixed(2)+'s'
}
function pause(){
  playing=false;cancelAnimationFrame(raf)
  $('play').innerHTML=icon('play');$('play').title='Play (Space)';$('play').setAttribute('aria-label','Play')
}
function tick(now){
  if(!playing)return
  time=(now-start)/1000
  if(time>=length(s)){
    if(loop){time=time%length(s);start=now-time*1000}
    else {time=length(s);pause()}
  }
  draw();if(playing)raf=requestAnimationFrame(tick)
}
function play(reset=false){
  cancelAnimationFrame(raf);if(reset||time>=length(s)-.0001)time=0
  playing=true;$('play').innerHTML=icon('pause');$('play').title='Pause (Space)';$('play').setAttribute('aria-label','Pause')
  start=performance.now()-time*1000;raf=requestAnimationFrame(tick)
}
function stopAtEnd(){pause();time=length(s);draw()}
const toggle=()=>playing?pause():play()
on('play',toggle);on('screen',toggle);on('replay',()=>play(true))
on('loop',()=>{loop=!loop;press($('loop'),loop)})
$('seek').oninput=e=>{pause();time=+e.target.value;draw()}
on('guides',()=>{guides=!guides;press($('guides'),guides);$('safeBox').hidden=!guides})
on('alpha',()=>{alpha=!alpha;press($('alpha'),alpha);$('frame').classList.toggle('check',alpha)})
function adapt(){
  $('panel').classList.toggle('narrow',!expanded&&window.innerWidth<770)
  $('panel').classList.toggle('big',expanded)
  $('expand').innerHTML=icon(expanded?'shrink':'expand')
  $('expand').setAttribute('aria-label',expanded?'Exit expanded preview':'Expand preview')
  $('expand').title=$('expand').getAttribute('aria-label')
  resize()
}
on('expand',()=>{expanded=!expanded;adapt()})
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe($('screen'));window.addEventListener('resize',adapt)
function glyph(canvas,m,active) {
  const c=canvas.getContext('2d')
  canvas.width=210;canvas.height=90;c.scale(3,3)
  const color=active?'#ff9a6b':'#e7e6e9'
  c.fillStyle=color;c.textBaseline='middle';c.textAlign='center'
  function txt(t,x,y,n=21,a=1){c.globalAlpha=a;c.font='600 '+n+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif';c.fillText(t,x,y);c.globalAlpha=1}
  if(m===0){txt('1',22,16,21,.38);txt('2',35,16,21,.7);txt('3',48,16)}
  if(m===1){txt('2',28,16);txt('4',42,16);txt('3',42,-1,15,.28);txt('5',42,32,15,.28)}
  if(m===2){for(let j=0;j<3;j++){let x=12+16*j;c.globalAlpha=.15;c.beginPath();if(c.roundRect)c.roundRect(x,4,14,22,3);else c.rect(x,4,14,22);c.fill();c.globalAlpha=1;txt('7',x+7,16,17)}}
  if(m===3){for(let j=0;j<2;j++){let x=15+21*j;c.fillStyle=color;c.beginPath();if(c.roundRect)c.roundRect(x,3,19,24,4);else c.rect(x,3,19,24);c.fill();c.fillStyle='#27272a';txt(j?'4':'2',x+9.5,16,20);c.fillRect(x,14.5,19,1)}}
  if(m===4){ART.led(c,2,26,15,12,20);ART.led(c,4,44,15,12,20)}
  if(m===5){txt('2',26,19,17);txt('4',42,12,24);c.globalAlpha=.35;c.beginPath();c.ellipse(42,27,7,1,0,0,Math.PI*2);c.fill()}
  if(m===6){for(let i=8;i>=0;i--)txt('24',41-2*i,16,22,i?.12:.95)}
  if(m===7){txt('1',21,22,15,.48);txt('2',34,16,18,.74);txt('3',49,11,21)}
}
$('modes').innerHTML=modes.map((m,i)=>'<button class="mode" type="button" data-mode="'+i+'"><canvas aria-hidden="true"></canvas>'+m+'</button>').join('')
function modeUI(){
  all('.mode').forEach((b,i)=>{press(b,i===s.mode);glyph(b.firstChild,i,i===s.mode)})
}
all('.mode').forEach((b,i)=>b.onclick=()=>{if(i!==s.mode){push();s.mode=i;mark();modeUI()}play(true)})
const tabs=['Count','Style','Text','Effects','Motion']
$('tabs').innerHTML=tabs.map(t=>'<button class="tab">'+icon(t.toLowerCase())+t+'</button>').join('')
all('.tab').forEach((b,i)=>b.onclick=()=>{tab=tabs[i];editor()})
function options(obj,v){
  return Object.entries(Array.isArray(obj)?Object.fromEntries(obj.map(i=>[i,i])):obj).map(([k,t])=>'<option value="'+esc(k)+'" '+(String(v)===k?'selected':'')+'>'+esc(t)+'</option>').join('')
}
const field=(name,b)=>'<label class="field">'+name+b+'</label>'
const txt=(k,name,ph='',val=s[k])=>field(name,'<input data-k="'+k+'" type="text" autocomplete="off" placeholder="'+esc(ph)+'" value="'+esc(val)+'" maxlength="'+(['from','to'].includes(k)?30:24)+'">')
const select=(k,name,opts)=>field(name,'<select data-k="'+k+'">'+options(opts,s[k])+'</select>')
const num=(k,min,max,step=1,unit='',title=k)=>'<span class="box"><input aria-label="'+esc(title)+'" type="number" data-k="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+s[k]+'"><span class="unit">'+unit+'</span></span>'
const slide=(k,name,min,max,step=1,unit='')=>'<div class="inline"><span class="label">'+name+'</span><input aria-label="'+name+' slider" type="range" data-k="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+s[k]+'">'+num(k,min,max,step,unit,name)+'</div>'
const toggleField=(k,name)=>'<label class="toggle">'+name+'<input type="checkbox" data-k="'+k+'" '+(s[k]?'checked':'')+'></label>'
const color=(k,name)=>'<div class="field">'+name+'<span class="box colors"><input type="color" aria-label="'+name+'" data-k="'+k+'" value="'+s[k]+'"><input type="text" aria-label="'+name+' hex code" maxlength="7" data-k="'+k+'" value="'+s[k]+'"></span></div>'
const duo=(a,b,cl='')=>'<div class="grid2 '+cl+'">'+a+b+'</div>'
const group=(...a)=>'<div class="group">'+a.join('')+'</div>'
const chips=(list,k)=>'<div class="chips">'+list.map(t=>'<button data-'+k+'="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div>'
const extra=(name,content)=>'<details><summary>'+name+'</summary><div class="stack">'+content+'</div></details>'
const easing=()=>field('Easing','<div class="curveSelect"><svg width="23" height="18" viewBox="0 0 25 20"><path id="easeLine" fill="none" stroke="var(--key)" stroke-width="1.8" stroke-linecap="round"/></svg><select data-k="ease">'+options([...Object.keys(curves),'Custom'],s.ease)+'</select></div>')
function curveUI(){
  if($('easeLine'))$('easeLine').setAttribute('d',Array.from({length:45},(_,i)=>(i?'L':'M')+(1+i*.52)+' '+(16-12*NX.ease(i/44,s))).join(' '))
  const svg=$('curve')
  if(!svg)return
  const [u,v,a,b]=s.curve, x=20+260*u,y=120-90*v,r=20+a*260,q=120-90*b
  svg.innerHTML='<path d="M20 30H280M20 75H280M20 120H280M85 30V120M150 30V120M215 30V120" stroke="#36363b"/><path d="M20 120L'+x+' '+y+'M280 30L'+r+' '+q+'" stroke="#999"/><path d="M20 120 C'+x+' '+y+' '+r+' '+q+' 280 30" stroke="var(--key)" stroke-width="2" fill="none"/><g fill="#fff"><circle cx="'+x+'" cy="'+y+'" r="5"/><circle cx="'+r+'" cy="'+q+'" r="5"/></g>'
  let point=null
  function drag(e,down=false) {
    const rect=svg.getBoundingClientRect(),X=(e.clientX-rect.left)*300/rect.width,Y=(e.clientY-rect.top)*150/rect.height
    if(down){point=Math.hypot(X-x,Y-y)<Math.hypot(X-r,Y-q)?0:2;svg.setPointerCapture(e.pointerId);svg.dataset.point=point}
    if(!svg.hasPointerCapture(e.pointerId))return
    point=Number(svg.dataset.point);push('curve');s.curve[point]=clamp((X-20)/260);s.curve[point+1]=clamp((120-Y)/90,-.24,1.24)
    mark();curveUI();draw()
  }
  svg.onpointerdown=e=>drag(e,true);svg.onpointermove=e=>{if(e.buttons)drag(e)};svg.onpointerup=()=>play(true)
}
const curveField=()=>s.ease==='Custom'?'<svg id="curve" viewBox="0 0 300 150" preserveAspectRatio="none" aria-label="Drag the two white handles to adjust easing"></svg>':''
const formatAmount=k=>new Intl.NumberFormat(s.format==='in'?'en-IN':'en-US',{maximumFractionDigits:10,useGrouping:['in','us'].includes(s.format)}).format(s[k])
function countUI(){
  return '<div class="row order">'+txt('from','From','0',formatAmount('from'))+'<button class="i" id="swap" title="Swap start and end" aria-label="Swap start and end">'+icon('swap')+'</button>'+txt('to','To','100',formatAmount('to'))+'</div>'+
    slide('duration','Duration',.1,60,.1,'s')+
    duo(easing(),field('End hold',num('hold',0,30,.1,'s','End hold')),'pair')+curveField()+
    group(duo(select('format','Number format',formats),'<div class="field">Decimals<span class="stepper"><button class="i" data-step="-1" aria-label="Fewer decimals">'+icon('minus')+'</button><input type="number" min="0" max="10" data-k="precision" value="'+s.precision+'" aria-label="Decimal places"><button class="i" data-step="1" aria-label="More decimals">'+icon('plus')+'</button></span></div>','pair'),
      s.format==='custom'?txt('sep','Thousands separator'):'',
      duo(txt('before','Prefix','e.g. ₹'),txt('after','Suffix','e.g. %')),
      chips(['₹','$','€','%','+','K','M','Lakh','Cr','×'],'quick'))+
      extra('More options',slide('delay','Start delay',0,10,.1,'s')+duo(select('point','Decimal mark',{'.':'Period',',':'Comma'}),field('Minimum digits',num('pad',1,15)))+toggleField('steady','Fixed digit width'))
}
function styleUI(){
  return '<div class="row"><h3>Visual styles</h3><div class="grow"></div><span class="note">Keeps your values and font</span></div>'+chips(['All','Essentials','Metals','Gradients','Neon','Outlines'],'filter')+'<input id="styleSearch" placeholder="Search 58 styles" type="search" aria-label="Search styles"><div id="looks" class="stylegrid"></div>'
}
function looks(){
  const search=$('styleSearch').value.toLowerCase().trim()
  all('[data-filter]').forEach(b=>press(b,b.dataset.filter===activeStyle))
  $('looks').innerHTML=styles.map(({name,group,data:d},i)=>{
    if((activeStyle!=='All'&&group!==activeStyle)||!name.toLowerCase().includes(search))return ''
    const paint=d.gradient?'background:linear-gradient('+(d.angle+90)+'deg,'+d.fill+','+d.stop+');background-clip:text;-webkit-background-clip:text;color:transparent;':'color:'+d.fill+';'
    const fx=d.glow?'filter:drop-shadow(0 0 5px '+d.stop+');':d.stroke?'-webkit-text-stroke:1px '+d.lineColor+';':''
    const current=s.fill===d.fill&&s.stop===d.stop&&s.glow===d.glow&&s.stroke===d.stroke&&s.gradient===d.gradient
    return '<button class="style '+(current?'selected':'')+'" data-look="'+i+'"><b style="'+paint+fx+'">12,480</b><span>'+name+'</span></button>'
  }).join('')||'<div class="empty">No matching styles</div>'
}
function textUI(){
  const fonts=['System','Helvetica Neue','Arial','Avenir Next','Futura','Gill Sans','Georgia','Baskerville','Times New Roman','Menlo','Courier New','Impact','Verdana','Trebuchet MS','Kohinoor Devanagari','Optima','Palatino']
  return duo(select('font','Typeface',[...new Set([...fonts,s.font])]),select('weight','Weight',{300:'Light',400:'Regular',500:'Medium',600:'Semibold',700:'Bold',800:'Heavy',900:'Black'}),'pair')+
    slide('size','Size',25,180,1,'%')+slide('tracking','Tracking',-8,25)+duo(select('align','Alignment',['Left','Center','Right']),select('caps','Letter case',['Normal','Uppercase','Lowercase']))+
    toggleField('italic','Italic')+toggleField('steady','Fixed digit width')+group(slide('small','Affix size',30,140,1,'%'),toggleField('separate','Custom prefix and suffix colour'),s.separate?color('accent','Affix colour'):'')+
    extra('Use a local font',txt('font','Installed font family')+'<p class="note">Type the font family exactly as it appears in Font Book. The browser uses a fallback if it cannot find the font.</p>')
}
function effectsUI(){
  return duo(color('fill','Fill colour'),s.gradient?color('stop','End colour'):'')+toggleField('gradient','Gradient')+(s.gradient?slide('angle','Angle',0,360,1,'°'):'')+
  group(toggleField('stroke','Stroke'),s.stroke?duo(color('lineColor','Colour'),field('Width',num('line',.5,16,.5,'px'))):'')+
  group(toggleField('shadow','Drop shadow'),s.shadow?color('shadowColor','Shadow colour')+slide('distance','Distance',0,40)+slide('soft','Softness',0,40):'')+
  group(toggleField('glow','Glow'),s.glow?color('glowColor','Glow colour')+slide('radius','Radius',1,60)+slide('intensity','Intensity',0,100,1,'%'):'')+
  group(toggleField('back','Solid background'),s.back?color('bg','Background colour'):'')
}
function motionUI(){
  return easing()+curveField()+slide('delay','Start delay',0,10,.1,'s')+slide('hold','End hold',0,30,.1,'s')+
    group(toggleField('mb','Motion blur'),s.mb?slide('shutter','Shutter',0,360,1,'°'):'',toggleField('wiggle','Wiggle'),s.wiggle?select('unit','Animate',['Whole text','Words','Letters'])+slide('speed','Frequency',.1,8,.1,'Hz')+slide('amount','Distance',0,30)+slide('tilt','Rotation',0,20,.5,'°')+slide('seed','Seed',1,100):'')+
    group('<h3>Transform</h3>',duo(field('Position X',num('x',-50,50,1,'%')),field('Position Y',num('y',-50,50,1,'%'))),slide('scale','Scale',10,200,1,'%'),slide('rotate','Rotation',-180,180,1,'°'),slide('opacity','Opacity',0,100,1,'%'))
}
function editor(preserve=false){
  const el=$('edit'),scroll=el.scrollTop,opened=preserve&&el.querySelector('details[open]')
  all('.tab').forEach((b,i)=>press(b,tabs[i]===tab))
  el.innerHTML='<div class="stack">'+({Count:countUI,Style:styleUI,Text:textUI,Effects:effectsUI,Motion:motionUI}[tab])()+'</div>'
  all('input[type=range]',el).forEach(rail)
  if(tab==='Style')looks()
  curveUI()
  if(opened&&el.querySelector('details'))el.querySelector('details').open=true
  el.scrollTop=preserve?scroll:0
}
function sync(){editor();modeUI();historyUI();actionUI()}
function actionUI(){
  $('create').innerHTML=selected!==null?icon('check')+'Update selected':icon('plus')+'Create counter'
  $('create').disabled=selected!==null&&!dirty
  $('apply').textContent=selected?'New draft':'Align to clip'
  $('apply').title=selected?'Keep current settings in a new counter':'Place an overlay at the start of the selected clip'
  $('timeline').title='Load the selected NumberX movie and its saved settings'
}
function mark(){dirty=selected!==null;actionUI()}
function change(k,v,rebuild=false,animate=false){
  if(s[k]===v)return
  push(k);s[k]=v;mark()
  if(k==='format')s.point=v==='eu'?',':'.'
  if(rebuild)editor(true)
  if(animate)play(true)
  else if(!playing||['duration','hold','delay'].includes(k))stopAtEnd()
  else draw()
}
function validMoney(str){
  let n=str.trim().replace(/[₹$€\s]/g,'').replace('−','-')
  if(s.format==='eu'&&n.includes(','))n=n.replace(/\./g,'').replace(',','.')
  else if(s.format==='eu'&&/^[-+]?\d{1,3}(?:\.\d{3}){2,}$/.test(n))n=n.replace(/\./g,'')
  else n=n.replace(/,/g,'')
  return /^[-+]?\d*\.?\d+$/.test(n)&&Math.abs(+n)<1e15?+n:null
}
$('edit').onfocusin=e=>{
  if(['from','to'].includes(e.target.dataset.k)){e.target.value=String(s[e.target.dataset.k]);e.target.select()}
}
$('edit').onfocusout=e=>{
  const b=e.target,k=b.dataset.k
  if(k==='from'||k==='to'){
    if(b.classList.contains('invalid'))toast('Enter a number with up to 15 integer digits.')
    b.classList.remove('invalid');b.value=formatAmount(k)
  }else if(b.type==='number'&&k)b.value=s[k]
  else if(b.closest('.colors')&&b.type==='text')b.value=s[k]
}
$('edit').oninput=e=>{
  const b=e.target,k=b.dataset.k
  if(b.id==='styleSearch'){looks();return}
  if(!k)return
  let v=b.value
  if(b.type==='checkbox')v=b.checked
  else if(k==='from'||k==='to'){
    v=validMoney(v);b.classList.toggle('invalid',v===null)
    if(v===null)return
  }else if(b.closest('.colors')){
    if(!/^#?[\da-fA-F]{6}$/.test(v))return
    if(!v.startsWith('#'))v='#'+v
  }else if(b.type==='range'||b.type==='number'){
    if(v==='')return
    const step=Number(b.step)||1
    v=+clamp(Math.round(+v/step)*step,+b.min,+b.max).toFixed(6)
  }else if(k==='weight')v=Number(v)
  const rebuild=['separate','gradient','stroke','shadow','glow','back','mb','wiggle','format','ease'].includes(k)
  change(k,v,rebuild,['ease','wiggle','mb'].includes(k))
  if(!rebuild)all('[data-k="'+k+'"]',$('edit')).forEach(other=>{
    if(other!==b)other.value=v
    if(other.type==='range')rail(other)
  })
}
$('edit').onchange=e=>{
  const k=e.target.dataset.k
  if(['duration','delay','hold'].includes(k)||k==='from')play(true)
}
$('edit').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const {quick,step,filter,look}=b.dataset
  if(b.id==='swap'){push();[s.from,s.to]=[s.to,s.from];mark();editor(true);play(true)}
  if(quick){
    const k=['₹','$','€'].includes(quick)?'before':'after'
    const token=['Lakh','Cr'].includes(quick)?' '+quick:quick
    change(k,s[k]===token?'':token,true)
  }
  if(step)change('precision',clamp(s.precision+Number(step),0,10),true)
  if(filter){activeStyle=filter;looks()}
  if(look!==undefined){push();Object.assign(s,styles[+look].data);mark();looks();draw()}
}
const dlg=$('dialog')
function modal(title,body,wide=false){
  pause();dlg.classList.toggle('wide',wide)
  $('modal').innerHTML='<div class="row"><h2>'+title+'</h2><div class="grow"></div><button class="i" id="exit" aria-label="Close">'+icon('close')+'</button></div>'+body
  on('exit',()=>dlg.close())
  if(!dlg.open)dlg.showModal()
}
dlg.onclick=e=>{if(!busy&&e.target===dlg)dlg.close()}
function savePreset(){
  modal('Save preset','<label class="field">Name<input id="customName" type="text" maxlength="38" placeholder="e.g. Festive price drop"></label><p class="note">'+(persist?'Saved in the NumberX panel on this Mac.':'Storage unavailable. Presets will last for this session.')+'</p><button id="confirmSave" class="action primary">Save preset</button>')
  const name=$('customName');name.focus()
  on('confirmSave',()=>{
    const title=name.value.trim()
    if(!title){name.focus();return}
    saved.unshift({id:'my'+Date.now(),group:'Saved',name:title,data:copy(s)});store();dlg.close();toast(persist?'Preset saved locally':'Preset saved for this session')
  })
  name.onkeydown=e=>{if(e.key==='Enter')$('confirmSave').click()}
}
function library(group='All'){
  modal('Presets','<div class="row"><input id="search" type="search" placeholder="Search presets" aria-label="Search presets"><button id="save" class="action row">'+icon('save')+'Save current</button></div>'+chips(['All','Money','Ads','Social','Stats','Favourites','Recent','Saved'],'cat')+'<div id="listing"><div id="cards" class="cards"></div></div>',true)
  const list=()=>{
    let items=[...presets,...saved],q=$('search').value.trim().toLowerCase()
    all('[data-cat]').forEach(b=>press(b,b.dataset.cat===group))
    if(group==='Recent')items=recent.map(id=>items.find(p=>p.id===id)).filter(Boolean)
    else if(group==='Favourites')items=items.filter(p=>stars.includes(p.id))
    else if(group!=='All')items=items.filter(p=>p.group===group)
    items=items.filter(p=>(p.name+' '+p.group+' '+modes[p.data.mode]+' '+label(p.data.to,p.data)).toLowerCase().includes(q))
    $('cards').innerHTML=items.map(p=>'<div class="preset"><button class="load" data-id="'+p.id+'"><canvas width="450" height="216" aria-hidden="true"></canvas><strong>'+esc(p.name)+'</strong></button><button class="i '+(stars.includes(p.id)?'fav':'')+'" data-fav="'+p.id+'" aria-label="Favourite '+esc(p.name)+'" aria-pressed="'+stars.includes(p.id)+'">'+icon('star')+'</button>'+(p.group==='Saved'?'<button aria-label="Remove '+esc(p.name)+'" class="i remove" data-remove="'+p.id+'">'+icon('trash')+'</button>':'')+'</div>').join('')||'<div class="empty">No presets here yet</div>'
    all('.load').forEach((b,i)=>{
      let d=items[i].data
      ART.render(b.firstChild.getContext('2d'),d,length(d),450,216)
      b.onclick=()=>{push();s=copy(d);recent=[items[i].id,...recent.filter(id=>id!==items[i].id)].slice(0,8);store();mark();tab='Count';sync();dlg.close();play(true)}
    })
    all('[data-fav]').forEach(b=>b.onclick=()=>{let id=b.dataset.fav;stars=stars.includes(id)?stars.filter(x=>x!==id):[id,...stars];store();list()})
    all('[data-remove]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.remove
      modal('Delete saved preset?','<p>'+esc(saved.find(p=>p.id===id).name)+'</p><div class="row"><button id="cancel" class="action">Cancel</button><button id="delete" class="action primary">Delete preset</button></div>')
      on('cancel',()=>library('Saved'));on('delete',()=>{saved=saved.filter(p=>p.id!==id);stars=stars.filter(x=>x!==id);recent=recent.filter(x=>x!==id);store();library('Saved')})
    })
  }
  all('[data-cat]').forEach(b=>b.onclick=()=>{group=b.dataset.cat;list();$('listing').scrollTop=0})
  $('search').oninput=list;on('save',savePreset);list()
}
on('presets',()=>library())
let rootPath,requireNode,project,call,movie,seqData,updateManager,release,lastMovie,updateJob,stopRequested=false
function status(str){$('state').textContent=str;$('state').title=str}
function needsHost(){
  if(!call)throw Error('Open NumberX inside Premiere Pro using Window > Extensions.')
}
function setSequence(seq){
  const width=seq.width,height=seq.height
  fps=movie.ratio(seq.ticks).fps
  const pair=Object.entries(sizes).find(([k,a])=>a[0]===width&&a[1]===height)
  const gcd=(a,b)=>b?gcd(b,a%b):a
  const div=gcd(width,height)
  aspect=pair?pair[0]:(width/div)+':'+(height/div)
  sizes[aspect]=[width,height]
  seqData=seq;resize()
  $('safeBox').classList.toggle('reel',height/width>1.55)
  const name=seq.sequenceName+' · '+width+' × '+height+' · '+Number(fps.toFixed(3))+' fps'
  status(name);$('spec').title=name
}
async function refresh(){
  needsHost()
  const seq=await call({op:'state'})
  setSequence(seq)
  return seq
}
function report(e){
  const msg=e.message||String(e)
  status(msg)
  if(e.movie)lastMovie=e.movie
  modal('NumberX','<p class="message">'+esc(msg)+'</p>'+(e.movie?'<p class="note">The movie and settings were saved. You can import the movie manually.</p><button class="action" id="showFile">Show in Finder</button>':'')+'<button class="action primary" id="gotIt">OK</button>')
  if(e.movie)on('showFile',reveal)
  on('gotIt',()=>dlg.close())
}
function reveal(){
  try{
    needsHost()
    const child=requireNode('child_process'),fs=requireNode('fs')
    const folder=seqData&&project.folder(seqData)
    if(lastMovie&&fs.existsSync(lastMovie))child.execFile('/usr/bin/open',['-R',lastMovie],e=>{if(e)toast('Could not reveal the movie.')})
    else if(folder&&fs.existsSync(folder))child.execFile('/usr/bin/open',[folder],e=>{if(e)toast('Could not open this folder.')})
    else toast('Create your first counter to see the media folder.')
  }catch(e){report(e)}
}
async function sequence(){
  try{
    const seq=await refresh()
    const dest=project.folder(seq)
    modal('Active sequence','<h3>'+esc(seq.sequenceName)+'</h3><div class="note">'+seq.width+' × '+seq.height+' · '+Number(fps.toFixed(3))+' fps · '+seq.count+' selected video clip(s)</div><label class="field">Media folder<p class="message">'+esc(dest)+'</p></label><p class="note">Create uses the playhead. Align places an overlay above one selected clip at its start. Use a clear, unlocked video track. Keep each MOV and JSON together.</p><button class="action" id="reveal">Show media folder</button><button class="action primary" id="done">Done</button>')
    on('done',()=>dlg.close());on('reveal',reveal)
  }catch(e){report(e)}
}
function draft(){
  selected=null;dirty=false;undo=[];redo=[];lastEdit='';sync();stopAtEnd()
  status('New counter · '+(seqData?seqData.sequenceName:'Ready'))
}
function openSelection(seq){
  const t=seq.selection
  if(!t)throw Error('Select one NumberX overlay in the timeline, then click Load selected.')
  const entry=project.readSidecar(t.media,base)
  selected={id:t.clipId,path:t.media,frames:entry.frames}
  lastMovie=t.media;s=copy(entry.settings);dirty=false;undo=[];redo=[];lastEdit=''
  tab='Count';sync();stopAtEnd()
  status('Editing V'+(t.track+1)+' · '+label(s.to,s)+' · '+entry.frames+' frames')
}
async function loadSelection(){
  try{
    const seq=await refresh()
    if(selected&&dirty){
      modal('Load selected counter?','<p class="note">This will discard the unapplied panel changes.</p><button id="loadAnyway" class="action primary">Load selected</button>')
      on('loadAnyway',()=>{dlg.close();try{openSelection(seq)}catch(e){report(e)}})
    }else openSelection(seq)
  }catch(e){report(e)}
}
function startProgress(){
  modal('Rendering overlay','<p id="progressMsg" class="note">Checking your sequence…</p><progress id="meter" value="0" max="1"></progress><button id="cancelJob" class="action">Cancel</button>')
  $('exit').hidden=true
  on('cancelJob',()=>{stopRequested=true;$('cancelJob').disabled=true;$('progressMsg').textContent='Cancelling…'})
}
async function run(mode){
  if(busy)return
  if(document.querySelector('.invalid'))return toast('Correct the highlighted value first.')
  busy=true;stopRequested=false
  const settings=copy(s),previous=selected&&copy(selected)
  try{
    needsHost();startProgress()
    const seq=await refresh()
    if(mode==='align'&&!seq.selection)throw Error('Select exactly one video clip to align the overlay.')
    if(mode==='update'&&(!selected||!seq.selection))throw Error('Select the loaded NumberX overlay before updating it.')
    if(stopRequested)throw Error('Render cancelled.')
    const result=await project.run({call:async(q)=>{
      if(q.op==='commit'){
        if(stopRequested)throw Error('Cancelled before placing the movie.')
        $('cancelJob').disabled=true;$('progressMsg').textContent='Adding the counter to Premiere…'
      }
      return call(q)
    },seq,settings,base,mode,art:ART,canvas:document.createElement('canvas'),selected:previous,
    cancelled:()=>stopRequested,progress:(n,total)=>{
      $('meter').value=n/total;$('progressMsg').textContent='Frame '+n+' of '+total+' · '+Math.round(n/total*100)+'%'
    }})
    lastMovie=result.file;dlg.close()
    if(mode==='export'){
      status('Transparent QuickTime movie saved · '+result.frames+' frames')
      reveal();return
    }
    selected=null;dirty=false;undo=[];redo=[];lastEdit=''
    try{
      const updated=await call({op:'state'})
      setSequence(updated)
      if(updated.selection&&updated.selection.media===result.file)openSelection(updated)
    }catch(_){}
    sync();stopAtEnd()
    status('V'+(result.track+1)+' · '+result.frames+' frames · '+(result.action==='updated'?'Updated':'Added')+(selected?' · Editing':' · Use Load selected to edit'))
    toast(result.action==='updated'?'Counter updated':'Counter added on V'+(result.track+1))
  }catch(e){
    if(dlg.open)dlg.close()
    if(stopRequested)status('Rendering cancelled')
    else report(e)
  }finally{busy=false}
}
function autoEnabled(){
  try{return localStorage.getItem('numberx.auto')!=='off'}catch(_){return false}
}
async function checkUpdates(manual){
  if(!call)return
  if(!manual&&(!release.repository||!autoEnabled()))return
  try{
    if(!manual&&persist&&Number(localStorage.getItem('numberx.checked'))>Date.now()-86400000)return
    if(!updateJob)updateJob=updateManager.check(rootPath)
    const message=await updateJob
    if(persist)localStorage.setItem('numberx.checked',String(Date.now()))
    if(manual||message.indexOf('Installed')===0){status(message);toast(message)}
  }catch(e){if(manual)report(e)}
  finally{updateJob=null}
}
function menu(){
  const entries=[['saveAs','save','Save as preset'],['seq','safe','Active sequence'],['export','timeline','Export movie only'],['newDraft','plus','New from current settings'],['reset','replay','Reset counter'],['updates','loop','Check for updates']]
  modal('NumberX · '+(release?'v'+release.version:'Mac beta'),entries.map(([id,k,name])=>'<button class="menuitem" id="'+id+'">'+icon(k)+name+'</button>').join('')+
    '<label class="toggle">Automatic updates<input id="autoUpdate" type="checkbox" '+(release&&release.repository&&autoEnabled()?'checked':'')+' '+(!release||!release.repository?'disabled':'')+'></label><p class="note">'+(release&&release.repository?esc(release.repository)+' · Signed updates apply after restarting Premiere.':'GitHub release channel not configured.')+'<br>Overlay beta · Use Motion and Opacity in Effect Controls. Number settings live in this panel.</p>')
  on('saveAs',savePreset);on('seq',sequence)
  on('newDraft',()=>{draft();dlg.close()})
  on('reset',()=>{push();s=copy(presets[0].data);mark();tab='Count';sync();dlg.close();stopAtEnd()})
  on('export',()=>{dlg.close();run('export')})
  on('updates',()=>{dlg.close();checkUpdates(true)})
  $('autoUpdate').onchange=e=>{try{localStorage.setItem('numberx.auto',e.target.checked?'on':'off')}catch(_){toast('Could not store preference.')}}
}
function connect(){
  try{
    const cep=window.__adobe_cep__
    if(!cep)throw Error('Open NumberX in Premiere Pro · Window > Extensions')
    requireNode=window.cep_node&&window.cep_node.require?window.cep_node.require:require
    const path=requireNode('path')
    rootPath=path.dirname(requireNode('url').fileURLToPath(window.location.href))
    project=requireNode(path.join(rootPath,'lib/project.js'))
    movie=requireNode(path.join(rootPath,'lib/movie.js'))
    updateManager=requireNode(path.join(rootPath,'lib/updates.js'))
    release=requireNode(path.join(rootPath,'release.json'))
    call=project.bridge(cep)
    refresh().catch(e=>status(e.message))
    checkUpdates(false)
    window.addEventListener('focus',()=>{if(!busy&&!playing&&!dlg.open&&!selected)refresh().catch(e=>status(e.message))})
  }catch(e){status(e.message)}
}
dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
on('create',()=>run(selected?'update':'create'))
on('apply',()=>selected?draft():run('align'))
on('timeline',loadSelection);on('menu',menu)
on('ratio',sequence);on('spec',sequence)
on('refresh',()=>refresh().catch(report))

document.addEventListener('keydown',e=>{
  if(busy||dlg.open||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return
  if(e.key==='Escape'&&expanded){expanded=false;adapt()}
  if(e.code==='Space'&&!e.repeat){e.preventDefault();toggle()}
  if(e.key==='Enter'&&e.target===$('screen'))toggle()
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
adapt();sync();draw();connect()
})()
