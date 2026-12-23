/* Recorded audio lives in IndexedDB. Project files carry portable copies. */
const takeDB=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('quinta-takes',1);r.onupgradeneeded=()=>r.result.createObjectStore('media');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function takeStore(id,blob){const db=await takeDB();return new Promise((resolve,reject)=>{const tx=db.transaction('media',blob?'readwrite':'readonly'),r=blob?tx.objectStore('media').put(blob,id):tx.objectStore('media').get(id);tx.oncomplete=()=>{db.close();resolve(r.result)};tx.onerror=()=>reject(tx.error)})}
async function portableProject(){
 const copy=structuredClone(state);copy.audioEmbedded={};
 for(const clip of copy.audioClips||[]){if(copy.audioEmbedded[clip.media])continue;const blob=await takeStore(clip.media);if(!blob)throw Error('Falta una grabación.');copy.audioEmbedded[clip.media]=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})}
 if(!Object.keys(copy.audioEmbedded).length)delete copy.audioEmbedded;
 return JSON.stringify(copy,null,2);
}
let takeImporting=false;
async function importEmbeddedTakes(){
 if(takeImporting||!state.audioEmbedded)return;
 const embedded=state.audioEmbedded;takeImporting=true;
 try{for(const [id,url] of Object.entries(embedded)){if(!/^data:audio\//.test(url)&&!/^data:video\/webm/.test(url))throw Error('Formato de audio inválido');const response=await fetch(url);await takeStore(id,await response.blob())}if(state.audioEmbedded===embedded){delete state.audioEmbedded;localStorage.setItem('quinta',JSON.stringify(state));if(recordPanel)paintTakes()}}
 catch(e){toast('No se pudo recuperar el audio: '+e.message)}finally{takeImporting=false}
}
function ensureVoiceChannels(){
 const channels=state.voiceChannels??=[];
 for(const clip of state.audioClips||[]){if(clip.channelId&&channels.some(c=>c.id===clip.channelId))continue;
  const channel={id:crypto.randomUUID(),name:clip.name||'Voz '+(channels.length+1),gain:clip.gain??1,muted:!!clip.muted,fx:clip.fx||{}};
  channels.push(channel);clip.channelId=channel.id;clip.gain=1;clip.muted=false;delete clip.fx;
 }
}
function voiceMix(clip){const channel=(state.voiceChannels||[]).find(c=>c.id===clip.channelId);return channel?{...clip,gain:(clip.gain??1)*(channel.gain??1),muted:!!(clip.muted||channel.muted),fx:channel.fx||{}}:clip}
const renderBeforeTakes=render;render=function(){ensureVoiceChannels();renderBeforeTakes();if(state.audioEmbedded)importEmbeddedTakes();if(typeof paintTakes==='function'){paintTakes();paintVoiceMixer()}};
let recorder=null,recordStream=null,recordStart=0,recordChunks=[],recordOffset=0,recordPanel,recordButton,deviceSelect,latencyInput,monitorCheck,latencyInfo;
let asioRecording=false,asioDrivers=[],asioInputs=[],audioMode,asioDriver,asioChannel,voiceTarget,voiceMixer;
function addVoiceChannel(){
 ensureVoiceChannels();checkpoint();const channels=state.voiceChannels;let n=1;while(channels.some(c=>c.name==='Voz '+n))n++;
 const channel={id:crypto.randomUUID(),name:'Voz '+n,gain:1,muted:false,fx:{}};channels.push(channel);if(voiceTarget)voiceTarget.value=channel.id;return channel;
}
function paintVoiceMixer(){
 const scroll=document.querySelector('.mixer-scroll');if(!scroll)return;
 if(!voiceMixer){voiceMixer=document.createElement('div');voiceMixer.className='voice-mixer-strips';scroll.append(voiceMixer)}
 voiceMixer.replaceChildren();
 const selected=voiceTarget?.value; if(voiceTarget){voiceTarget.replaceChildren();for(const c of state.voiceChannels)voiceTarget.add(new Option(c.name,c.id));if(state.voiceChannels.some(c=>c.id===selected))voiceTarget.value=selected;}
 for(const channel of state.voiceChannels||[]){
  const strip=document.createElement('section');strip.className='mixer-strip voice-strip';
  const title=document.createElement('strong');title.textContent=channel.name;strip.append(title);
  const badge=document.createElement('small');badge.textContent='AUDIO · VOZ';strip.append(badge);
  const effects=document.createElement('details');effects.className='voice-effects';const head=document.createElement('summary');head.textContent='Efectos de voz';effects.append(head);
  for(const [key,label,max,step,initial] of [['reverb','Reverb',1,.01,0],['delay','Delay',1,.01,0],['delayMs','Tiempo (ms)',2000,1,250],['feedback','Feedback',.85,.01,.3]]){
   const l=document.createElement('label');l.textContent=label;const input=document.createElement('input'),out=document.createElement('output');input.type='range';input.min=key==='delayMs'?10:0;input.max=max;input.step=step;input.value=channel.fx?.[key]??initial;
   const show=()=>out.textContent=key==='delayMs'?input.value+' ms':Math.round(Number(input.value)*100)+'%';show();let changing=false;
   input.oninput=()=>{if(!changing){checkpoint();changing=true}(channel.fx??={})[key]=Number(input.value);show()};input.onchange=()=>{changing=false;localStorage.setItem('quinta',JSON.stringify(state));refreshTakePlayback()};l.append(input,out);effects.append(l);
  }strip.append(effects);
  const volume=document.createElement('label'),output=document.createElement('output'),fader=document.createElement('div'),slider=document.createElement('input'),scale=document.createElement('div');volume.className='mixer-volume';volume.textContent='Volumen';slider.type='range';slider.min='-60';slider.max='6';slider.step='.1';slider.value=channel.gain>0?Math.max(-60,Math.min(6,20*Math.log10(channel.gain))):-60;slider.setAttribute('aria-label','Volumen de '+channel.name);fader.className='mixer-fader';scale.className='mixer-volume-scale';scale.innerHTML='<span>+6</span><span>0</span><span>−12</span><span>−24</span><span>−36</span><span>−48</span><span>−∞</span>';
  const show=()=>output.textContent=Number(slider.value)<=-60?'−∞':Number(slider.value).toFixed(1)+' dB';show();let changing=false;
  slider.oninput=()=>{if(!changing){checkpoint();changing=true}channel.gain=Number(slider.value)<=-60?0:10**(Number(slider.value)/20);show();const bus=voiceBuses.get(channel.id);if(bus&&ctx)bus.gain.setTargetAtTime(channel.muted?0:channel.gain,ctx.currentTime,.015)};slider.onchange=()=>{changing=false;localStorage.setItem('quinta',JSON.stringify(state))};fader.append(slider,scale);volume.append(output,fader);strip.append(volume);
  const mute=document.createElement('button');mute.textContent=channel.muted?'Activar':'Silenciar';mute.onclick=()=>{checkpoint();channel.muted=!channel.muted;render();refreshTakePlayback()};strip.append(mute);voiceMixer.append(strip);
 }
}
const takeBuffers=new Map(),takeSources=new Set(),voiceBuses=new Map();let takeTimer=null,lastTakeCycle=-1,takeRun=0;
const voiceZoom=new Map();
let voiceImpulse;
function voiceEffects(source,clip,context=ctx,destination=context.destination){
 const input=context.createGain(),dry=context.createGain(),nodes=[input,dry];
 input.gain.value=clip.muted?0:(clip.gain??1);dry.gain.value=1;source.connect(input);input.connect(dry);dry.connect(destination);
 const fx=clip.fx||{},reverb=Math.max(0,Math.min(1,Number(fx.reverb)||0)),delay=Math.max(0,Math.min(1,Number(fx.delay)||0));
 if(reverb){
  if(!voiceImpulse){voiceImpulse=context.createBuffer(2,Math.floor(context.sampleRate*1.8),context.sampleRate);for(let c=0;c<2;c++){const data=voiceImpulse.getChannelData(c);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2.8)}}
  const convolver=context.createConvolver(),wet=context.createGain();convolver.buffer=voiceImpulse;wet.gain.value=reverb;input.connect(convolver);convolver.connect(wet);wet.connect(destination);nodes.push(convolver,wet);
 }
 if(delay){const echo=context.createDelay(2),feedback=context.createGain(),wet=context.createGain();echo.delayTime.value=Math.max(.01,Math.min(2,(Number(fx.delayMs)||250)/1000));feedback.gain.value=Math.max(0,Math.min(.85,Number(fx.feedback)||0));wet.gain.value=delay;input.connect(echo);echo.connect(feedback);feedback.connect(echo);echo.connect(wet);wet.connect(destination);nodes.push(echo,feedback,wet)}
 return ()=>{for(const node of nodes)try{node.disconnect()}catch{}};
}
const takeStart=clip=>clip.start-Number(clip.compensation||0)*state.tempo/60000;
function takeSegments(clip){
 const end=Math.min(clip.length,Math.max(gridStep(),Number(clip.loopEnd)||clip.length));
 const begin=Math.max(0,Math.min(end-gridStep(),Number(clip.loopStart)||0));
 const parts=[{at:0,source:0,length:clip.loopEnabled?end:clip.length}];
 if(clip.loopEnabled)for(let at=end;at<clip.length-1e-6;at+=end-begin)parts.push({at,source:begin,length:Math.min(end-begin,clip.length-at)});
 return parts;
}
function refreshTakePlayback(){if(playing)startTakes()}
let listenStream,listenNode,listenGain,listenRequest=0;
function stopMicListen(){listenRequest++;listenNode?.disconnect();listenGain?.disconnect();listenStream?.getTracks().forEach(t=>t.stop());listenNode=listenGain=listenStream=null}
async function toggleMicListen(){
 stopMicListen();if(!monitorCheck.checked)return;
 if(audioMode.value==='asio'){monitorCheck.checked=false;return toast('Para escuchar por ASIO usá la monitorización de TotalMix.')}
 const request=listenRequest;
 try{
  audio();const stream=await navigator.mediaDevices.getUserMedia({audio:{...(deviceSelect.value?{deviceId:{exact:deviceSelect.value}}:{}),echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  if(request!==listenRequest||!monitorCheck.checked){stream.getTracks().forEach(t=>t.stop());return}
  listenStream=stream;listenNode=ctx.createMediaStreamSource(stream);listenGain=ctx.createGain();listenNode.connect(listenGain);listenGain.connect(ctx.destination);
  const settings=stream.getAudioTracks()[0].getSettings(),ms=Math.round(((settings.latency||0)+(ctx.baseLatency||0)+(ctx.outputLatency||0))*1000);
  latencyInfo.textContent='Escucha activa · '+ms+' ms estimados';listInputs().catch(()=>{});
 }catch(e){monitorCheck.checked=false;toast('No se pudo escuchar el micrófono: '+e.message)}
}
async function takeBuffer(id){if(!takeBuffers.has(id)){const blob=await takeStore(id);if(!blob)throw Error('Audio no encontrado');takeBuffers.set(id,await ctx.decodeAudioData(await blob.arrayBuffer()))}return takeBuffers.get(id)}
function stopTakes(){takeRun++;clearInterval(takeTimer);takeTimer=null;lastTakeCycle=-1;for(const s of takeSources){try{s.stop()}catch{}}takeSources.clear();for(const bus of voiceBuses.values())bus.disconnect();voiceBuses.clear()}
function startTakes(){
 stopTakes();if(!playing||!state.audioClips?.length)return;
 const generation=transportGeneration,run=takeRun,scheduled=new Set();
 const pump=()=>{
  if(!playing||generation!==transportGeneration){stopTakes();return}
  const beat=60/state.tempo,region=loopRegion(),now=ctx.currentTime,elapsed=now-started;
  for(const clip of state.audioClips||[]){
   const origin=(takeStart(clip)-region.start)*beat;
   const end=Math.min(clip.length,Math.max(gridStep(),Number(clip.loopEnd)||clip.length));
   const begin=Math.max(0,Math.min(end-gridStep(),Number(clip.loopStart)||0));
   const period=(end-begin)*beat;
   const first=clip.loopEnabled&&period>0?Math.max(0,Math.floor((elapsed-origin-end*beat)/period)+1):0;
   const count=clip.loopEnabled&&period>0?Math.max(1,Math.ceil((elapsed+.2-origin-end*beat)/period)+2):1;
   for(let i=first;i<count;i++){
    const when=origin+(i===0?0:end*beat+(i-1)*period),offset=clip.offset+(i===0?0:begin*beat);
    const duration=(i===0?(clip.loopEnabled?end:clip.length):end-begin)*beat;
    const key=clip.id+':'+i;
    if(when>elapsed+.2||when+duration<=elapsed||scheduled.has(key))continue;
    scheduled.add(key);
    takeBuffer(clip.media).then(buffer=>{
     if(!playing||generation!==transportGeneration||run!==takeRun)return;
     const t=Math.max(ctx.currentTime,started+when),skip=t-(started+when),off=offset+skip,len=Math.min(duration-skip,buffer.duration-off);if(len<=0||off<0)return;
     const source=ctx.createBufferSource();source.buffer=buffer;const channel=state.voiceChannels?.find(c=>c.id===clip.channelId);let destination=ctx.destination,mix=voiceMix(clip);
     if(channel){let bus=voiceBuses.get(channel.id);if(!bus){bus=ctx.createGain();bus.gain.value=channel.muted?0:(channel.gain??1);bus.connect(ctx.destination);voiceBuses.set(channel.id,bus)}destination=bus;mix={...mix,gain:clip.gain??1,muted:!!clip.muted}}
     const cleanup=voiceEffects(source,mix,ctx,destination);takeSources.add(source);
     source.onended=()=>{takeSources.delete(source);source.disconnect();setTimeout(cleanup,12000)};source.start(t,off,len);
    }).catch(()=>{});
   }
  }
  if(scheduled.size>1000)scheduled.clear();
 };
 pump();takeTimer=setInterval(pump,40);
}

async function listInputs(){
 const devices=await navigator.mediaDevices.enumerateDevices();const previous=deviceSelect.value;deviceSelect.innerHTML='';
 deviceSelect.add(new Option('Entrada del sistema',''));devices.filter(d=>d.kind==='audioinput').forEach((d,i)=>deviceSelect.add(new Option(d.label||'Micrófono '+(i+1),d.deviceId)));deviceSelect.value=previous;
}
async function recordTake(){
 if(loopRegion().end<=loopRegion().start){state.loopRegion={start:0,end:16}}
 if(audioMode?.value==='asio'){
  const api=window.quintaAsio?.request;if(!api)return toast('ASIO requiere Quinta para Windows.');
  if(asioRecording){
   const result=await api({action:'stop'});asioRecording=false;recordButton.textContent='● Grabar';if(!result.ok)return toast(result.message);
   try{audio();const bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0));await saveAudioTake(new Blob([bytes],{type:'audio/wav'}),recordOffset)}catch(e){toast(e.message)}return;
  }
  if(asioChannel.value==='')return toast('Elegí una entrada ASIO disponible.');
  const r=await api({action:'start',id:asioDriver.value,channel:Number(asioChannel.value)});if(!r.ok)return toast(r.message);
  asioRecording=true;recordButton.textContent='■ Terminar';audio();recordOffset=loopRegion().start;
  if(!playing)play();else recordOffset+=Math.max(0,ctx.currentTime-started)/(60/state.tempo);
  return;
 }
 if(recorder&&recorder.state==='recording'){recorder.stop();return}
 try{
  if(!navigator.mediaDevices)throw Error('Entrada de audio no disponible.');
  audio();recordStream=await navigator.mediaDevices.getUserMedia({audio:{...(deviceSelect.value?{deviceId:{exact:deviceSelect.value}}:{}),echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
  await listInputs();const settings=recordStream.getAudioTracks()[0].getSettings();
  const estimate=Number(settings.latency||0)+(ctx.baseLatency||0)+(ctx.outputLatency||0);
  latencyInfo.textContent='Estimación '+Math.round(estimate*1000)+' ms · '+(settings.sampleRate||ctx.sampleRate)+' Hz';
  if(latencyInput.value==='')latencyInput.value=Math.round(estimate*1000);
  let monitor;if(monitorCheck.checked&&!listenNode){monitor=ctx.createMediaStreamSource(recordStream);monitor.connect(ctx.destination)}
  recordChunks=[];recorder=new MediaRecorder(recordStream);recorder.ondataavailable=e=>{if(e.data.size)recordChunks.push(e.data)};
  recordOffset=loopRegion().start;recordStart=ctx.currentTime;
  recorder.onstop=async()=>{
   monitor?.disconnect();recordStream.getTracks().forEach(t=>t.stop());recordButton.textContent='● Grabar';
   const blob=new Blob(recordChunks,{type:recorder.mimeType});if(!blob.size)return;
   try{await saveAudioTake(blob,recordOffset)}catch(e){toast('No se pudo guardar la toma: '+e.message)}
  };
  recorder.start();recordButton.textContent='■ Terminar';
  if(!playing){play();if(playing)recordOffset=loopRegion().start+(recordStart-started)/(60/state.tempo)}
  else recordOffset=loopRegion().start+Math.max(0,ctx.currentTime-started)/(60/state.tempo);
  recordOffset=Math.max(0,recordOffset);
 }catch(e){recordStream?.getTracks().forEach(t=>t.stop());toast('No se pudo abrir el micrófono: '+e.message)}
}
async function saveAudioTake(blob,position){
 const buffer=await ctx.decodeAudioData(await blob.arrayBuffer()),id=crypto.randomUUID();await takeStore(id,blob);takeBuffers.set(id,buffer);checkpoint();
 const beat=60/state.tempo;
 ensureVoiceChannels();if(!state.voiceChannels.length)addVoiceChannel();
 const channel=state.voiceChannels.find(c=>c.id===voiceTarget?.value)||state.voiceChannels[0];
 (state.audioClips??=[]).push({id:crypto.randomUUID(),media:id,channelId:channel.id,name:channel.name,start:Math.max(0,position),length:buffer.duration/beat,offset:0,gain:1,compensation:Number(latencyInput.value||0)});
 render();
}
async function refreshAsio(){
 const api=window.quintaAsio?.request;if(!api)return;
 const r=await api({action:'list'});asioDrivers=r.drivers||[];asioDriver.innerHTML='';
 asioDrivers.forEach(d=>asioDriver.add(new Option(d.name,d.clsid)));
 const rme=asioDrivers.find(d=>d.name.includes('Fireface'));if(rme)asioDriver.value=rme.clsid;
 await probeAsio();
}
async function probeAsio(){
 asioChannel.innerHTML='';asioChannel.add(new Option('Seleccioná entrada',''));if(!asioDriver.value)return;
 latencyInfo.textContent='Consultando ASIO…';const r=await window.quintaAsio.request({action:'probe',id:asioDriver.value});
 if(!r.ok){latencyInfo.textContent='ASIO no disponible · '+r.message;return}
 asioInputs=r.inputs||[];asioInputs.forEach(c=>asioChannel.add(new Option((c.index+1)+' · '+c.name,String(c.index))));
 if(asioInputs.length)asioChannel.selectedIndex=1;
 const ms=(r.inputLatency+r.outputLatency)/r.rate*1000;if(Number.isFinite(ms)&&ms>=0)latencyInput.value=Math.round(ms);
 latencyInfo.textContent=asioInputs.length+' entradas · '+r.rate+' Hz · '+Math.round(ms)+' ms informados por ASIO';
}
function paintTakes(){
 if(!recordPanel)return;const list=recordPanel.querySelector('.take-list');list.innerHTML='';
 for(const clip of state.audioClips||[]){
  const row=document.createElement('div');row.className='take-row';const name=document.createElement('strong'),channel=state.voiceChannels.find(c=>c.id===clip.channelId);name.textContent=(channel?.name||clip.name)+' · Toma '+(state.audioClips.filter(c=>c.channelId===clip.channelId).indexOf(clip)+1);row.append(name);
  const zoom=voiceZoom.get(clip.id)||1,fit=Math.max(400,recordPanel.clientWidth-32),scale=fit/Math.max(.25,clip.length)*zoom;
  const scroll=document.createElement('div');scroll.className='voice-scroll';const lane=document.createElement('div');lane.className='take-lane';
  lane.style.width=fit*zoom+'px';scroll.append(lane);row.append(scroll);
  scroll.onwheel=e=>{if(!e.ctrlKey)return;e.preventDefault();const fraction=(scroll.scrollLeft+e.clientX-scroll.getBoundingClientRect().left)/(fit*zoom);voiceZoom.set(clip.id,Math.max(1,Math.min(32,zoom*(e.deltaY<0?1.3:1/1.3))));render();const next=[...recordPanel.querySelectorAll('.voice-scroll')][(state.audioClips||[]).indexOf(clip)];if(next)next.scrollLeft=fraction*fit*(voiceZoom.get(clip.id)||1)-(e.clientX-scroll.getBoundingClientRect().left)};
  const block=document.createElement('div');block.className='take-block';
  block.style.left='0px';block.style.width=Math.max(12,clip.length*scale)+'px';lane.append(block);
  const wave=document.createElement('canvas');wave.width=Math.min(32760,Math.max(12,Math.round(clip.length*scale)));wave.style.width=clip.length*scale+'px';wave.height=28;block.append(wave);
  if(typeof ctx!=='undefined'&&ctx)takeBuffer(clip.media).then(buffer=>{
   const data=buffer.getChannelData(0),g=wave.getContext('2d');g.strokeStyle='#89dce8';g.beginPath();
   for(let x=0;x<wave.width;x++){const from=Math.floor((clip.offset+x/wave.width*clip.length*60/state.tempo)*buffer.sampleRate),to=Math.min(data.length,Math.max(from+1,Math.floor((clip.offset+(x+1)/wave.width*clip.length*60/state.tempo)*buffer.sampleRate)));let peak=0;for(let j=from;j<to;j++)peak=Math.max(peak,Math.abs(data[j]||0));g.moveTo(x,14-peak*13);g.lineTo(x,14+peak*13)}g.stroke();
  }).catch(()=>{});
  block.onpointerdown=e=>{
   if(e.button!==0)return;e.preventDefault();const x=e.clientX,initial=clip.start,length=clip.length,offset=clip.offset;
   const edge=e.offsetX>block.clientWidth-Math.min(8,block.clientWidth*.25)?'end':e.offsetX<6?'start':'move';
   block.setPointerCapture(e.pointerId);let changed=false;
   block.onpointermove=ev=>{const delta=Math.round((ev.clientX-x)/scale/gridStep())*gridStep();if(!changed&&!delta)return;if(!changed){checkpoint();changed=true}
    if(edge==='move')clip.start=Math.max(0,initial+delta);
    else if(edge==='end')clip.length=Math.max(gridStep(),length+delta);
    else{const d=Math.max(-Math.min(initial,offset/(60/state.tempo)),Math.min(length-gridStep(),delta));clip.start=initial+d;clip.length=length-d;clip.offset=offset+d*60/state.tempo}
    block.style.width=Math.max(12,clip.length*scale)+'px';
   };block.onpointerup=block.onpointercancel=()=>{block.onpointermove=null;if(changed)render()};
  };
  const ruler=document.createElement('div');ruler.className='voice-loop-ruler';
  ruler.style.left='0px';ruler.style.width=Math.max(24,clip.length*scale)+'px';lane.append(ruler);
  const band=document.createElement('div');band.className='voice-loop-band';ruler.append(band);
  const paintBand=()=>{const end=clip.loopEnd??clip.length,start=clip.loopStart??0;band.style.left=start*scale+'px';band.style.width=Math.max(8,(end-start)*scale)+'px';ruler.classList.toggle('enabled',!!clip.loopEnabled)};
  for(const side of ['start','end']){
   const handle=document.createElement('span');handle.className='voice-loop-handle '+side;band.append(handle);
   handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();const x=e.clientX,initial=side==='start'?(clip.loopStart??0):(clip.loopEnd??clip.length);handle.setPointerCapture(e.pointerId);let changed=false;
    handle.onpointermove=ev=>{const delta=Math.round((ev.clientX-x)/scale/gridStep())*gridStep();if(!changed&&!delta)return;if(!changed){checkpoint();changed=true}
     if(side==='start')clip.loopStart=Math.max(0,Math.min((clip.loopEnd??clip.length)-gridStep(),initial+delta));
     else clip.loopEnd=Math.max((clip.loopStart??0)+gridStep(),Math.min(clip.length,initial+delta));
     clip.loopEnabled=true;paintBand();
    };handle.onpointerup=handle.onpointercancel=()=>{handle.onpointermove=null;if(changed){render();refreshTakePlayback()}};
   };
  }paintBand();
  const loopLabel=document.createElement('label'),loopToggle=document.createElement('input');loopToggle.type='checkbox';loopToggle.checked=!!clip.loopEnabled;
  loopToggle.onchange=()=>{checkpoint();if(loopToggle.checked&&clip.loopEnd==null){clip.loopStart=0;clip.loopEnd=clip.length}clip.loopEnabled=loopToggle.checked;paintBand();refreshTakePlayback()};loopLabel.append(loopToggle,document.createTextNode(' Loop voz'));row.append(loopLabel);
  const destination=document.createElement('select');destination.setAttribute('aria-label','Canal de la toma');for(const c of state.voiceChannels)destination.add(new Option(c.name,c.id));destination.value=clip.channelId;destination.onchange=()=>{checkpoint();clip.channelId=destination.value;render();refreshTakePlayback()};row.append(destination);
  const compensation=document.createElement('label'),amount=document.createElement('input'),readout=document.createElement('output');
  compensation.className='voice-compensation';compensation.textContent='Compensación · ';
  amount.type='range';amount.min='-500';amount.max='500';amount.step='1';amount.value=clip.compensation||0;amount.title='Más adelanta la voz. Menos la retrasa.';
  const showAmount=()=>{readout.textContent=(Number(amount.value)>0?'+':'')+amount.value+' ms'};showAmount();
  let adjusting=false;amount.oninput=()=>{if(!adjusting){checkpoint();adjusting=true}clip.compensation=Number(amount.value);showAmount()};
  amount.onchange=()=>{adjusting=false;render();refreshTakePlayback()};compensation.append(amount,readout);row.append(compensation);
  for(const [key,label,step] of [['start','Inicio (tiempos)',.25],['length','Duración',.25],['offset','Recorte (s)',.01]]){
   const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type='number';input.min=key==='length'?'.25':'0';input.step=step;input.value=Number(clip[key]??0).toFixed(key==='offset'?2:2);input.onchange=()=>{checkpoint();clip[key]=Math.max(Number(input.min),Number(input.value)||0);render()};l.append(input);row.append(l);
  }
  for(const [label,action] of [['Cortar',()=>{const head=document.getElementById('playhead'),beat=head&&!head.hidden?(parseFloat(head.style.left)-52)/unit:NaN;const split=beat>clip.start&&beat<clip.start+clip.length?Math.round((beat-clip.start)/gridStep())*gridStep():Math.round(clip.length/2/gridStep())*gridStep();if(split<gridStep()||clip.length-split<gridStep())return;const next={...clip,id:crypto.randomUUID(),start:clip.start+split,length:clip.length-split,offset:clip.offset+split*60/state.tempo};clip.length=split;state.audioClips.push(next)}],['Repetir',()=>state.audioClips.push({...clip,id:crypto.randomUUID(),start:clip.start+clip.length})],['Eliminar',()=>state.audioClips=state.audioClips.filter(c=>c!==clip)]]){
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>{checkpoint();action();render()};row.append(b);
  }list.append(row);
 }
}
function installRecording(){
 const workspace=document.querySelector('.workspace'),header=document.querySelector('main>header'),actions=header?.querySelector('.actions');if(!workspace||!actions||!document.body.classList.contains('quinta-studio'))return false;
 const style=document.createElement('link');style.rel='stylesheet';style.href='recording.css';document.head.append(style);
 recordPanel=document.createElement('section');recordPanel.className='record-panel';
 recordPanel.innerHTML='<div class="record-tools"><button class="record-start">● Grabar</button><label>Entrada <select class="record-device"></select></label><label>Compensación (ms) <input class="record-latency" type="number" placeholder="Auto"></label><label><input class="record-monitor" type="checkbox"> Escuchar micrófono</label><button class="record-refresh">Detectar entradas</button><span class="record-info">Latencia estimada al grabar · controlador del sistema</span></div><div class="take-list"></div>';
 const tools=recordPanel.querySelector('.record-tools');audioMode=document.createElement('select');audioMode.add(new Option('Windows / sistema','system'));audioMode.add(new Option('ASIO','asio'));
 asioDriver=document.createElement('select');asioChannel=document.createElement('select');const asioFields=document.createElement('span');asioFields.className='asio-fields';asioFields.hidden=true;asioFields.append(asioDriver,asioChannel);
 tools.prepend(audioMode,asioFields);
 audioMode.onchange=()=>{asioFields.hidden=audioMode.value!=='asio';deviceSelect.closest('label').hidden=!asioFields.hidden;monitorCheck.closest('label').hidden=!asioFields.hidden;if(!asioFields.hidden)refreshAsio().catch(e=>latencyInfo.textContent=e.message)};
 asioDriver.onchange=()=>probeAsio().catch(e=>latencyInfo.textContent=e.message);
 const roll=document.querySelector('.digital-roll');if(!roll)return false;
 const disclosure=document.createElement('details'),summary=document.createElement('summary');disclosure.className='voice-record-disclosure';summary.textContent='🎙 Grabar voces';disclosure.append(summary,recordPanel);roll.after(disclosure);
 voiceTarget=document.createElement('select');voiceTarget.setAttribute('aria-label','Canal de grabación');const targetLabel=document.createElement('label');targetLabel.textContent='Canal de voz ';targetLabel.append(voiceTarget);tools.prepend(targetLabel);
 const addVoice=document.createElement('button');addVoice.textContent='+ Agregar canal de voz';addVoice.onclick=()=>{const c=addVoiceChannel();render();voiceTarget.value=c.id};recordPanel.append(addVoice);
 disclosure.ontoggle=()=>{if(disclosure.open){audio();ensureVoiceChannels();if(!state.voiceChannels.length)addVoiceChannel();render()}};
 recordButton=recordPanel.querySelector('.record-start');deviceSelect=recordPanel.querySelector('.record-device');latencyInput=recordPanel.querySelector('.record-latency');monitorCheck=recordPanel.querySelector('.record-monitor');latencyInfo=recordPanel.querySelector('.record-info');
 monitorCheck.parentElement.innerHTML='<input class="record-monitor" type="checkbox"> Escuchar micrófono';
 monitorCheck=recordPanel.querySelector('.record-monitor');monitorCheck.onchange=toggleMicListen;
 deviceSelect.onchange=()=>{if(monitorCheck.checked)toggleMicListen()};
 const modeChanged=audioMode.onchange;audioMode.onchange=()=>{stopMicListen();monitorCheck.checked=false;modeChanged()};
 recordButton.onclick=recordTake;recordPanel.querySelector('.record-refresh').onclick=()=>((audioMode.value==='asio'?refreshAsio():listInputs()).catch(e=>toast(e.message)));listInputs().catch(()=>{});ensureVoiceChannels();paintTakes();paintVoiceMixer();
 window.addEventListener('pagehide',stopMicListen,{once:true});
 const stopBeforeTakes=stop;stop=function(){stopTakes();stopBeforeTakes()};
 const playBeforeTakes=play;play=function(){playBeforeTakes();if(playing)startTakes()};
 const library=document.createElement('button');library.className='session-screen';library.textContent='SESIONES · Abrir biblioteca';header.insertBefore(library,actions);library.onclick=openSessionLibrary;
 return true;
}
const recordInstall=setInterval(()=>{if(installRecording())clearInterval(recordInstall)},100);
async function openSessionLibrary(){
 const api=window.quintaDesktop?.projectFiles;if(!api)return toast('Biblioteca disponible en la aplicación de escritorio.');
 const dialog=document.createElement('dialog');dialog.className='session-dialog library-screen';
 dialog.innerHTML='<header><h2>Biblioteca de sesiones</h2><button class="close-library">Cerrar</button></header><div class="library-tools"><input class="library-search" placeholder="Buscar sesión"><button class="add-folder">Agregar carpeta</button><button class="default-folder">Carpeta predeterminada</button><button class="save-default">Guardar aquí…</button></div><div class="library-items"></div>';
 document.body.append(dialog);dialog.querySelector('.close-library').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
 let items=[];let groups={};try{groups=JSON.parse(localStorage.getItem('quinta-library-groups')||'{}')}catch{}
 const list=dialog.querySelector('.library-items');
 function draw(){
  list.innerHTML='';const query=dialog.querySelector('.library-search').value.toLowerCase();
  for(const item of items.filter(i=>i.name.toLowerCase().includes(query))){
   const row=document.createElement('div');row.className='library-item';const open=document.createElement('button');open.textContent=item.name;open.onclick=async()=>{
    const r=await api({action:'libraryOpen',file:item.file});if(!r.ok)return toast(r.message);
    await $('file').onchange({target:{files:[{text:async()=>r.data}],value:''}});await api({action:'libraryOpen',file:item.file});dialog.close();toast('Sesión abierta: '+item.name);
   };
   const folder=document.createElement('input');folder.placeholder='Carpeta virtual';folder.value=groups[item.file]||'';folder.onchange=()=>{groups[item.file]=folder.value.trim();localStorage.setItem('quinta-library-groups',JSON.stringify(groups));draw()};
   row.append(open,folder);const group=groups[item.file]||'Sin categoría';let section=[...list.children].find(n=>n.dataset.group===group);
   if(!section){section=document.createElement('section');section.dataset.group=group;const h=document.createElement('h3');h.textContent=group;section.append(h);list.append(section)}section.append(row);
  }if(!list.children.length)list.textContent='No hay sesiones. Agregá una carpeta o guardá una sesión.';
 }
 async function refresh(){const r=await api({action:'library'});if(r.ok){items=r.items;draw()}else toast(r.message)}
 dialog.querySelector('.library-search').oninput=draw;
 dialog.querySelector('.add-folder').onclick=async()=>{await api({action:'libraryFolder'});refresh()};
 dialog.querySelector('.default-folder').onclick=async()=>{await api({action:'folder'});refresh()};
 dialog.querySelector('.save-default').onclick=async()=>{const name=prompt('Nombre de la sesión',state.projectName||'Mi sesión');if(!name)return;try{const data=await portableProject(),r=await api({action:'saveDefault',name,data});if(r.ok&&typeof markProjectSaved==='function')markProjectSaved(JSON.parse(data));toast(r.ok?'Guardado: '+r.name:r.message);if(r.ok)refresh()}catch(e){toast(e.message)}};
 dialog.showModal();refresh();
}
