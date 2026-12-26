// Private byte and file adapters for the same streaming encoder used inside CEP.
class Buffer extends Uint8Array {
  static from(v){return typeof v==='string'?new Buffer(new TextEncoder().encode(v)):new Buffer(v)}
  static alloc(n){return new Buffer(n)}
  static allocUnsafe(n){return new Buffer(n)}
  static concat(parts){
    const result=new Buffer(parts.reduce((a,b)=>a+b.byteLength,0))
    let pos=0
    for(const part of parts){result.set(part,pos);pos+=part.byteLength}
    return result
  }
  writeUInt32BE(v,i=0){new DataView(this.buffer,this.byteOffset,this.byteLength).setUint32(i,v)}
  writeUInt16BE(v,i=0){new DataView(this.buffer,this.byteOffset,this.byteLength).setUint16(i,v)}
  write(v,i=0){this.set(Buffer.from(v),i)}
}
const fs={
  openSync(file){file.parts=[];file.size=0;return file},
  writeSync(file,b,offset,count,pos){
    const part=b.subarray(offset,offset+count)
    if(pos===file.size){
      if(file.size+count>384*1024*1024)throw Error('This movie exceeds the browser memory limit. Shorten the duration, reduce the resolution or use the Premiere panel.')
      if(!file.parts.length)file.header=part.slice()
      else file.parts.push(new Blob([part]))
      if(!file.parts.length)file.parts.push(file.header)
      file.size+=count
    }else if(pos+count<=file.header.length)file.header.set(part,pos)
    else throw Error('Invalid movie index')
    return count
  },
  fsyncSync(){},closeSync(){},unlinkSync(file){file.parts=[]}
}
