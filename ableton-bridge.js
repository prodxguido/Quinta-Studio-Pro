const sendLiveButton=$('sendLive');
const maxForLiveScript=document.createElement('script');maxForLiveScript.src='max-for-live.js';document.body.append(maxForLiveScript);
function quintaArrangementPayload(){
 const chords=[];let offset=0;
 state.chords.forEach(c=>{c.notes.forEach(n=>chords.push({pitch:n.pitch,start_time:offset+n.start,duration:n.len,velocity:n.velocity||90,mute:!!(n.muted||state.chordsMuted)}));offset+=c.duration});
 const channels=[{name:'QUINTA Acordes',notes:chords}];
 tracks().forEach((track,i)=>channels.push({name:track.name||'QUINTA Canal '+(i+1),notes:track.notes.map(n=>({pitch:n.pitch,start_time:n.start,duration:n.len,velocity:n.velocity||90,mute:!!(n.muted||track.muted)}))}));
 return {protocol:'quinta-live-v1',tempo:state.tempo,tracks:channels};
}
function encodeLiveWav(buffer){
 const channels=buffer.numberOfChannels,frames=buffer.length,bytes=frames*channels*4,raw=new Uint8Array(44+bytes),v=new DataView(raw.buffer);
 const tag=(at,s)=>{for(let i=0;i<s.length;i++)raw[at+i]=s.charCodeAt(i)};
 tag(0,'RIFF');v.setUint32(4,36+bytes,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,3,true);v.setUint16(22,channels,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*4,true);v.setUint16(32,channels*4,true);v.setUint16(34,32,true);tag(36,'data');v.setUint32(40,bytes,true);
 const data=Array.from({length:channels},(_,c)=>buffer.getChannelData(c));let pos=44;
 for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){v.setFloat32(pos,data[c][i],true);pos+=4}
 let binary='';for(let i=0;i<raw.length;i+=16384)binary+=String.fromCharCode(...raw.subarray(i,i+16384));return btoa(binary);
}
async function quintaAudioExports(){
 const clips=state.audioClips||[];if(!clips.length)return [];
 audio();const beat=60/state.tempo,step=gridStep(),rate=ctx.sampleRate,result=[];
 for(const original of clips){
  const clip=typeof voiceMix==='function'?voiceMix(original):original;
  const buffer=await takeBuffer(clip.media),gridStart=Math.round(clip.start/step)*step;
  const effective=gridStart-Number(clip.compensation||0)*state.tempo/60000,start=Math.max(0,effective),cut=Math.max(0,-effective)*beat;
  const length=clip.loopEnabled?Math.max(clip.length,timeline()-gridStart):clip.length;
  const seconds=length*beat-cut;if(seconds<=0)continue;
  if(seconds>600)throw Error('Una voz supera el límite de exportación de 10 minutos.');
  const feedback=Math.max(0,Math.min(.85,Number(clip.fx?.feedback)||0)),delaySeconds=Math.max(.01,Math.min(2,(Number(clip.fx?.delayMs)||250)/1000));
  const tail=Math.max(clip.fx?.reverb?1.8:0,clip.fx?.delay?Math.min(90,delaySeconds*(feedback?1+Math.ceil(Math.log(.001)/Math.log(feedback)):1)):0),offline=new OfflineAudioContext(2,Math.ceil((seconds+tail)*rate),rate);
  const end=Math.min(clip.length,Math.max(step,Number(clip.loopEnd)||clip.length)),begin=Math.max(0,Math.min(end-step,Number(clip.loopStart)||0)),period=end-begin;
  function add(at,offset,duration){
   let when=at*beat-cut,off=Number(clip.offset||0)+offset*beat,len=duration*beat;
   if(when<0){off-=when;len+=when;when=0}len=Math.min(len,buffer.duration-off,seconds-when);if(len<=0||off<0)return;
   const source=offline.createBufferSource();source.buffer=buffer;voiceEffects(source,{...clip,muted:false},offline);source.start(when,off,len);
  }
  add(0,0,clip.loopEnabled?end:clip.length);
  if(clip.loopEnabled&&period>0)for(let at=end;at<length-1e-6;at+=period)add(at,begin,Math.min(period,length-at));
  const rendered=await offline.startRendering();result.push({name:clip.name||'Voz',start_time:start,muted:!!clip.muted,wav:encodeLiveWav(rendered)});
 }
 return result;
}
sendLiveButton.onclick=async()=>{
 if(!window.quintaDesktop?.sendToLive){toast('Abrí QUINTA con el lanzador de escritorio para enviar a Ableton.');return}
 sendLiveButton.disabled=true;
 try{const payload=quintaArrangementPayload();payload.audioExports=await quintaAudioExports();const result=await window.quintaDesktop.sendToLive(payload);toast(result.message)}
 catch(error){toast('No se pudo enviar: '+error.message)}
 finally{sendLiveButton.disabled=false}
};
