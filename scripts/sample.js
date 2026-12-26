'use strict'
const Project=require('../extension/lib/project')
const NX=require('../extension/core')
const fs=require('node:fs'),vm=require('node:vm')
const {createCanvas}=require('@napi-rs/canvas')
const art=vm.runInNewContext(fs.readFileSync(require.resolve('../extension/motion'),'utf8')+';ART',{NX})
async function main(){
  const sample=await Project.run({seq:{width:1080,height:1920,ticks:8467200000},mode:'export',settings:NX.presets[0].data,base:NX.base,art,canvas:createCanvas(1,1),testing:true,output:process.argv[2]})
  if(Project.readSidecar(sample.file,NX.base).frames!==78)throw Error('Bad sample duration')
  console.log('Created editable 1080 × 1920 sample with 78 frames.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
