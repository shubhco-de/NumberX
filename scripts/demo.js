'use strict'
// Render the same counter settings as the panel with a presentation background.
const {createCanvas}=require('@napi-rs/canvas')
const fs=require('node:fs'),vm=require('node:vm'),{spawn}=require('node:child_process')
const {once}=require('node:events')
const NX=require('../extension/core')
const art=vm.runInNewContext(fs.readFileSync(require.resolve('../extension/motion'),'utf8')+';ART',{NX})
const W=1280,H=720,FPS=30,frames=66
const overlay=createCanvas(W,H),canvas=createCanvas(W,H),c=canvas.getContext('2d'),layer=overlay.getContext('2d')
const num=n=>String(n).padStart(2,'0')
function label(str,x,y,size,weight,color,align='left'){
  c.font=weight+' '+size+'px "Helvetica Neue",Arial,sans-serif'
  c.textAlign=align;c.fillStyle=color;c.fillText(str,x,y)
  return c.measureText(str).width
}
function draw(mode,frame){
  const t=frame/FPS,p=frame/(frames-1),active=NX.presets[[0,1,2,4,17,6,13,11][mode]]
  const s={...active.data,mode,size:77,duration:1.55,delay:.10,hold:.55}
  const g=c.createRadialGradient(602,290,80,620,300,930)
  g.addColorStop(0,'#212127');g.addColorStop(1,'#0b0b0d')
  c.fillStyle=g;c.fillRect(0,0,W,H)
  const accent='#ff925f',white='#f8f7f6',silver='#b4b4bf'
  const dx=label('Number',70,87,34,700,white)
  label('X',70+dx,87,34,700,accent)
  label('Motion styles',1210,85,23,500,silver,'right')
  art.render(layer,s,t,W,H)
  c.drawImage(overlay,0,0)
  label(num(mode+1)+' / 08',70,607,23,500,accent)
  label(NX.modes[mode],184,607,32,600,white)
  label(active.name,1210,607,23,500,silver,'right')
  for(let i=0;i<8;i++){
    const x=70+i*144
    c.fillStyle=i<mode?'#ff925f':'#39393f';c.fillRect(x,646,132,4)
    if(i===mode){c.fillStyle=accent;c.fillRect(x,646,Math.round(132*p),4)}
  }
  return Buffer.from(c.getImageData(0,0,W,H).data.buffer)
}
async function main(){
  const ff=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-r',String(FPS),'-i','pipe:0','-an','-vcodec','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',process.argv[2]],{stdio:['pipe','ignore','inherit']})
  const end=once(ff,'exit')
  for(let mode=0;mode<8;mode++){
    for(let f=0;f<frames;f++){
      if(!ff.stdin.write(draw(mode,f)))await once(ff.stdin,'drain')
    }
  }
  ff.stdin.end()
  if((await end)[0]!==0)throw Error('Encoder failed.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
