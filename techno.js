/* Original techno pedal studies. The bass stays in its own channel. */
const technoMoods=[
 {name:'Hipnótico',mode:'menor natural',scale:[0,2,3,5,7,8,10],colors:[[3,7],[3,7,10],[3,5,10],[3,7]]},
 {name:'Melancólico',mode:'menor natural',scale:[0,2,3,5,7,8,10],colors:[[3,7],[3,8],[5,8],[5,10,14]]},
 {name:'Oscuro',mode:'frigio',scale:[0,1,3,5,7,8,10],colors:[[1,5,8],[1,5,7],[1,8,10],[1,5,8]]},
 {name:'Luminoso',mode:'dórico',scale:[0,2,3,5,7,9,10],colors:[[3,7,9],[5,9,12],[2,7,9],[3,7,9]]},
 {name:'Tenso',mode:'frigio',scale:[0,1,3,5,7,8,10],colors:[[1,5,10],[1,7,10],[3,8,10],[1,5,10]]},
 {name:'Eufórico',mode:'mayor',scale:[0,2,4,5,7,9,11],colors:[[4,7,11],[4,9,12],[5,9,12],[4,7,11]]}
];
const technoPresets=[{name:'Pulso',order:[0,1,2,3]},{name:'Ascenso',order:[0,2,1,3]},{name:'Descenso',order:[3,2,1,0]},{name:'Suspensión',order:[0,1,3,2]}];
const technoNames=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
function analyzeTechnoBass(notes){
 const active=notes.filter(n=>!n.muted&&!n.mute&&n.probability!==0&&Number.isInteger(n.pitch)&&n.pitch>=0&&n.pitch<=127);
 if(!active.length)throw Error('El canal no tiene notas de bajo activas.');
 const low=Math.min(...active.map(n=>n.pitch)),weights=new Map();
 active.filter(n=>n.pitch<=low+12).forEach(n=>{let pc=((n.pitch%12)+12)%12;weights.set(pc,(weights.get(pc)||0)+Math.min(4,Math.max(.1,n.len??n.duration??1)));});
 const rank=[...weights].sort((a,b)=>b[1]-a[1]);let total=rank.reduce((s,x)=>s+x[1],0);
 return {pitch:rank[0][0],share:rank[0][1]/total,moving:rank[0][1]/total<.8,count:active.length};
}
function buildTechno(mood,pitch,preset=-1,random=Math.random){
 if(mood===-1)mood=Math.floor(random()*technoMoods.length);
 if(!Number.isInteger(mood)||mood<0||mood>=technoMoods.length||!Number.isInteger(pitch)||pitch<0||pitch>11)throw Error('Color o nota pedal inválida.');
 const spec=technoMoods[mood];let order=preset>=0?technoPresets[preset]?.order:technoPresets[Math.floor(random()*technoPresets.length)].order;
 if(!order)throw Error('Preset inválido.');order=[...order];if(preset<0&&random()<.35)order=order.slice(0,2+Math.floor(random()*2));
 let offset=0,notes=[],guide=[];
 order.forEach((slot,i)=>{const tones=spec.colors[slot].map(interval=>60+pitch+interval);
  tones.forEach(p=>notes.push({pitch:p,start:offset,len:3.875,velocity:82}));
  guide.push({label:`${i+1}. ${tones.map(p=>technoNames[p%12]).join(' · ')}`,tones:tones.map(p=>p%12),start:offset});offset+=4;
 });
 return {mood:spec.name,mode:spec.mode,pitch,notes,guide,length:offset};
}
function technoMelody(idea,random=Math.random){
 const notes=[];idea.guide.forEach((step,i)=>{const tones=step.tones,first=tones[i%tones.length],last=tones[(i+1)%tones.length];
  notes.push({pitch:72+first,start:step.start+.5,len:.5,velocity:80});
  if(random()>.3)notes.push({pitch:72+last,start:step.start+2.5,len:.5,velocity:74});
 });return notes;
}
if(typeof module!=='undefined')module.exports={technoMoods,technoPresets,analyzeTechnoBass,buildTechno,technoMelody};
if(typeof document!=='undefined'){
 const section=document.createElement('section');section.className='library techno-lab';section.innerHTML=`<details><summary><span class="eyebrow">GÉNEROS / LABORATORIO 02</span><h1>Techno · bajo pedal</h1></summary>
 <p>Elegí un bajo de QUINTA o una nota manual. Para leer un clip de Live, abrí QUINTA MIDI dentro de Live y usá «Recibir bajo de».</p>
 <div class="plugg-settings"><label>RECIBIR BAJO DE<select id="technoBass"><option value="manual">Nota manual</option></select></label><label>NOTA PEDAL<select id="technoPitch"></select></label><label>SENSACIÓN<select id="technoMood"></select></label></div>
 <p id="technoInfo" class="hint"></p><div id="technoCards" class="lesson-grid"></div>
 <div class="actions"><button id="technoRandom" class="accent">🎲 Generar variante</button><button id="technoMelody" disabled>Crear guía melódica</button></div>
 <p class="hint">Las sensaciones son propuestas de escucha, no reglas del género. «Cualquiera» varía el carácter pero conserva una nota pedal. Las notas del acorde son puntos de apoyo para la melodía; probá notas de paso cortas y silencios. Los canales creados no reemplazan tu bajo.</p></details>`;document.querySelector('.plugg-lab').after(section);
 const bass=$('technoBass'),pitch=$('technoPitch'),mood=$('technoMood'),cards=$('technoCards'),info=$('technoInfo');
 names.forEach((n,i)=>pitch.add(new Option(n,i)));technoMoods.forEach((m,i)=>mood.add(new Option(m.name,i)));mood.add(new Option('Cualquiera',-1));mood.value='1';
 let latest=null;
 function sources(){const keep=bass.value;bass.innerHTML='<option value="manual">Nota manual</option>';tracks().forEach((t,i)=>{if(t.notes?.length)bass.add(new Option(t.name||`Canal ${i+1}`,i));});bass.value=[...bass.options].some(o=>o.value===keep)?keep:'manual';}
 function sourcePitch(){if(bass.value==='manual')return Number(pitch.value);const t=tracks()[Number(bass.value)];if(!t)throw Error('Elegí un canal de bajo.');const result=analyzeTechnoBass(t.notes);if(result.moving)throw Error('El bajo cambia de nota. Elegí la nota pedal manualmente o separá el tramo en otro canal.');pitch.value=String(result.pitch);return result.pitch;}
 function preview(){sources();try{const p=sourcePitch();info.textContent=`Nota pedal: ${names[p]}. Los acordes irán en un canal aparte, por encima del bajo.`;}catch(e){info.textContent=e.message;}cards.innerHTML='';technoPresets.forEach((preset,i)=>{const card=document.createElement('article');card.className='lesson';card.innerHTML=`<small>${i+1} / 4</small><h3>${preset.name}</h3><p>Cuatro colores sobre el mismo bajo. Escuchá cómo cambia la voz superior.</p>`;const b=document.createElement('button');b.textContent='＋ Crear armonía';b.onclick=()=>create(i);card.append(b);cards.append(card);});}
 function create(preset){try{const idea=buildTechno(Number(mood.value),sourcePitch(),preset);newMelody('Techno · '+idea.mood+' · bajo '+names[idea.pitch],idea.notes);latest=idea;$('technoMelody').disabled=false;info.textContent=`${idea.mood} · ${idea.mode} · apoyos melódicos: ${idea.guide.map(g=>g.label).join(' / ')}`;}catch(e){info.textContent=e.message;}}
 bass.onchange=preview;pitch.onchange=preview;mood.onchange=preview;$('technoRandom').onclick=()=>create(-1);
 $('technoMelody').onclick=()=>{if(latest)newMelody('Techno · guía melódica',technoMelody(latest));};
 const beforeRender=render;render=function(){beforeRender();sources();};preview();
}
