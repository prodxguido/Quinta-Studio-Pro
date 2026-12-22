// The dialog keeps all three takes outside the project until the producer chooses one.
const arrangePanel=document.createElement('section');
arrangePanel.className='arrange-panel';
arrangePanel.innerHTML=`<div class="arrange-heading"><h2>Componer</h2><label>Ir a una herramienta <select id="studioJump"><option value="">Elegir…</option></select></label></div>
<div class="arrange-launch"><button data-part="progression">Generar progresión</button><button data-part="melody">Crear melodía</button><button data-part="bass">Crear bajo</button><button data-part="harmony">Armonizar melodía</button></div>`;
document.querySelector('.toolbar').after(arrangePanel);
const arrangeDialog=document.createElement('dialog');
arrangeDialog.className='session-dialog arrange-dialog';
arrangeDialog.setAttribute('aria-labelledby','arrangeTitle');
arrangeDialog.innerHTML=`<div class="arrange-heading"><h2 id="arrangeTitle"></h2><button id="arrangeClose">Cerrar</button></div>
<div class="arrange-fields">
<label id="arrangeSourceLabel">Acordes de<select id="arrangeSource"></select></label>
<label id="arrangeDestLabel">Parte que querés variar<select id="arrangeDest"></select></label>
<label id="arrangeStyleLabel">Interpretación<select id="arrangeStyle"><option value="plugg">Plugg · frase sincopada</option><option value="techno">Techno · pulso repetido</option></select></label>
<label id="arrangeScopeLabel">Tramo<select id="arrangeScope"><option value="all">Frase completa</option><option value="ending">Conservar primera mitad</option><option value="loop">Región de loop</option><option value="chord">Acorde seleccionado</option></select></label>
</div><div id="arrangeImport" hidden><label>Importar melodía MIDI <input type="file" id="phraseFile" accept=".mid,.midi"></label></div>
<details id="arrangeDetails"><summary>Control de notas</summary><div class="arrange-fields">
<label><input id="arrangeRhythm" type="checkbox"> Mantener ritmo de la parte</label>
<label>Registro<select id="arrangeOct"><option value="-1">Grave</option><option value="0" selected>Medio</option><option value="1">Agudo</option></select></label>
<label>Nota final<select id="arrangeTarget"><option value="-1">Según la propuesta</option></select></label></div></details>
<div class="arrange-heading"><h3>Escuchar en el loop</h3><button id="arrangeNew">Otro motivo</button></div>
<div class="arrange-takes" id="arrangeTakes"></div><p id="arrangeStatus" role="status"></p>
<div class="actions"><button id="arrangeStop">Detener</button><button id="arrangeOriginal">Escuchar original</button><button id="arrangeSave" class="accent" disabled>Usar esta toma</button></div>`;
document.body.append(arrangeDialog);
names.forEach((name,i)=>$('arrangeTarget').add(new Option(name,i)));
const arrangementTitles={melody:'Crear melodía',bass:'Crear bajo',harmony:'Armonizar melodía',progression:'Generar progresión'};
let arrangeRole='melody',arrangeSeed=0,arrangeTake=null,importedParts=[];
let arrangementPlayback=null;
function studioDestinations(){
 const named=[['Paleta de acordes','.degrees'],['Progresión y piano roll','.editor'],['Detalle del acorde','.inspector'],['Canales y mezcla','#trackList'],['Versiones A/B','.bottom']];
 const list=named.map(([name,selector])=>[name,document.querySelector(selector)]).filter(([,node])=>node);
 for(const summary of document.querySelectorAll('main details > summary')){
  const parent=summary.parentElement;
  if(!parent.closest('.mixer-strip')&&summary.offsetWidth>0)list.push([summary.textContent.trim(),parent]);
 }
 return list;
}
let jumpTargets=[];
function refreshJump(){
 const input=$('studioJump');jumpTargets=studioDestinations();input.replaceChildren(new Option('Elegir…',''));
 jumpTargets.forEach(([name],i)=>input.add(new Option(name,i)));
}
$('studioJump').onfocus=refreshJump;
refreshJump();
$('studioJump').onpointerdown=refreshJump;
$('studioJump').onchange=e=>{if(e.target.value==='')return;const el=jumpTargets[Number(e.target.value)][1];if(el.tagName==='DETAILS')el.open=true;el.scrollIntoView({block:'start'});el.setAttribute('tabindex','-1');el.focus({preventScroll:true});e.target.value='';};
function channelChoices(input,first,values){
 input.replaceChildren();if(first)input.add(new Option(first,''));
 values.forEach(([label,value])=>input.add(new Option(label,value)));
}
function openArrangement(role,sourceActive=false){
 arrangeRole=role;const isHarmony=role==='harmony',isProgression=role==='progression',chordRole=isHarmony||isProgression;
 $('arrangeTitle').textContent=arrangementTitles[role];$('arrangeSave').textContent=chordRole?'Usar acordes principales':'Usar esta toma';
 const choices=tracks().flatMap((t,i)=>['hat','openhat','clap','snare','kick'].includes(t.instrument)?[]:[[t.name||'Canal '+(i+1),String(i)]]);
 channelChoices($('arrangeSource'),isHarmony?'Elegí un canal o importá MIDI':'Progresión principal',choices);
 if((isHarmony||sourceActive)&&choices.some(([,id])=>id===String(activeTrack)))$('arrangeSource').value=String(activeTrack);
 channelChoices($('arrangeDest'),'Crear canal nuevo',choices);
 const prior=tracks().findIndex(t=>t.arrangeRole===role);
 if(prior>=0)$('arrangeDest').value=String(prior);
 $('arrangeScope').value='all';$('arrangeRhythm').checked=false;$('arrangeTarget').value='-1';
 $('arrangeSourceLabel').firstChild.textContent=isHarmony?'Melodía de':'Acordes de';
 for(const id of ['arrangeDestLabel','arrangeStyleLabel','arrangeDetails'])$(id).hidden=chordRole;
 $('arrangeNew').hidden=isHarmony;$('arrangeSourceLabel').hidden=isProgression;
 $('arrangeScopeLabel').hidden=isHarmony;
 $('arrangeImport').hidden=!isHarmony;$('phraseFile').value='';importedParts=[];
 $('arrangeTakes').replaceChildren();
 (isHarmony?['Estable','Relativa','Contraste']:isProgression?['Resolver','Dejar abierto','Giro al sexto grado']:['Volver a casa','Dejar tensión','Dejar aire']).forEach((label,i)=>{
  const button=document.createElement('button');button.textContent=label;button.setAttribute('aria-pressed','false');button.onclick=()=>listenTake(i);$('arrangeTakes').append(button);
 });
 arrangeSeed=Math.floor(Math.random()*120);invalidateArrangement();arrangeDialog.showModal();
}
function invalidateArrangement(){
 if(arrangementPlayback)stop();
 arrangementPlayback=null;arrangeTake=null;$('arrangeSave').disabled=true;
 for(const button of $('arrangeTakes').children)button.setAttribute('aria-pressed','false');
 $('arrangeStatus').textContent=arrangeRole==='harmony'?'Elegí una melodía y escuchá tres acompañamientos.':'Elegí una toma para escucharla con tu proyecto.';
}
function phraseSpans(source){
 if(source===''){
  let start=0;return state.chords.map(c=>{const span={start,len:c.duration,root:c.root,pitches:c.notes.filter(n=>!n.muted).map(n=>n.pitch)};start+=c.duration;return span;});
 }
 const tr=tracks()[Number(source)];
 return harmonyGroups(tr.notes.filter(n=>!n.muted),state.tempo).flatMap(g=>{
  const chord=detectHarmony(g.notes,qualities)[0];return chord?[{start:g.start,len:Math.max(...g.notes.map(n=>n.start+n.len))-g.start,root:chord.root,pitches:g.notes.map(n=>n.pitch)}]:[];
 });
}
function fromAppNotes(notes){return notes.map(n=>({...n,duration:n.len}));}
function toAppNotes(notes){return notes.map(({duration,...n})=>({...n,len:duration}));}
function buildArrangement(take){
 const source=$('arrangeSource').value;
 if(arrangeRole==='progression'){
  const old=state.chords,count=old.length||randomChordCount,degrees=QuintaPhrase.progression(count,arrangeSeed,take);
  const scope=$('arrangeScope').value,region=loopRegion();let end=0;
  const chords=degrees.map((d,i)=>{
   const duration=old[i]?.duration||(i===count-1&&count===3?8:count===2?8:4);
   const start=end;end+=duration;
   if(old[i]&&((scope==='ending'&&i<Math.floor(count/2))||(scope==='chord'&&i!==selected)||(scope==='loop'&&(start>=region.end||end<=region.start))))return old[i];
   if(scope==='chord')d=[0,4,5][take];
   return materialize({...degree(d),duration});
  });
  return {chords,end};
 }
 if(arrangeRole==='harmony'){
  const imported=source.startsWith('file-')?importedParts[Number(source.slice(5))]:null;
  const melody=imported||(source!==''?tracks()[Number(source)]:null);
  const notes=melody?.notes.filter(n=>!n.muted)||[];
  if(!notes.length)throw Error('Elegí una melodía con notas o importá un archivo MIDI.');
  const end=Math.ceil(notes.reduce((v,n)=>Math.max(v,n.start+n.len),0)/4)*4;
  if(end>256)throw Error('Elegí una frase de hasta 64 compases.');
  const degrees=QuintaPhrase.harmonize(fromAppNotes(notes),state.key,scales[state.mode],end,take);
  const chords=degrees.map(d=>materialize(degree(d)));
  return {chords,end,imported,source:melody,sourceIndex:imported?-1:Number(source)};
 }
 const spans=phraseSpans(source);
 if(!spans.some(h=>h.pitches.length))throw Error('Elegí una progresión con acordes. Podés generarla desde Componer.');
 const end=Math.max(...spans.map(h=>h.start+h.len)),raw=$('arrangeDest').value;
 const index=raw===''?-1:Number(raw),track=tracks()[index],original=fromAppNotes(track?.notes||[]);
 const options={role:arrangeRole,key:state.key,scale:scales[state.mode],seed:arrangeSeed,take,style:$('arrangeStyle').value,from:0,end,octave:Number($('arrangeOct').value),target:Number($('arrangeTarget').value)};
 const scope=$('arrangeScope').value;
 if(scope==='loop'){const r=loopRegion();options.from=r.start;options.end=Math.min(end,r.end);}
 if(scope==='chord'){const span=spans[selected];if(!span)throw Error('Elegí un acorde de esa progresión.');options.from=span.start;options.end=span.start+span.len;}
 if(scope==='ending')options.from=end/2;
 if(options.from>=options.end)throw Error('El tramo queda fuera de la progresión.');
 options.notes=original;
 if(scope==='ending'&&!track)options.notes=QuintaPhrase.arrange(spans,{...options,take:0,from:0,end});
 options.keepRhythm=$('arrangeRhythm').checked;
 const notes=toAppNotes(QuintaPhrase.arrange(spans,options));
 return {notes,index,track,end,instrument:track?.instrument||(arrangeRole==='bass'?'punch':'glass')};
}
function previewArrangement(candidate){
 const backing=events();
 if(candidate.chords){
  let offset=0;
  const parts=candidate.chords.flatMap(c=>{const start=offset;offset+=c.duration;return c.notes.filter(n=>!n.muted).map(n=>({...n,start:start+n.start,channel:-1,instrument:state.chordInstrument}));});
  if(!candidate.source)return [...backing.filter(n=>n.channel!==-1),...parts];
  const melody=candidate.source.notes.filter(n=>!n.muted).map(n=>({...n,channel:candidate.sourceIndex,instrument:candidate.source.instrument||'glass'}));
  return [...backing.filter(n=>n.channel!==-1 && n.channel!==candidate.sourceIndex),...parts,...melody];
 }
 const channel=candidate.index<0?tracks().length:candidate.index;
 const part=arpeggiate(candidate.notes.filter(n=>!n.muted).map(n=>({...n,instrument:candidate.instrument,channel})),candidate.track);
 return [...backing.filter(n=>candidate.index<0 || n.channel!==candidate.index),...part];
}
function listenTake(i){
 try{
  const candidate=buildArrangement(i),sameLoop=arrangementPlayback?.end===candidate.end&&playing;
  arrangementPlayback={end:candidate.end,notes:previewArrangement(candidate)};
  arrangeTake=candidate;$('arrangeSave').disabled=false;
  Array.from($('arrangeTakes').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  if(!sameLoop)play();
  const detail=candidate.chords?candidate.chords.map(c=>title(c)+' ('+roman[c.d]+')').join(' · '):candidate.notes.length+' notas';
  $('arrangeStatus').textContent=detail+(sameLoop&&$('loop').checked?' · Cambio en la próxima vuelta.':'');
  if(sameLoop&&!$('loop').checked)play();
 }catch(e){invalidateArrangement();$('arrangeStatus').textContent=e.message;}
}
$('arrangeSave').onclick=()=>{
 const take=arrangeTake;if(!take)return;
 checkpoint();arrangementPlayback=null;
 if(take.chords){
  state.chords=take.chords;state.chordsMuted=false;selected=0;activeTrack=-1;state.loopRegion={start:0,end:take.end};
  if(take.imported)tracks().push({...take.imported,instrument:'glass',volume:.8});
 }else if(take.track){take.track.notes=take.notes;activeTrack=take.index;}
 else {tracks().push({name:arrangeRole==='bass'?'Bajo':'Melodía',arrangeRole,notes:take.notes,instrument:take.instrument,volume:.8});activeTrack=tracks().length-1;}
 picked.clear();arrangeDialog.close();render();fit();
};
$('arrangeStop').onclick=stop;
$('arrangeOriginal').onclick=()=>{
 const end=arrangementPlayback?.end||loopRegion().end;
 const wasPlaying=!!arrangementPlayback&&playing&&$('loop').checked;
 const original=events();if(!original.length){invalidateArrangement();$('arrangeStatus').textContent='El proyecto original está vacío.';return;}
 arrangementPlayback={end,notes:original};arrangeTake=null;$('arrangeSave').disabled=true;
 for(const b of $('arrangeTakes').children)b.setAttribute('aria-pressed','false');
 if(!wasPlaying)play();
 $('arrangeStatus').textContent=wasPlaying?'Original en la próxima vuelta.':'Escuchando el original.';
};
$('arrangeClose').onclick=()=>arrangeDialog.close();
arrangeDialog.addEventListener('close',invalidateArrangement);
arrangeDialog.addEventListener('change',e=>{if(e.target!==$('phraseFile'))invalidateArrangement();});
$('arrangeNew').onclick=()=>{arrangeSeed=(arrangeSeed+1+Math.floor(Math.random()*11))%120;listenTake(0);};
let midiRead=0;
$('phraseFile').onchange=async e=>{
 const request=++midiRead,file=e.target.files[0];if(!file)return;
 invalidateArrangement();
 try{
  if(file.size>8*1024*1024)throw Error('Elegí un MIDI de hasta 8 MB.');
  const parts=readMelodyMidi(await file.arrayBuffer());if(request!==midiRead||!arrangeDialog.open)return;
  importedParts=parts;const source=$('arrangeSource');for(const o of [...source.options])if(o.value.startsWith('file-'))o.remove();
  parts.forEach((p,i)=>source.add(new Option(p.name,'file-'+i)));source.value='file-0';$('arrangeStatus').textContent='Elegí la pista y escuchá un acompañamiento.';
 }catch(err){$('arrangeStatus').textContent=err.message;}
};
arrangeDialog.addEventListener('close',()=>{midiRead++;});
arrangePanel.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>openArrangement(b.dataset.part));
