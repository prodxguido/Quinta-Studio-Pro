const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
// Live references these files in place. Keep them after an import or an uncertain ACK.
async function prepareLiveAudio(payload,root){
 const exports=payload.audioExports||[];
 if(!Array.isArray(exports)||exports.length>128)throw Error('Demasiadas voces para exportar.');
 const {audioExports,...project}=payload;if(!exports.length)return project;
 let total=0;
 const files=exports.map((item,i)=>{
  if(!item||typeof item.wav!=='string'||item.wav.length>180e6||!Number.isFinite(item.start_time)||item.start_time<0||item.start_time>1576800)throw Error('Voz inválida.');
  const bytes=Buffer.from(item.wav,'base64');total+=bytes.length;
  if(total>300e6||bytes.length<44||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE'||bytes.readUInt32LE(4)!==bytes.length-8)throw Error('WAV inválido o exportación demasiado grande.');
  return {bytes,name:String(item.name||'Voz').slice(0,120),start_time:item.start_time,muted:!!item.muted,index:i};
 });
 const directory=path.join(root,'QUINTA Live Audio',randomUUID());await fs.mkdir(directory,{recursive:true});
 project.audio=[];
 for(const f of files){const file=path.join(directory,'Voice-'+String(f.index+1).padStart(3,'0')+'.wav');await fs.writeFile(file,f.bytes,{flag:'wx'});project.audio.push({name:f.name,start_time:f.start_time,muted:f.muted,file_path:file.replaceAll('\\','/')});}
 return project;
}
module.exports={prepareLiveAudio};
