// Standard MIDI files with a metrical timebase. Keep each instrument separate.
function readMelodyMidi(buffer) {
 const data = new DataView(buffer), tracks = [], pending = new Map();
 let pos = 0, limit = data.byteLength;
 function need(n) { if (pos + n > limit) throw Error('El archivo MIDI está incompleto.'); }
 function byte() { need(1); return data.getUint8(pos++); }
 function word() { need(2); pos += 2; return data.getUint16(pos - 2); }
 function size() { need(4); pos += 4; return data.getUint32(pos - 4); }
 function tag() { return String.fromCharCode(byte(),byte(),byte(),byte()); }
 function vlq() {
  let value = 0;
  for (let i=0;i<4;i++) { const b=byte(); value=value*128+(b&127); if(b<128)return value; }
  throw Error('El MIDI contiene un tiempo inválido.');
 }
 if(tag()!=='MThd')throw Error('Elegí un archivo MIDI estándar.');
 const header=size();need(header);
 if(header<6)throw Error('Cabecera MIDI incompleta.');
 const format=word(), count=word(), division=word();
 if(format>1 || !division || division>=32768)throw Error('Usá un MIDI tipo 0 o 1 con tiempo musical.');
 pos=8+header;
 for(let track=0;track<count;track++){
  limit=data.byteLength;
  if(tag()!=='MTrk')throw Error('Pista MIDI inválida.');
  const length=size();need(length);limit=pos+length;
  let tick=0,running=0,name='';
  const channels=new Map();pending.clear();
  function finish(key,at) {
   const queue=pending.get(key);if(!queue?.length)return;
   const note=queue.shift();note.len=Math.max(1,at-note.tick)/division;delete note.tick;
  }
  while(pos<limit){
   tick+=vlq();let status=byte();
   if(status<128){if(!running)throw Error('Evento MIDI incompleto.');pos--;status=running;}
   if(status===255 || status===240 || status===247){
    const type=status===255?byte():-1,bytes=vlq();need(bytes);
    if(type===3)name=new TextDecoder().decode(new Uint8Array(buffer,pos,Math.min(bytes,160)));
    pos+=bytes;running=0;continue;
   }
   if(status>=240)throw Error('Evento MIDI incompatible.');
   running=status;const kind=status>>4,ch=status&15,pitch=byte(),value=kind===12||kind===13?0:byte();
   if(pitch>=128||value>=128)throw Error('Datos MIDI inválidos.');
   if(ch===9)continue;
   const key=ch*128+pitch;
   if(kind===9 && value){
    if(!channels.has(ch))channels.set(ch,[]);
    const note={pitch,start:tick/division,tick,velocity:value};
    channels.get(ch).push(note);
    if(!pending.has(key))pending.set(key,[]);
    pending.get(key).push(note);
   }else if(kind===8||kind===9)finish(key,tick);
  }
  for(const [key,queue] of pending)while(queue.length)finish(key,tick);
  for(const [ch,notes] of channels)tracks.push({name:(name||'Pista '+(track+1))+' · canal '+(ch+1),notes});
 }
 if(!tracks.length)throw Error('El MIDI no contiene notas instrumentales.');
 return tracks;
}
if(typeof module!=='undefined')module.exports=readMelodyMidi;
