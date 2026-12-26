'use strict'
// Streaming QuickTime Animation (32-bit ARGB). Each frame is a full, seekable
// keyframe with straight alpha. No additional codec or network service is used.
const fs = require('fs')
const {Buffer}=require('buffer')
const concat=(...chunks)=>Buffer.concat(chunks)
const bytes=(n)=>Buffer.alloc(n)
const ascii=(s)=>Buffer.from(s,'ascii')
const u16=(v)=>{const b=bytes(2);b.writeUInt16BE(v);return b}
const u32=(v)=>{const b=bytes(4);b.writeUInt32BE(v);return b}
const u64=(v)=>concat(u32(Math.floor(v/4294967296)),u32(v>>>0))
const atom=(name,...body)=>{
  const size=body.reduce((sum,b)=>sum+b.length,8)
  return concat(u32(size),ascii(name),...body)
}
const matrix=concat(u32(65536),bytes(12),u32(65536),bytes(12),u32(1073741824))
const ftyp=atom('ftyp',ascii('qt  '),u32(0x200),ascii('qt  '))
function metadata(w,h,rate,step,sizes,offset) {
  const duration=step*sizes.length, timer=concat(bytes(12),u32(rate),u32(duration))
  const mvhd=atom('mvhd',timer,u32(65536),u16(256),bytes(10),matrix,bytes(24),u32(2))
  const tkhd=atom('tkhd',u32(3),bytes(8),u32(1),bytes(4),u32(duration),bytes(16),matrix,u32(65536*w),u32(65536*h))
  const mdhd=atom('mdhd',timer,bytes(4))
  const hdlr=atom('hdlr',bytes(4),ascii('mhlrvide'),bytes(12),Buffer.from([7]),ascii('NumberX'))
  const vmhd=atom('vmhd',u32(1),bytes(8))
  const dinf=atom('dinf',atom('dref',u32(0),u32(1),atom('url ',u32(1))))
  const name=bytes(32);name[0]=9;name.write('Animation',1)
  const entry=atom('rle ',bytes(6),u16(1),bytes(4),ascii('appl'),u32(0),u32(1024),u16(w),u16(h),
    u32(72*65536),u32(72*65536),u32(0),u16(1),name,u16(32),u16(65535))
  const table=bytes(4*sizes.length);sizes.forEach((n,i)=>table.writeUInt32BE(n,4*i))
  const stbl=atom('stbl',atom('stsd',u32(0),u32(1),entry),
    atom('stts',u32(0),u32(1),u32(sizes.length),u32(step)),
    atom('stsc',u32(0),u32(1),u32(1),u32(sizes.length),u32(1)),
    atom('stsz',u32(0),u32(0),u32(sizes.length),table),
    atom('co64',u32(0),u32(1),u64(offset)))
  return atom('moov',mvhd,atom('trak',tkhd,atom('mdia',mdhd,hdlr,atom('minf',vmhd,dinf,stbl))))
}
function encode(rgba,w,h,target) {
  if(rgba.byteLength!==4*w*h || rgba.byteOffset%4)throw Error('Unexpected RGBA layout')
  // Use the native word view for comparisons only. Store the channels explicitly.
  const pixels=new Uint32Array(rgba.buffer,rgba.byteOffset,w*h)
  let p=6
  target[4]=target[5]=0
  function put(i){
    const b=i*4
    target[p++]=rgba[b+3];target[p++]=rgba[b];target[p++]=rgba[b+1];target[p++]=rgba[b+2]
  }
  for(let y=0;y<h;y++){
    target[p++]=1
    const end=(y+1)*w
    let i=end-w
    while(i<end){
      let j=i+1
      const limit=Math.min(i+127,end)
      while(j<limit&&pixels[i]===pixels[j])j++
      if(j-i>1){target[p++]=256-(j-i);put(i);i=j;continue}
      while(j<limit&&(j+1===end||pixels[j]!==pixels[j+1]))j++
      target[p++]=j-i
      while(i<j)put(i++)
    }
    target[p++]=255
  }
  target[p++]=0
  target.writeUInt32BE(p,0)
  return target.subarray(0,p)
}
function ratio(ticks){
  const t=Number(ticks),hz=254016000000
  if(!Number.isSafeInteger(t)||t<=0||hz/t>240||hz/t<1)throw Error('Unsupported sequence timebase')
  let a=hz,b=t
  while(b){let r=a%b;a=b;b=r}
  if(hz/a>0xffffffff)throw Error('Timebase is not supported by QuickTime')
  return {rate:hz/a,step:t/a,fps:hz/t}
}
function schedule(settings,seq,limit){
  const {rate,step,fps}=ratio(seq.ticks)
  const total=settings.delay+settings.duration+settings.hold
  const frames=Math.max(2,Math.round(total*fps))
  if(!Number.isFinite(frames)||frames>24000||frames*step>0xffffffff)throw Error('Choose a shorter duration or a standard frame rate.')
  if(limit&&frames>limit)throw Error('The counter is longer than the selected clip. Shorten the count or its hold.')
  const end=Math.max(1,Math.min(frames-1,Math.round((settings.delay+settings.duration)*fps)))
  return {frames,fps,rate,step,at(i){
    if(i<end)return i/fps
    return Math.max(i/fps,settings.delay+settings.duration)
  }}
}
function writeAll(fd,buf,offset){
  for(let i=0;i<buf.length;){
    const n=fs.writeSync(fd,buf,i,buf.length-i,offset+i)
    if(!n)throw Error('Not enough space to save the counter.')
    i+=n
  }
}
class Writer {
  constructor(file,w,h,rate,step) {
    if(![w,h,rate,step].every(Number.isSafeInteger)||w<1||h<1||w>8192||h>8192||w*h>16777216)throw Error('Choose a sequence up to 16 megapixels, including 4K UHD.')
    this.file=file;this.w=w;this.h=h;this.rate=rate;this.step=step
    this.sizes=[];this.offset=ftyp.length+16;this.position=this.offset
    this.scratch=Buffer.allocUnsafe(5*w*h+h*2+7)
    this.fd=fs.openSync(file,'wx',0o644)
    try {writeAll(this.fd,concat(ftyp,u32(1),ascii('mdat'),bytes(8)),0)}
    catch(e){this.cancel();throw e}
  }
  frame(rgba){
    const packet=encode(rgba,this.w,this.h,this.scratch)
    this.append(packet)
    return packet
  }
  append(packet){writeAll(this.fd,packet,this.position);this.position+=packet.length;this.sizes.push(packet.length)}
  close(){
    if(this.sizes.length<1)throw Error('No frames rendered')
    writeAll(this.fd,u64(this.position-ftyp.length),ftyp.length+8)
    writeAll(this.fd,metadata(this.w,this.h,this.rate,this.step,this.sizes,this.offset),this.position)
    fs.fsyncSync(this.fd);fs.closeSync(this.fd);this.fd=null;this.scratch=null
  }
  cancel(){
    if(this.fd!==null){try{fs.closeSync(this.fd)}catch(_){}this.fd=null}
    try{fs.unlinkSync(this.file)}catch(_){}
    this.scratch=null
  }
}
async function render({settings,seq,canvas,art,file,progress=()=>{},cancelled=()=>false,limit}){
  const plan=schedule(settings,seq,limit)
  const {width:w,height:h}=seq
  const writer=new Writer(file,w,h,plan.rate,plan.step)
  try{
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:true})
    if(!ctx)throw Error('Could not allocate the sequence frame.')
    let held,last=Date.now()
    for(let i=0;i<plan.frames;i++){
      if(cancelled())throw Error('Render cancelled. Timeline unchanged.')
      if(held)writer.append(held)
      else{
        const t=plan.at(i)
        art.render(ctx,settings,t,w,h)
        const packet=writer.frame(ctx.getImageData(0,0,w,h).data)
        if(!settings.wiggle&&t>=settings.delay+settings.duration)held=packet
      }
      if(Date.now()-last>28||i===plan.frames-1){
        progress(i+1,plan.frames)
        await new Promise(done=>setTimeout(done,0))
        last=Date.now()
      }
    }
    if(cancelled())throw Error('Render cancelled. Timeline unchanged.')
    writer.close()
    return plan.frames
  }catch(e){writer.cancel();throw e}
  finally{canvas.width=canvas.height=1}
}
module.exports={Writer,render,ratio,schedule}
