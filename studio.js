// Editor state is separate from the musical document. Notes keep object identity during gestures.
let rowHeight=20,topPitch=84,bottomPitch=36,activeTrack=-1,picked=new Set(),previewNotes=true,scaleVisible=false;
const addBeforeTrackFocus=add;
add=function(chord){activeTrack=-1;picked.clear();addBeforeTrackFocus(chord)};
selectChord=function(index){activeTrack=-1;selected=index;picked.clear();render();audition(state.chords[index])};
const editor=document.querySelector('.editor'),baseRender=render,baseEvents=events;
const controls=document.createElement('div');controls.className='studio-controls';controls.innerHTML=`<button id="previewNotes" aria-pressed="true">♫ Escucha: sí</button><button id="scaleNotes" aria-pressed="false">Escala celeste</button><button id="octDown">− Octava</button><button id="octUp">+ Octava</button><label>Altura <input id="zoomY" type="range" min="8" max="36" value="20"></label><label>Tiempo <input id="zoomX" type="range" min="15" max="120" value="55"></label><button id="fitNotes">Ajustar todo</button><button id="expandRoll">⛶ Ampliar</button><span id="selectionCount" role="status"></span>`;document.querySelector('.rollbar').after(controls);
const channels=document.createElement('div');channels.className='channels';channels.innerHTML='<div id="trackList"></div><button id="addTrack">＋ Agregar canal</button>';editor.querySelector('footer').after(channels);
const collapse=document.createElement('button');collapse.textContent='▾';collapse.title='Ocultar tarjetas de la progresión';collapse.setAttribute('aria-expanded','true');editor.querySelector('h2').prepend(collapse);collapse.onclick=()=>{let hidden=$('chords').hidden=!$('chords').hidden;collapse.textContent=hidden?'▸':'▾';collapse.setAttribute('aria-expanded',String(!hidden))};
function tracks(){if(!Array.isArray(state.tracks))state.tracks=[];return state.tracks}
function checkpointNoteEdit(){history.push(JSON.stringify(state));future=[];if(history.length>100)history.shift()}
function entries(){let off=0,a=[];state.chords.forEach((c,i)=>{c.notes.forEach(n=>a.push({n,owner:c,offset:off,track:-1,index:i}));off+=c.duration});tracks().forEach((t,i)=>t.notes.forEach(n=>a.push({n,owner:t,offset:0,track:i})));return a}
function automaticLoopEnd(){
 if(state.audioClips?.length)return Math.max(4,Math.ceil(Math.max(...state.audioClips.map(c=>c.start+c.length))/4)*4,state.chords.reduce((s,c)=>s+c.duration,0));
 if(activeTrack===-1&&state.chords.length)return state.chords.reduce((s,c)=>s+c.duration,0);
 const source=activeTrack>=0&&tracks()[activeTrack]?[tracks()[activeTrack]]:tracks().filter(t=>!t.muted);
 const end=Math.max(0,...source.flatMap(t=>t.notes.map(n=>n.start+n.len)));
 return Math.max(0,Math.ceil((end-1e-8)/.25)*.25);
}
function loopRegion(){const r=state.loopRegion;return r&&Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.start>=0&&r.end>r.start?r:{start:0,end:automaticLoopEnd()}}
function loopBeats(){const r=loopRegion();return r.end-r.start}
function timeline(){return Math.max(loopRegion().end,...(state.audioClips||[]).map(c=>c.start+c.length),state.chords.reduce((s,c)=>s+c.duration,0),...tracks().flatMap(t=>t.notes.map(n=>n.start+n.len)),0)||16}
function listen(n){if(previewNotes&&!n.muted){audio();tone(n.pitch,ctx.currentTime,.32,n.velocity||90)}}
function selectionUI(){let live=new Set(entries().map(e=>e.n));picked=new Set([...picked].filter(n=>live.has(n)));$('selectionCount').textContent=picked.size?`${picked.size} note(s) sélectionnée(s)`.replace('sélectionnée(s)','seleccionadas'):'';document.querySelectorAll('#roll .note').forEach(el=>el.classList.toggle('picked',picked.has(el._entry.n)))}
function deleteChannel(index){
 if(!Number.isInteger(index)||index<0||index>=tracks().length)return;
 checkpoint();
 const removed=tracks().splice(index,1)[0];
 // Keep the same active channel when removing an earlier sibling.
 if(activeTrack===index){activeTrack=Math.min(index,tracks().length-1);picked.clear()}
 else if(activeTrack>index)activeTrack--;
 render();fit();toast(`Canal eliminado: ${removed.name}. Podés deshacer.`);
}
function clearChords(){
 if(!state.chords.length)return;
 checkpoint();state.chords=[];state.chordsMuted=false;selected=0;
 if(activeTrack===-1)picked.clear();
 render();fit();toast('Acordes vaciados. Los otros canales se conservan.');
}
function clearProject(){
 checkpoint();state.chords=[];state.tracks=[];state.chordsMuted=false;
 delete state.loopRegion;
 activeTrack=-1;selected=0;picked.clear();
 render();fit();toast('Proyecto vacío. Deshacer recupera los acordes y canales.');
}
$('clear').textContent='Vaciar todo';
$('clear').title='Borrar todos los acordes y canales. Se puede deshacer.';
$('clear').onclick=clearProject;
const clearAllChannels=document.createElement('button');
clearAllChannels.textContent='Vaciar todo';clearAllChannels.className='channel-delete';
clearAllChannels.onclick=clearProject;channels.append(clearAllChannels);
function channelUI(){
 const box=$('trackList');box.innerHTML='';
 [{name:'Acordes',muted:state.chordsMuted},...tracks()].forEach((t,k)=>{
  const i=k-1,wrap=document.createElement('div'),b=document.createElement('button');
  wrap.className='channel-row';
  b.textContent=t.name||`Canal ${k}`;b.className='channel-select '+(i===activeTrack?'accent':'');
  b.setAttribute('aria-pressed',String(i===activeTrack));
  b.onclick=()=>{activeTrack=i;picked.clear();drawRoll();channelUI()};
  const mute=document.createElement('button');mute.textContent=t.muted?'Activar':'Silenciar';
  mute.setAttribute('aria-label',`${t.muted?'Activar':'Silenciar'} ${t.name}`);
  mute.onclick=()=>{checkpoint();if(i===-1)state.chordsMuted=!state.chordsMuted;else t.muted=!t.muted;render()};
  wrap.append(b,mute);
  if(i>=0){
   const rename=document.createElement('input'),renameButton=document.createElement('button');
   rename.value=t.name;rename.maxLength=40;rename.hidden=true;
   rename.setAttribute('aria-label',`Nombre del canal ${t.name}`);
   renameButton.textContent='Renombrar';
   renameButton.onclick=()=>{rename.hidden=!rename.hidden;if(!rename.hidden)rename.focus()};
   rename.onchange=()=>{checkpoint();t.name=rename.value.trim()||'Melodía';render()};
   wrap.append(renameButton,rename);
  }
  const remove=document.createElement('button');remove.className='channel-delete';
  remove.textContent=i===-1?'Vaciar acordes':'Eliminar';
  remove.setAttribute('aria-label',i===-1?'Vaciar sólo acordes':`Eliminar canal ${t.name}`);
  remove.onclick=()=>i===-1?clearChords():deleteChannel(i);wrap.append(remove);box.append(wrap);
 });
}
render=function(){tracks();if(activeTrack>=tracks().length)activeTrack=-1;ensureRange();baseRender();if(!state.chords.length){$('explain').textContent='Agregá un grado para comenzar una progresión.';$('bass').value=''}channelUI();selectionUI()};
drawRoll=function(){let roll=$('roll');roll.innerHTML='';roll.style.width=52+timeline()*unit+'px';roll.style.height=(topPitch-bottomPitch+1)*rowHeight+'px';roll.style.backgroundSize=`100% ${rowHeight}px`;roll.style.backgroundImage=`repeating-linear-gradient(to bottom,transparent 0,transparent ${rowHeight-1}px,var(--roll-row,#353a34) ${rowHeight-1}px,var(--roll-row,#353a34) ${rowHeight}px)`;let scale=scales[state.mode].map(p=>pc(p+state.key));for(let p=topPitch;p>=bottomPitch;p--){let y=(topPitch-p)*rowHeight,k=document.createElement('div');if(scaleVisible&&scale.includes(pc(p))){let band=document.createElement('div');band.className='scale-band';band.style.cssText=`top:${y}px;height:${rowHeight}px`;roll.append(band)}k.className='key '+([1,3,6,8,10].includes(pc(p))?'black':'')+(scaleVisible&&scale.includes(pc(p))?' scale-key':'');k.style.cssText=`top:${y}px;height:${rowHeight}px;font-size:${Math.min(10,rowHeight-2)}px;padding:1px 4px`;k.textContent=noteName(p);k.onpointerdown=()=>listen({pitch:p});roll.append(k)}for(let step=0;step<=Math.round(timeline()/gridStep());step++){let t=step*gridStep();let l=document.createElement('div');l.className='beatline '+(t%4===0?'bar':t%1===0?'beat':'subdivision');l.style.left=52+t*unit+'px';roll.append(l)}entries().forEach(e=>{let n=e.n;if(n.pitch<bottomPitch||n.pitch>topPitch)return;let el=document.createElement('div');el._entry=e;el.className='note '+(e.track===activeTrack?'editable':'ghost')+(n.muted?' muted':'')+(activeTrack===-1&&e.track===-1&&e.index===selected?' chord-focus':'');el.title=n.muted?'Nota silenciada':'';el.style.cssText=`left:${52+(e.offset+n.start)*unit}px;top:${(topPitch-n.pitch)*rowHeight+1}px;width:${Math.max(5,n.len*unit-2)}px;height:${rowHeight-2}px;font-size:${Math.min(10,rowHeight-3)}px`;el.textContent=noteName(n.pitch);if(e.track===activeTrack){el.onpointerdown=ev=>noteGesture(ev,e,el);el.ondblclick=ev=>{ev.stopPropagation();checkpointNoteEdit();e.owner.notes.splice(e.owner.notes.indexOf(n),1);if(e.track===-1){e.owner.custom=true;selected=e.index}picked.delete(n);render()}}roll.append(el)});let ph=document.createElement('div');ph.id='playhead';ph.hidden=!playing;roll.append(ph);selectionUI()};
function noteGesture(ev,entry,el){$('roll').tabIndex=-1;$('roll').focus?.({preventScroll:true});ev.preventDefault();ev.stopPropagation();let n=entry.n;if(ev.shiftKey){picked.has(n)?picked.delete(n):picked.add(n);selectionUI();listen(n);return}if(!picked.has(n))picked=new Set([n]);selectionUI();listen(n);let group=entries().filter(e=>picked.has(e.n)&&e.track===activeTrack),original=group.map(e=>({...e,pitch:e.n.pitch,start:e.n.start,len:e.n.len})),x=ev.clientX,y=ev.clientY,resize=ev.offsetX>=el.clientWidth-Math.min(7,el.clientWidth*.25),changed=false;el.setPointerCapture(ev.pointerId);el.onpointermove=e=>{let snap=gridStep(),dt=Math.round((e.clientX-x)/unit/snap)*snap,dp=-Math.round((e.clientY-y)/rowHeight);if(!changed&&(!dt&&!dp))return;if(!changed){checkpointNoteEdit();changed=true}if(resize){dt=Math.max(Math.max(...original.map(o=>snap-o.len)),Math.min(dt,...original.map(o=>o.track===-1?o.owner.duration-o.start-o.len:Infinity)));original.forEach(o=>o.n.len=o.len+dt)}else{dp=Math.max(-Math.min(...original.map(o=>o.pitch)),Math.min(dp,127-Math.max(...original.map(o=>o.pitch))));dt=Math.max(-Math.min(...original.map(o=>o.offset+o.start)),Math.min(dt,...original.map(o=>o.track===-1?timeline()-gridStep()-o.offset-o.start:Infinity)));original.forEach(o=>{o.n.pitch=o.pitch+dp;o.n.start=o.start+dt})}document.querySelectorAll('#roll .note').forEach(node=>{let a=node._entry;if(picked.has(a.n)){node.style.left=52+(a.offset+a.n.start)*unit+'px';node.style.top=(topPitch-a.n.pitch)*rowHeight+1+'px';node.style.width=a.n.len*unit-2+'px';node.textContent=noteName(a.n.pitch)}})};el.onpointerup=el.onpointercancel=()=>{el.onpointermove=null;if(changed){if(!resize)rehomeChordNotes(group);group.forEach(e=>{if(e.track===-1)e.owner.custom=true});ensureRange();render()}}}
$('roll').onpointerdown=e=>{if(e.target!==$('roll'))return;$('roll').tabIndex=-1;$('roll').focus?.({preventScroll:true});e.preventDefault();let roll=$('roll'),r=roll.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,initial=e.shiftKey?new Set(picked):new Set(),box=document.createElement('div');box.className='marquee';roll.append(box);roll.setPointerCapture(e.pointerId);if(!e.shiftKey)picked.clear();selectionUI();roll.onpointermove=ev=>{let b=roll.getBoundingClientRect(),xx=ev.clientX-b.left,yy=ev.clientY-b.top,left=Math.min(x,xx),top=Math.min(y,yy),right=Math.max(x,xx),bottom=Math.max(y,yy);box.style.cssText=`left:${left}px;top:${top}px;width:${right-left}px;height:${bottom-top}px`;picked=new Set(initial);entries().filter(a=>a.track===activeTrack).forEach(a=>{let nx=52+(a.offset+a.n.start)*unit,ny=(topPitch-a.n.pitch)*rowHeight;if(nx<right&&nx+a.n.len*unit>left&&ny<bottom&&ny+rowHeight>top)picked.add(a.n)});selectionUI()};roll.onpointerup=roll.onpointercancel=()=>{box.remove();roll.onpointermove=null}};
$('roll').ondblclick=e=>{if(e.target!==$('roll'))return;let r=$('roll').getBoundingClientRect(),snap=gridStep(),t=Math.floor((e.clientX-r.left-52)/unit/snap)*snap,p=topPitch-Math.floor((e.clientY-r.top)/rowHeight);if(t<0||p<0||p>127)return;let owner,offset=0;if(activeTrack===-1){for(let c of state.chords){if(t<offset+c.duration){owner=c;selected=state.chords.indexOf(c);break}offset+=c.duration}}else owner=tracks()[activeTrack];if(!owner)return toast('Agregá un acorde o un canal para dibujar.');checkpointNoteEdit();let n={pitch:p,start:t-offset,len:activeTrack===-1?Math.min(snap,owner.duration-(t-offset)):snap,velocity:90};owner.notes.push(n);if(activeTrack===-1)owner.custom=true;picked=new Set([n]);listen(n);render()};
function ensureRange(){topPitch=127;bottomPitch=0}
// Chord notes use local times. Move them to the chord containing their new onset.
function rehomeChordNotes(group){
 const bounds=[];let end=0;
 for(const chord of state.chords){bounds.push({chord,start:end,end:end+chord.duration});end+=chord.duration}
 for(const e of group){if(e.track!==-1)continue;
  const time=e.offset+e.n.start;
  const dest=bounds.find(b=>time>=b.start&&time<b.end);
  if(!dest)continue;
  if(dest.chord!==e.owner){const i=e.owner.notes.indexOf(e.n);if(i>=0)e.owner.notes.splice(i,1);dest.chord.notes.push(e.n);e.owner.custom=true}
  e.n.start=time-dest.start;dest.chord.custom=true;
 }
}
function moveSelectedNotes(delta){
 const group=entries().filter(e=>e.track===activeTrack&&picked.has(e.n));if(!group.length)return;
 const dt=Math.max(-Math.min(...group.map(e=>e.offset+e.n.start)),Math.min(delta,...group.map(e=>e.track===-1?timeline()-gridStep()-e.offset-e.n.start:Infinity)));
 if(!dt)return;
 checkpointNoteEdit();group.forEach(e=>e.n.start+=dt);rehomeChordNotes(group);ensureRange();render();
}
function transposeSelection(delta){let ns=[...picked];if(!ns.length)return toast('Seleccioná notas arrastrando sobre el fondo.');if(ns.some(n=>n.pitch+delta<0||n.pitch+delta>127))return toast('Límite MIDI: 0–127.');checkpointNoteEdit();ns.forEach(n=>n.pitch+=delta);entries().filter(e=>picked.has(e.n)&&e.track===-1).forEach(e=>e.owner.custom=true);ensureRange();render();listen(ns[0])}
$('octDown').onclick=()=>transposeSelection(-12);$('octUp').onclick=()=>transposeSelection(12);document.addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)||!picked.size)return;if(e.key==='0'){e.preventDefault();checkpointNoteEdit();entries().filter(a=>picked.has(a.n)&&a.track===activeTrack).forEach(a=>a.n.muted=!a.n.muted);render();return}if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();moveSelectedNotes((e.key==='ArrowRight'?1:-1)*gridStep()*(e.shiftKey?4:1));return}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();transposeSelection((e.key==='ArrowUp'?1:-1)*(e.shiftKey?12:1))}if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();checkpointNoteEdit();entries().filter(a=>picked.has(a.n)).forEach(a=>a.owner.notes.splice(a.owner.notes.indexOf(a.n),1));picked.clear();render()}});
$('previewNotes').onclick=()=>{previewNotes=!previewNotes;$('previewNotes').textContent='♫ Escucha: '+(previewNotes?'sí':'no');$('previewNotes').setAttribute('aria-pressed',previewNotes)};$('scaleNotes').onclick=()=>{scaleVisible=!scaleVisible;$('scaleNotes').setAttribute('aria-pressed',scaleVisible);drawRoll()};$('zoomY').oninput=e=>{rowHeight=+e.target.value;drawRoll()};$('zoomX').oninput=e=>{unit=+e.target.value;drawRoll()};
function fit(){let ps=entries().map(e=>e.n.pitch),hi=ps.length?Math.min(127,Math.max(...ps)+3):84,lo=ps.length?Math.max(0,Math.min(...ps)-3):48;ensureRange();rowHeight=Math.max(8,Math.min(36,($('rollwrap').clientHeight-2)/(hi-lo+1)));unit=Math.max(1,($('rollwrap').clientWidth-54)/timeline());$('zoomY').value=rowHeight;$('zoomX').value=unit;drawRoll();$('rollwrap').scrollTop=(127-hi)*rowHeight;$('rollwrap').scrollLeft=0}
$('fitNotes').textContent='Centrar';$('fitNotes').onclick=fit;$('expandRoll').onclick=()=>{editor.classList.toggle('expanded');$('expandRoll').textContent=editor.classList.contains('expanded')?'↙ Volver':'⛶ Ampliar';requestAnimationFrame(fit)};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&editor.classList.contains('expanded'))$('expandRoll').click()});
let pitchWheelGate=0,pitchWheelBlocked=false,pitchWheelUnlocked=false,lastPitchWheel=0;
$('rollwrap').addEventListener('wheel',e=>{
 if(e.ctrlKey)return;
 const wrap=$('rollwrap');
 if(!e.deltaY){if(e.deltaX){e.preventDefault();wrap.scrollLeft+=e.deltaX}return}
 e.preventDefault();
 const notes=entries().filter(item=>item.track===activeTrack).map(item=>item.n.pitch);
 if(!notes.length){wrap.scrollTop+=e.deltaY;return}
 const hi=Math.max(...notes),lo=Math.min(...notes),margin=3;
 let upper=Math.max(0,(127-Math.min(127,hi+margin))*rowHeight);
 let lower=Math.max(0,(127-Math.max(0,lo-margin)+1)*rowHeight-wrap.clientHeight);
 if(upper>lower)upper=lower=(upper+lower)/2;
 const direction=Math.sign(e.deltaY),now=Date.now();
 if(direction!==pitchWheelGate){pitchWheelGate=direction;pitchWheelBlocked=false;pitchWheelUnlocked=false}
 else if(pitchWheelBlocked&&now-lastPitchWheel>350)pitchWheelUnlocked=true;
 lastPitchWheel=now;
 if(pitchWheelUnlocked){wrap.scrollTop+=e.deltaY;return}
 const boundary=direction<0?upper:lower,desired=wrap.scrollTop+e.deltaY;
 if(direction<0?desired>boundary:desired<boundary){wrap.scrollTop=desired;return}
 wrap.scrollTop=boundary;pitchWheelBlocked=true;
},{passive:false});
$('addTrack').onclick=()=>{checkpoint();tracks().push({name:`Melodía ${tracks().length+1}`,notes:[],muted:false});activeTrack=tracks().length-1;picked.clear();render();toast('Doble clic en el piano roll para dibujar notas.')};
events=function(){return [...(state.chordsMuted?[]:baseEvents().filter(n=>!n.muted)),...tracks().filter(t=>!t.muted).flatMap(t=>t.notes.filter(n=>!n.muted).map(n=>({...n})))];};
const originalPlay=play;play=function(){if(!state.chords.length&&!tracks().some(t=>t.notes.length))return;originalPlay();if(!playing){audio();playing=true;$('play').textContent='■ Detener';started=ctx.currentTime+.06;events().forEach(n=>tone(n.pitch,started+n.start*60/state.tempo,n.len*60/state.tempo,n.velocity,n.instrument));function tick(){if(ctx.currentTime-started>=totalTime){stop();if($('loop').checked)play();return}let p=$('playhead');p.hidden=false;p.style.left=52+Math.max(0,ctx.currentTime-started)*state.tempo/60*unit+'px';raf=requestAnimationFrame(tick)}raf=requestAnimationFrame(tick)}totalTime=timeline()*60/state.tempo};
$('roll').tabIndex=0;$('roll').setAttribute('aria-label','Editor de notas. Shift y flechas cambian octavas.');
$('roll').addEventListener('pointerdown',()=>{$('roll').focus?.({preventScroll:true})},true);
// MIDI type 1 preserves independent channels when dragged into a DAW.
midi=function(){const be=(n,size)=>Array.from({length:size},(_,i)=>(n>>((size-i-1)*8))&255),str=s=>[...s].map(c=>c.charCodeAt(0)),vl=n=>{let a=[n&127];while(n>>=7)a.unshift((n&127)|128);return a},chunk=data=>[...str('MTrk'),...be(data.length,4),...data];let tempo=[0,255,81,3,...be(Math.round(60000000/state.tempo),3),0,255,47,0],groups=[{name:'Acordes',notes:state.chordsMuted?[]:baseEvents().filter(n=>!n.muted)},...tracks().map((t,i)=>({name:'Canal '+(i+1),notes:t.muted?[]:t.notes.filter(n=>!n.muted)}))];let chunks=[chunk(tempo),...groups.map((g,i)=>{let ev=[],channel=i%15; if(channel>=9)channel++;g.notes.forEach(n=>{ev.push({t:Math.round(n.start*480),b:[144+channel,n.pitch,Math.max(1,Math.min(127,Math.round(n.velocity||90)))]},{t:Math.round((n.start+n.len)*480),b:[128+channel,n.pitch,0]})});ev.sort((a,b)=>a.t-b.t||a.b[0]-b.b[0]);let name=str(g.name),data=[0,255,3,...vl(name.length),...name],last=0;ev.forEach(e=>{data.push(...vl(e.t-last),...e.b);last=e.t});data.push(0,255,47,0);return chunk(data)})];return new Uint8Array([...str('MThd'),0,0,0,6,0,1,...be(chunks.length,2),1,224,...chunks.flat()])};
const css=document.createElement('link');css.rel='stylesheet';css.href='studio.css';document.head.append(css);css.onload=fit;
const lessons=[
['Melodía','Un motivo que se recuerda','Empezá con tres o cuatro notas y un ritmo reconocible. Repetí el motivo antes de transformarlo: el oyente necesita identificar qué está cambiando.','Dibujá un motivo de un compás en un canal. Seleccionalo y repetilo con el botón. En la segunda aparición cambiá sólo la última nota.','repeat','Repetir selección'],
['Melodía','Pregunta y respuesta','Una frase puede dejar expectativa y otra cerrarla. No hace falta que ambas tengan igual número de notas: los silencios también forman parte de la respuesta.','Repetí un motivo y llevá la última nota de la respuesta a una nota del acorde que suena debajo. Compará terminaciones en tónica y tercera.','repeat','Crear repetición'],
['Melodía','Notas de apoyo y notas de paso','Una nota del acorde en un punto acentuado suele dar claridad. Una nota de paso conecta dos apoyos por grado conjunto. El contexto, la duración y la resolución importan más que una lista de notas permitidas.','Generá una guía de terceras y quintas. Agregá notas cortas entre ellas y escuchá qué tensiones resuelven.','guide','Crear guía melódica'],
['Melodía','Contorno y registro','Reservar una nota aguda para un momento importante puede ayudar a distinguirlo. Si todo está en el extremo del registro, ese contraste se pierde.','Seleccioná un motivo y subilo una octava. Escuchá si mejora la energía o si se vuelve demasiado agudo para cantar.','octave','Subir selección una octava'],
['Ritmo','Mismo motivo, otra entrada','Una anticipación mueve una entrada antes del pulso esperado. Desplazar una figura medio tiempo cambia cómo se relaciona con el groove, aunque las alturas sean iguales.','Seleccioná notas de un canal y desplazalas medio tiempo. Compará con Deshacer.','shift','Desplazar +½ tiempo'],
['Ritmo','Densidad y espacio','Una sección cargada puede contrastar con otra de notas largas. El silencio deja respirar a la voz y permite que una frase tenga contorno.','Duplicá tu canal y alargá las notas seleccionadas. Después silenciá alternativamente las versiones. Cuidá que no se superpongan sin intención.','stretch','Alargar selección ×2'],
['Armonía','Inversiones con propósito','Una inversión cambia la nota más grave del acorde. Una disposición abierta cambia la distancia entre voces; son decisiones diferentes. El bajo influye mucho en la dirección percibida.','Elegí un acorde y probá sus inversiones. Luego aplicá conducción suave y escuchá el bajo además de la voz superior.','voice','Aplicar conducción suave'],
['Armonía','Dominante secundaria: apuntar a un destino','V/x hace sentir por un momento al acorde x como centro. Su tercera actúa como sensible del destino. En armonía tonal se aplica a destinos mayores o menores; un acorde disminuido no suele ser un centro estable.','Seleccioná un acorde mayor o menor y anteponé su dominante. Escuchá especialmente la resolución de la tercera de esa dominante.','dominant','Preparar acorde seleccionado'],
['Armonía','El quinto mayor en menor','En menor, elevar el séptimo grado permite una sensible a un semitono de la tónica. Así el v menor puede convertirse en V mayor o V7 y fortalecer la llegada a i.','Seleccioná la tónica menor y usá Preparar: aparece su dominante. La nota ajena a la menor natural es parte de la función, no un error.','dominant','Preparar llegada a la tónica seleccionada'],
['Armonía','Préstamo modal','Tomar un acorde del modo paralelo conserva la tónica pero cambia el color. No equivale necesariamente a cambiar de tonalidad. La melodía debe escucharse contra el nuevo acorde.','Probá el iv menor en una tonalidad mayor mediante Préstamo modal. Compará con el IV mayor y revisá si la melodía sostiene la tercera que cambió.','scale','Ver escala de referencia'],
['Armonía','Séptimas, novenas y espacio','Las extensiones agregan color, pero acumular notas en el grave puede restar definición. No toda extensión necesita sonar en todas las voces.','Seleccioná un acorde, agregá una novena y abrí sus voces. Compará el balance con el bajo y la melodía antes de agregar otra tensión.','open','Abrir acorde seleccionado'],
['Armonía','Pedal y tensión','Una nota sostenida puede unir varios acordes mientras cambia su función respecto de ellos. El pedal no tiene por qué pertenecer a todos los acordes: la fricción debe ser intencional.','Probá Bajo pedal en el inspector. Si la tensión tapa el movimiento, reducí la duración del pedal o cambiá su registro.','pedal','Probar bajo pedal'],
['Arreglo','Arpegio que deja lugar a la voz','Arpegiar reparte las notas de un acorde en el tiempo. La velocidad del patrón y su registro determinan cuánto espacio le queda a una melodía principal.','Creá un canal de arpegio basado en tus notas reales. Podés borrar pasos, cambiar octavas y silenciarlo sin alterar los acordes.','arp','Crear canal de arpegio'],
['Arreglo','Verso y coro: parentesco y contraste','Los análisis de la obra de Max Martin describen reutilización de ideas entre secciones. Eso no significa que todo verso y coro deban ser idénticos: registro, ritmo, armonía y producción pueden cambiar la percepción.','Duplicá un canal melódico. Conservá su ritmo y probá otro registro; alterná el mute de cada versión. Este ejercicio es una propuesta de QUINTA, no un método certificado por Max Martin.','copy','Duplicar canal activo'],
['Arreglo','Una novedad por repetición','Una repetición literal ayuda a reconocer; una variación puede renovar la atención. Probar un solo cambio permite escuchar qué aporta. No hay una cantidad universal de repeticiones que garantice un hit.','Guardá A, hacé una modificación y alterná A/B. Evaluá si podés recordar y cantar la frase después de dejar de escuchar.','snapshot','Guardar versión A'],
['Producción','Prosodia: música y palabras','En una voz cantada, los acentos musicales interactúan con los de las palabras. Una melodía instrumental atractiva puede necesitar ajustes para que el texto se entienda con naturalidad.','Cantá una frase sobre el motivo sin mirar el piano roll. Anotá dónde necesitás respirar y acortá notas para dejar esos espacios.','preview','Activar escucha de notas'],
['Producción','La escala es un mapa','El celeste muestra pertenencia a la escala elegida, no calidad musical. Una nota de escala puede rozar el acorde; una cromática puede funcionar como aproximación si tiene dirección.','Activá la guía, agregá una aproximación a un semitono de una nota objetivo y resolvela enseguida. Juzgá el movimiento completo.','scale','Activar guía celeste'],
['Producción','Comparar a igual contexto','Escuchar un voicing aislado y dentro del loop son pruebas distintas. El contexto cambia el peso del bajo, las tensiones y la sensación de cierre.','Guardá una versión antes de editar. Compará usando el mismo tempo, sonido y patrón para concentrarte en la decisión musical.','snapshot','Guardar referencia A']
];
const library=document.createElement('section');library.className='library';library.innerHTML='<header><div><span class="eyebrow">APRENDER → PROBAR → ESCUCHAR</span><h1>Cuaderno del productor</h1></div></header><p class="hint">Ejercicios originales para tu proyecto. Las acciones se pueden deshacer; los canales generados se agregan sin reemplazar los existentes. No existe una fórmula que garantice hits.</p><div class="library-tools"><input id="lessonSearch" placeholder="Buscar: melodía, dominante, ritmo…" aria-label="Buscar técnicas"><select id="lessonCategory"><option>Todas</option><option>Melodía</option><option>Ritmo</option><option>Armonía</option><option>Arreglo</option><option>Producción</option></select></div><div id="lessonGrid" class="lesson-grid"></div><p class="hint">Lecturas: <a href="https://openmusictheory.github.io/appliedChords.html" target="_blank" rel="noopener">Open Music Theory · acordes aplicados</a> · <a href="https://viva.pressbooks.pub/openmusictheory/" target="_blank" rel="noopener">Open Music Theory · manual abierto</a> · <a href="https://www.musicbusinessworldwide.com/how-max-martins-songwriting-techniques-are-used-to-write-hit-after-hit-after-hit/" target="_blank" rel="noopener">Análisis de técnicas de Max Martin · MBW</a> · <a href="https://www.polarmusicprize.org/laureates/max-martin/" target="_blank" rel="noopener">Polar Music Prize · Max Martin</a>. Las lecturas sobre Max Martin son referencias y análisis, no reglas universales. Consulta: noviembre de 2026.</p>';document.querySelector('.bottom').after(library);
function showLessons(){let q=$('lessonSearch').value.toLocaleLowerCase('es'),cat=$('lessonCategory').value;$('lessonGrid').innerHTML='';lessons.filter(l=>(cat==='Todas'||l[0]===cat)&&l.join(' ').toLocaleLowerCase('es').includes(q)).forEach(l=>{let article=document.createElement('article');article.className='lesson';article.innerHTML=`<small>${esc(l[0])}</small><h3>${esc(l[1])}</h3><p>${esc(l[2])}</p><p><strong>En tu proyecto.</strong> ${esc(l[3])}</p>`;let b=document.createElement('button');b.textContent=l[5];b.onclick=()=>exercise(l[4]);article.append(b);$('lessonGrid').append(article)})}
function newMelody(name,notes){checkpoint();tracks().push({name,notes,muted:false});activeTrack=tracks().length-1;picked.clear();render();fit();toast('Canal agregado: '+name)}
function exercise(action){let ns=[...picked],off=0;if(action==='scale'){scaleVisible=true;$('scaleNotes').setAttribute('aria-pressed','true');drawRoll();return}if(action==='preview'){previewNotes=true;$('previewNotes').textContent='♫ Escucha: sí';$('previewNotes').setAttribute('aria-pressed','true');return}if(action==='snapshot')return $('snapshot').click();if(action==='octave')return transposeSelection(12);if(action==='open')return $('openvoicing').click();if(action==='voice'||action==='pedal'){$('movement').value=action==='voice'?'Suave':'Bajo pedal';return $('voice').click()}if(action==='dominant'){let c=state.chords[selected];if(!c)return toast('Elegí un acorde de destino.');let intervals=qualities[c.q];if(!intervals.includes(7))return toast('Elegí un destino mayor o menor con quinta justa.');$('prepare').value='dom';return $('insert').click()}if(action==='copy'){if(activeTrack<0)return toast('Elegí un canal melódico.');return newMelody(tracks()[activeTrack].name+' · variante',structuredClone(tracks()[activeTrack].notes))}if(action==='arp'||action==='guide'){let notes=[];state.chords.forEach(c=>{let sorted=[...c.notes].sort((a,b)=>a.pitch-b.pitch);if(sorted.length){if(action==='arp'){for(let t=0,k=0;t<c.duration;t+=.5,k++)notes.push({pitch:sorted[k%sorted.length].pitch,start:off+t,len:Math.min(.4,c.duration-t),velocity:78})}else [1,2].forEach((v,i)=>notes.push({pitch:Math.min(127,sorted[Math.min(v,sorted.length-1)].pitch+12),start:off+i*c.duration/2,len:c.duration/2,velocity:85}))}off+=c.duration});if(!notes.length)return toast('Agregá acordes primero.');return newMelody(action==='arp'?'Arpegio de acordes':'Guía de voces superiores',notes)}if(!ns.length||activeTrack<0)return toast('Seleccioná notas de un canal melódico.');checkpoint();let track=tracks()[activeTrack];if(action==='repeat'){let start=Math.min(...ns.map(n=>n.start)),end=Math.max(...ns.map(n=>n.start+n.len)),span=Math.ceil((end-start)/4)*4;track.notes.push(...ns.map(n=>({...n,start:n.start+span})))}if(action==='shift')ns.forEach(n=>n.start+=.5);if(action==='stretch')ns.forEach(n=>n.len*=2);render();fit()}
$('lessonSearch').oninput=showLessons;$('lessonCategory').onchange=showLessons;showLessons();render();fit();
const pluggScript=document.createElement('script');pluggScript.src='plugg.js';document.body.append(pluggScript);
pluggScript.onload=()=>{const technoScript=document.createElement('script');technoScript.src='techno.js';document.body.append(technoScript)};
const transportScript=document.createElement('script');transportScript.src='transport.js';document.body.append(transportScript);
transportScript.onload=()=>{const loopScript=document.createElement('script');loopScript.src='loop-editor.js';document.body.append(loopScript)};
const harmonyScript=document.createElement('script');harmonyScript.src='harmony.js';harmonyScript.onload=()=>{const sessionScript=document.createElement('script');sessionScript.src='session.js';document.body.append(sessionScript)};document.body.append(harmonyScript);
const pluggStyle=document.createElement('style');pluggStyle.textContent='.plugg-settings{display:flex;flex-wrap:wrap;gap:18px;padding:22px 0;align-items:end}.plugg-settings label{min-width:140px}.plugg-settings input{display:block;width:150px;accent-color:#a1e5ff}.plugg-settings output{color:#a1e5ff}.plugg-lab summary{cursor:pointer}.plugg-lab>details>summary h1{display:inline-block;margin-left:12px}.plugg-lab>details>.lesson{margin-top:20px}.plugg-lab a{color:#a1e5ff}.plugg-lab .lesson-grid{margin:20px 0}';document.head.append(pluggStyle);
// Random four-bar progression: filter complete templates by the actual diatonic triads.
const randomProgressionTemplates=[[0,4,5,3],[0,5,3,4],[5,3,0,4],[0,3,5,4],[0,2,3,4],[5,4,3,0],[0,5,2,6],[0,6,5,6],[5,6,0,0],[0,3,4,0],[0,1,4,0],[0,5,1,4]];
let lastRandomProgression=null;
let randomChordCount=4;
const randomChordCountButton=document.createElement('button');randomChordCountButton.id='randomChordCount';randomChordCountButton.type='button';randomChordCountButton.title='Cantidad de acordes de la progresión aleatoria';
function paintRandomChordCount(){randomChordCountButton.textContent=`${randomChordCount} acordes`;randomChordCountButton.setAttribute('aria-label',`Progresión aleatoria de ${randomChordCount} acordes`)}
randomChordCountButton.onclick=()=>{randomChordCount=randomChordCount===4?2:randomChordCount+1;paintRandomChordCount()};paintRandomChordCount();$('randomProgression').after(randomChordCountButton);
function generateRandomProgression(templates=randomProgressionTemplates){
 const candidates=templates.map(template=>{const degrees=template.slice(0,randomChordCount);return {degrees,chords:degrees.map(d=>degree(d,state.mode))}}).filter(x=>x.degrees.length===randomChordCount&&x.chords.every(c=>c.q==='Mayor'||c.q==='Menor'));
 const available=candidates.filter(x=>x.degrees.join(',')!==lastRandomProgression);
 if(!available.length){toast('No hay otra plantilla compatible con esta escala.');return false}
 const choice=available[Math.floor(Math.random()*available.length)],durations=randomChordCount===2?[8,8]:randomChordCount===3?[4,4,8]:[4,4,4,4],chords=choice.chords.map((c,i)=>{const chord=materialize(c);chord.duration=durations[i];chord.notes.forEach(note=>{note.len=durations[i]});return chord});
 stop();checkpoint();state.chords=chords;state.loopRegion={start:0,end:16};activeTrack=-1;selected=0;picked.clear();lastRandomProgression=choice.degrees.join(',');render();fit();return true;
}
$('randomProgression').onclick=()=>generateRandomProgression();
