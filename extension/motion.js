/* NumberX · preview and overlay renderer. Units are relative to a 100 px type em. */
const ART=(()=>{
  const {clamp,numeral,ease,phase,value}=NX
  const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
  function led(c,n,x,y,w,h){
    const t=w*.148,l=w/2-t/2,r=h/4-t/2
    const seg=(cx,cy,wide,vertical)=>{
      c.save();c.translate(cx,cy);if(vertical)c.rotate(Math.PI*.5)
      c.beginPath();c.moveTo(-wide,0);c.lineTo(-wide+t*.53,-t*.5);c.lineTo(wide-t*.53,-t*.5);c.lineTo(wide,0);c.lineTo(wide-t*.53,t*.5);c.lineTo(-wide+t*.53,t*.5);c.closePath();c.fill();c.restore()
    }
    const p=[[0,-h/2,l,0],[w/2,-h/4,r,1],[w/2,h/4,r,1],[0,h/2,l,0],[-w/2,h/4,r,1],[-w/2,-h/4,r,1],[0,0,l,0]]
    for(const s of segments[n]){let[a,b,W,v]=p[s.charCodeAt()-97];seg(x+a,y+b,W,v)}
  }
  function render(ctx,d,t,W,H) {
    const c=ctx,p=phase(t,d), f=ease(p,d), raw=value(p,d), M=d.mode
    const going=p>0 && p<1, smooth=Math.min(1,p*12,(1-p)*9)
    c.clearRect(0,0,W,H)
    if(d.back){c.fillStyle=d.bg;c.fillRect(0,0,W,H)}
    c.save()
    const face=d.font==='System'?'-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif':'"'+d.font.replace(/["\\]/g,'')+'",Arial,sans-serif'
    c.font=(d.italic?'italic ':'')+d.weight+' 100px '+face
    c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round'
    const metrics=c.measureText('8'), height=(metrics.actualBoundingBoxAscent||72)-(metrics.actualBoundingBoxDescent||0)
    const base=height/2
    const digits=Array.from('0123456789',n=>c.measureText(n).width)
    const tab=Math.max(...digits)
    const editCase=s=>d.caps==='Uppercase'?s.toUpperCase():d.caps==='Lowercase'?s.toLowerCase():s
    const layout=v=>{
      const a=[]
      const run=(str,affix)=>{
        for(const ch of Array.from(str)){
          const digit=!affix&&/^\d$/.test(ch),k=affix?d.small/100:1
          let w=digit?(M===4?62:M===3?tab+11:d.steady?tab:digits[+ch]):c.measureText(ch).width
          a.push({ch,digit,affix,w:w*k,k})
        }
      }
      run(editCase(d.before),true);run(numeral(v,d),false);run(editCase(d.after),true)
      let x=0,index=0,word=0
      for(const item of a){item.x=x+item.w/2;item.word=word;if(item.ch===' ')word++;x+=item.w+d.tracking}
      for(const item of a.slice().reverse())if(item.digit)item.order=index++
      return {a,w:Math.max(1,x-d.tracking),count:index}
    }
    const L=layout(raw)
    const maxW=Math.max(layout(d.from).w,layout(d.to).w,L.w)
    const fit=Math.min(W*.82/maxW,H*(H>W?.18:.36)/100)
    const scale=fit*d.size/100*d.scale/100
    const turn=d.rotate*Math.PI/180
    c.translate(W*(.5+d.x/100),H*(.5+d.y/100));c.rotate(turn);c.scale(scale,scale)
    c.globalAlpha=d.opacity/100
    const origin=d.align==='Left'?-maxW/2:d.align==='Right'?maxW/2-L.w:-L.w/2
    const rad=d.angle*Math.PI/180, dx=Math.cos(rad)*L.w*.5,dy=Math.sin(rad)*40
    const colourAt=(x,k)=>{
      if(!d.gradient)return d.fill
      const center=L.w/2-x
      const fill=c.createLinearGradient((center-dx)/k,-dy/k,(center+dx)/k,dy/k)
      fill.addColorStop(0,d.fill);fill.addColorStop(1,d.stop)
      return fill
    }
    const simple=(ch,x,y)=>{
      if(d.stroke){c.lineWidth=2*d.line;c.strokeStyle=d.lineColor;c.strokeText(ch,x,y)}
      c.fillText(ch,x,y)
    }
    const round=(x,y,w,h,r)=>{c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else{
      c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r)
      c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()
    }c.fill()}
    const drift=(i)=>{
      const n=d.seed*1.17+i*7.1, u=t*d.speed*Math.PI*2
      c.translate(d.amount*Math.sin(u+n),d.amount*Math.sin(1.13*u+n*.83))
      c.rotate(d.tilt*Math.PI/180*Math.cos(u*.9+n))
    }
    if(d.wiggle&&d.unit==='Whole text')drift(0)
    const renderLayer=pass=>{
      c.save()
      if(pass==='glow'){c.shadowColor=d.glowColor;c.shadowBlur=Math.max(.1,d.radius*scale);c.globalAlpha*=d.intensity/100}
      if(pass==='shadow'){c.shadowColor=d.shadowColor;c.shadowBlur=d.soft*scale;c.shadowOffsetY=d.distance*scale}
      const trail=going && d.mb && d.shutter>0 && d.from!==d.to
      for(let i=0;i<L.a.length;i++){
        const {ch,w,k,x,digit,affix,order,word}=L.a[i]
        if(ch===' ')continue
        const col=affix&&d.separate?d.accent:colourAt(x,k)
        c.save();c.fillStyle=col;c.translate(origin+x,0)
        if(d.wiggle&&d.unit!=='Whole text')drift(d.unit==='Letters'?i:word)
        c.scale(k,k)
        const baseline=base+(affix?(1-k)*base/k:0)
        if(!digit){simple(ch,0,baseline);c.restore();continue}
        const n=+ch, dir=d.to>=d.from?1:-1
        const shift=raw*10**d.precision/10**order
        const delta=(d.to-d.from)*10**d.precision/10**order
        const chg=going&&Math.abs(delta)>0
        const tick=(s)=>String(((s%10)+10)%10)
        const speed=Math.min(1,Math.abs(delta)*Math.abs(ease(clamp(p+.012),d)-f))
        if(trail){
          c.save();const a=c.globalAlpha
          for(let j=1;j<=4;j++){c.globalAlpha=a*(5-j)*.05*smooth;simple(ch,0,base+dir*j*d.shutter*.021*speed)}
          c.restore()
        }
        if(M===4)led(c,n,0,0,45,71)
        else if(M===1||M===2){
          const slot=M===2, release=.97-.28*(L.count-order-1)/Math.max(1,L.count-1)
          const u=clamp(p/release)
          let pos=Math.abs(shift)
          if(slot){
            const s=Math.floor(Math.abs(d.from)*10**d.precision/10**order+1e-7)%10
            const end=Math.floor(Math.round(Math.abs(d.to)*10**d.precision)/10**order)%10
            pos=s+((end-s)+dir*(20+(order%3)*10))*(1-(1-u)**2.2)
          }else{
            const distance=Math.abs(delta)
            if(distance>16 && raw>=0 && d.from>=0 && d.to>=0){
              const start=Math.floor(d.from*10**d.precision/10**order)%10
              const end=Math.floor(Math.round(d.to*10**d.precision)/10**order)%10
              pos=start+((end-start)+dir*(20+10*Math.max(0,2-order)))*f
            }else if(order>0){
              const fraction=pos-Math.floor(pos)
              pos=Math.floor(pos)+clamp((fraction-.78)/.22)
            }
          }
          if(!chg)pos=n
          else if(!slot&&p>.93) {
            const dest=Math.floor(Math.round(Math.abs(d.to)*10**d.precision)/10**order)%10
            const near=dest+Math.round((pos-dest)/10)*10
            pos+=(near-pos)*clamp((p-.93)/.07)
          }
          c.beginPath();c.rect(-w/2-2,-48,w+4,96);c.clip()
          const center=Math.floor(pos)
          for(let offset=-1;offset<=1;offset++){
            const j=center+offset
            const y=(j-pos)*96;if(Math.abs(y)>92)continue
            c.save();c.globalAlpha*=1-.45*Math.abs(y)/96;simple(tick(j),0,base+y);c.restore()
          }
        }else if(M===3){
          c.save();c.fillStyle='#29292e';round(-w/2+2,-49,w-4,98,7)
          c.fillStyle='#313137';round(-w/2+2,-49,w-4,49,6);c.restore()
          if(chg){
            const steps=Math.max(1,Math.min(18,Math.ceil(Math.abs(d.to-d.from)*10**d.precision)))
            const frame=p*steps,offset=frame-Math.floor(frame)
            const index=j=>String(Math.floor(Math.round(Math.abs(value(j/steps,d))*10**d.precision)/10**order)%10)
            const old=index(Math.floor(frame)),next=index(Math.ceil(frame))
            const z=clamp((offset-.22)/.78)
            const half=(str,top,amount=1,cover=false)=>{
              c.save();c.beginPath();c.rect(-w/2,top?-49:0,w,49);c.clip()
              c.scale(1,Math.max(.002,amount))
              if(cover){c.save();c.fillStyle=top?'#313137':'#29292e';round(-w/2+2,-49,w-4,98,7);c.restore()}
              simple(str,0,base);c.restore()
            }
            half(next,true);half(old,false)
            if(z<.5)half(old,true,Math.cos(z*Math.PI),true)
            else half(next,false,-Math.cos(z*Math.PI),true)
          }else simple(ch,0,base)
          c.fillStyle='#121214';c.fillRect(-w/2,0,w,2)
        }else if(M===5){
          const b=chg?Math.abs(Math.sin(p*Math.PI*4))*smooth:0
          c.translate(0,-b*21);c.scale(1+b*.09,1+b*.15);simple(ch,0,base)
        }else if(M===6&&chg){
          c.save();const a=c.globalAlpha
          const r=Math.abs(Math.sin(p*Math.PI*5))*smooth
          for(let j=-5;j<=5;j++){c.globalAlpha=a*(6-Math.abs(j))/36;simple(ch,0,base+j*r*4)}
          c.restore()
        }else if(M===7&&chg){
          const rank=(L.count-order-1)/Math.max(1,L.count-1)
          const progress=clamp((p-rank*.40)/.60)
          const local=Math.round(Math.abs(value(progress,d))*10**d.precision)
          const cell=Math.floor(local/10**order)%10
          c.translate(0,-17*Math.sin(progress*Math.PI*4)*(1-progress))
          c.globalAlpha*=.48+.52*clamp(progress*5);simple(String(cell),0,base)
        }else simple(ch,0,base)
        c.restore()
      }
      c.restore()
    }
    if(d.shadow)renderLayer('shadow')
    if(d.glow)renderLayer('glow')
    renderLayer('main');c.restore()
  }
  return {render,led}
})()
