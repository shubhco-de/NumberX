/* NumberX · timing, formatting and preset catalogue. No host calls. */
const NX = (() => {
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
  const modes=['Smooth','Rolling','Slot machine','Flip','Digital','Bounce','Blur','Stagger']
  const formats={'in':'Indian · 1,00,000','us':'International · 100,000','eu':'European · 100.000','space':'Space · 100 000','plain':'No grouping','custom':'Custom separator'}
  const base={
    from:0,to:1250000,duration:2,delay:0,hold:0.6,mode:0,ease:'Cubic out',curve:[0.28,0.08,0.22,1],
    format:'in',sep:',',point:'.',precision:0,before:'₹',after:'',pad:1,
    font:'System',weight:700,size:100,tracking:0,align:'Center',italic:false,steady:true,caps:'Normal',
    small:82,separate:false,accent:'#ffd9c1',fill:'#fff1d6',gradient:true,stop:'#ff9456',angle:90,
    stroke:false,line:1,lineColor:'#36251e',shadow:false,shadowColor:'#000000',soft:10,distance:5,
    glow:false,radius:14,intensity:50,glowColor:'#ff9950',back:false,bg:'#202125',
    x:0,y:0,scale:100,rotate:0,opacity:100,wiggle:false,unit:'Whole text',speed:1,amount:4,tilt:3,seed:1,
    mb:false,shutter:180
  }
  const numeral=(v,d)=>{
    const p=clamp(d.precision,0,10)
    const neg=v<0 && Number(Math.abs(v).toFixed(p))>0?'−':''
    let [a,b]=Math.abs(v).toFixed(p).split('.')
    a=a.padStart(d.pad,'0')
    const sep={in:',',us:',',eu:'.',space:' ',plain:'',custom:d.sep}[d.format]
    if(d.format==='in' && a.length>3) a=a.slice(0,-3).replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+a.slice(-3)
    else if(sep) a=a.replace(/\B(?=(\d{3})+(?!\d))/g,()=>sep)
    return neg+a+(b?d.point+b:'')
  }
  const label=(v,d)=>d.before+numeral(v,d)+d.after
  const cubic=(u,a,b)=>3*u*(1-u)*((1-u)*a+u*b)+u*u*u
  const bezier=(t,[x1,y1,x2,y2])=>{
    let l=0,h=1
    for(let i=0;i<18;i++){
      const u=(l+h)/2
      if(cubic(u,x1,x2)<t)l=u;else h=u
    }
    return cubic((l+h)/2,y1,y2)
  }
  const bounce=t=>t<1/2.75?7.5625*t*t:t<2/2.75?7.5625*(t-1.5/2.75)**2+.75:t<2.5/2.75?7.5625*(t-2.25/2.75)**2+.9375:7.5625*(t-2.625/2.75)**2+.984375
  const curves={Linear:t=>t}
  const ins={Sine:t=>1-Math.cos(t*Math.PI/2),Quad:t=>t*t,Cubic:t=>t**3,Quart:t=>t**4,Quint:t=>t**5,Expo:t=>t===0?0:2**(10*t-10),Circ:t=>1-Math.sqrt(1-t*t),Back:t=>2.70158*t**3-1.70158*t**2,Elastic:t=>t===0||t===1?t:-(2**(10*t-10))*Math.sin((10*t-10.75)*Math.PI*2/3),Bounce:t=>1-bounce(1-t)}
  for(const [name,f] of Object.entries(ins)){
    curves[name+' in']=f
    curves[name+' out']=t=>1-f(1-t)
    curves[name+' in-out']=t=>t<.5?f(t*2)*.5:1-f((1-t)*2)*.5
  }
  const ease=(t,d)=>t<=0?0:t>=1?1:d.ease==='Custom'?bezier(t,d.curve):(curves[d.ease]||curves.Linear)(t)
  const length=d=>+(d.delay+d.duration+d.hold).toFixed(5)
  const phase=(t,d)=>t>=d.delay+d.duration?1:clamp((t-d.delay)/d.duration)
  const value=(p,d)=>p<=0?d.from:p>=1?d.to:d.from+(d.to-d.from)*ease(p,d)
  const styles=[]
  function add(group,labels,swatches) {
    labels.split('|').forEach((name,i)=>{
      let [c,s]=swatches.split(' ')[i].split('/')
      let color='#'+c, stop=s?'#'+s:color
      styles.push({name,group,data:{fill:color,stop,angle:group==='Gradients'?35:90,gradient:!!s,
        shadow:group==='Metals',shadowColor:'#000000',soft:9,distance:4,
        glow:group==='Neon',glowColor:stop,intensity:70,radius:17,
        stroke:group==='Outlines',line:2,lineColor:group==='Outlines'?stop:'#222222',
        ...(group==='Outlines'?{gradient:false}:{}),separate:false}})
    })
  }
  add('Essentials','Snow|Graphite|Tangerine|Sky|Leaf|Lilac|Lemon|Rose','ffffff 303138 ff8d52 74c6ff 9cecb1 c7adff ffdf6d ff8fba')
  add('Metals','Copper|Gold|Silver|Bronze|Champagne|Rose gold|Platinum|Steel|Brass|Ice','fff1d6/ff9456 fff7bf/d49820 ffffff/9298a3 f5cf99/b56d3d fff9e8/d7b995 ffe8df/da8f8b fffdf7/b9bcb7 d5e8ff/7e99b7 fbf0af/988036 efffff/7dc5e0')
  add('Gradients','Citrus|Mango|Flame|Coral|Sorbet|Blush|Orchid|Grape|Iris|Cobalt|Lagoon|Alpine|Matcha|Lime|Honey|Clay|Dusk|Dawn','fff58a/ed8b1a ffd984/ff725c ffcd60/fa3455 ffab7e/ff6198 ffcbb7/bd92ff ffc0da/d66886 f589eb/ad61fb d9bdff/9254ff b8c9ff/6454ff 9fdcff/417aff 6dfade/278eff 69f5cb/508981 cff7b6/49ad77 e3ff82/58e9ae fff4bd/f7b553 f7b497/b7746c f49be1/586aea ffe4d8/dec5fa')
  add('Neon','Ember|Solar|Acid|Mint|Aqua|Electric|Violet|Candy|Signal|Laser|Arctic|Ultraviolet','fff4d5/ff681d fffcc9/ffb100 f0ffd5/93ff37 e3fff3/0af893 e3fdff/0ce5ff e3ecff/237aff faddee/9645ff fff1ff/ff43bf fff2e8/ff4444 ffe9eb/f0006f ffffff/61ceff f6f4ff/8761ff')
  add('Outlines','Paper|Carbon|Peach|Redline|Gilt|Grass|Sea|Berry|Sapphire|Bubble','151517/ffffff ffffff/101113 3d2420/ffbd94 480a15/ff5365 3f310c/ffdc71 102e1e/85ffb7 0c2534/84f2ff 2e1439/e6a6ff 112550/87baff ffcce0/f15991')
  const presets=[]
  const preset=(name,group,style,mode,from,to,before='',after='',precision=0,format='us',more={})=>{
    const data={...base,...styles.find(p=>p.name===style).data,mode,from,to,before,after,precision,format,...more}
    presets.push({id:'nx'+presets.length,name,group,data})
  }
  preset('Rupee sales','Money','Copper',0,0,1250000,'₹','',0,'in',{shadow:false})
  preset('Price drop','Money','Flame',1,4999,2299,'₹','',0,'in')
  preset('Crore club','Money','Gold',2,0,1.53,'₹',' Cr',2,'in')
  preset('Lakh target','Money','Mint',7,0,15.5,'₹',' Lakh',1,'in')
  preset('Dollar value','Money','Silver',3,0,249.99,'$','',2)
  preset('ROAS','Ads','Alpine',5,1,6.2,'','× ROAS',1)
  preset('Flash sale','Ads','Mango',5,0,50,'','% OFF')
  preset('Conversion','Ads','Ice',0,0,2.49,'','%',2)
  preset('Orders','Ads','Snow',1,0,4120,'',' orders')
  preset('New leads','Ads','Lime',6,0,150,'+',' leads')
  preset('Followers','Social','Iris',1,10,100,'','K+')
  preset('Video views','Social','Candy',7,0,2.5,'','M views',1)
  preset('Likes','Social','Rose',5,0,24500,'',' likes')
  preset('Subscribers','Social','Signal',6,0,100000,'','+')
  preset('Rating','Social','Honey',0,0,4.9,'',' / 5',1)
  preset('Countdown','Stats','Snow',3,10,0,'','',0,'plain',{duration:10,ease:'Linear',pad:2})
  preset('Top speed','Stats','Aqua',4,0,240,'',' km/h')
  preset('Score','Stats','Electric',4,0,9850,'','',0,'plain',{pad:5})
  preset('Distance','Stats','Champagne',2,0,42.2,'',' km',1)
  preset('Progress','Stats','Lagoon',6,0,100,'','%')
  return {clamp,modes,formats,base,numeral,label,cubic,curves,ease,length,phase,value,styles,presets}
})()
if(typeof module!=='undefined' && module.exports)module.exports=NX;
