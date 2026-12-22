const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=path.join(__dirname,'ableton','QUINTA MIDI'),Q=require(path.join(dir,'quinta-engine.js'));
let count=0;
function test(name,fn){fn();count++;console.log('OK '+name);}
test('all scales, roots and extensions produce valid diatonic notes',()=>{
 for(let root=0;root<12;root++)for(let mode=0;mode<Q.scales.length;mode++)for(let complexity=0;complexity<3;complexity++){
  const s={...Q.initial(),root,mode,complexity};s.chords=Array.from({length:7},(_,i)=>Q.chord(s,i));Q.validate(s);
  for(const n of Q.flatten(s))assert(Q.scales[mode].includes(Q.mod(n.pitch-root,12)));
 }
});
test('pedal presets keep the bass center and every upper note inside the mood palette',()=>{
 for(let pitch=0;pitch<12;pitch++)for(let mood=0;mood<Q.pedalMoods.length;mood++)for(let preset=0;preset<4;preset++){
  const s=Q.initial();s.root=pitch;Q.pedalGenerate(s,mood,preset);Q.validate(s);
  assert.equal(s.pedal.pitch,pitch);assert.equal(s.chords.length,4);
  for(const n of Q.flatten(s))assert(Q.scales[s.mode].includes(Q.mod(n.pitch-pitch,12)));
  Q.pedalMelody(s,()=>1);Q.validate(s);assert(s.melody.length>0);
 }
});
test('pedal playback starts at the selected Live clip position',()=>{
 const s=Q.initial(),events=[];s.root=7;Q.pedalGenerate(s,1,0);s.pedal.anchor=8;
 const scheduler=new Q.Scheduler((pitch,velocity)=>events.push([pitch,velocity]));scheduler.tick(s,0,true);assert.equal(events.length,0);
 scheduler.tick(s,8,true);assert(events.some(x=>x[1]>0));scheduler.flush();
});
test('pedal generator obeys the count selected inside the techno panel',()=>{
 for(const count of [2,4])for(const preset of [-1,0,1,2,3]){const s=Q.initial();Q.pedalGenerate(s,1,preset,()=>0.1,count);assert.equal(s.chords.length,count);assert.equal(s.count,count);}
});
test('bass detection ignores muted and zero-probability notes and identifies moving bass',()=>{
 const fixed=Q.analyzeBass([{pitch:43,duration:1,mute:0},{pitch:55,duration:1,mute:0},{pitch:44,duration:4,mute:1},{pitch:42,duration:4,mute:0,probability:0}]);
 assert.equal(fixed.pitch,7);assert.equal(fixed.moving,false);
 const moving=Q.analyzeBass([{pitch:43,duration:1},{pitch:45,duration:1}]);assert.equal(moving.moving,true);
});
test('generations preserve locked and hand-edited material, including beyond count',()=>{
 const s=Q.initial();s.chords[1].locked=true;s.chords[3].edited=true;s.chords[3].notes[0].pitch=39;s.count=2;
 const locked=Q.clone(s.chords[1]),manual=Q.clone(s.chords[3]);
 for(let i=0;i<100;i++){Q.generate(s);assert.deepEqual(s.chords[1],locked);assert.deepEqual(s.chords[3],manual);Q.validate(s);}
});
test('voice leading keeps pitch classes and stays in chosen register',()=>{
 for(let register=-1;register<=1;register++){
  const s=Q.initial();s.register=register;const classes=s.chords.map(c=>c.notes.map(n=>n.pitch%12).sort());Q.voicelead(s);
  s.chords.forEach((c,i)=>{assert.deepEqual(c.notes.map(n=>n.pitch%12).sort(),classes[i]);for(const n of c.notes)assert(n.pitch>=36+register*12&&n.pitch<=84+register*12);});
 }
});
test('history is bounded, restores exact manual edits and rejects corrupt state atomically',()=>{
 const m=new Q.Model(),before=Q.clone(m.state);m.commit(s=>{s.chords[0].notes[0].pitch=53;s.chords[0].edited=true;});const edited=Q.clone(m.state);
 m.undo();assert.deepEqual(m.state,before);m.redo();assert.deepEqual(m.state,edited);
 assert.throws(()=>m.commit(s=>s.chords[0].notes[0].pitch=999));assert.deepEqual(m.state,edited);
 for(let i=0;i<100;i++)m.commit(s=>s.root=(s.root+1)%12);assert.equal(m.past.length,64);
 assert.throws(()=>new Q.Model({...before,version:2}));
});
test('playback sends balanced notes on stop, mute, seeks and loop wrap',()=>{
 const s=Q.initial(),events=[],scheduler=new Q.Scheduler((p,v)=>events.push([p,v]));
 scheduler.tick(s,0,true);assert.equal(events.filter(e=>e[1]>0).length,4);
 scheduler.tick(s,0.1,true);assert.equal(events.length,4);
 scheduler.tick(s,0.2,false);assert.equal(events.filter(e=>e[1]===0).length,4);
 scheduler.tick(s,8,true);scheduler.tick(s,0,true);scheduler.tick(s,16,true);s.enabled=false;scheduler.tick(s,16.1,true);
 const active={};for(const [p,v] of events){if(v){assert(!active[p],'duplicate note-on');active[p]=true;}else{assert(active[p],'unmatched note-off');delete active[p];}}assert.deepEqual(active,{});
});
test('identical adjacent pitches retrigger and overlapping pitches do not duplicate note-ons',()=>{
 const s=Q.initial();s.chords=[Q.chord(s,0),Q.chord(s,0)];s.chords[0].notes.push(Q.clone(s.chords[0].notes[0]));
 const events=[],scheduler=new Q.Scheduler((p,v)=>events.push([p,v]));scheduler.tick(s,0,true);assert.equal(events.length,4);
 scheduler.tick(s,3.8,true);scheduler.tick(s,4,true);scheduler.flush();assert.equal(events.filter(e=>e[1]>0).length,12); // seek flush at 3.8, then adjacent chord
});
function deviceHarness(options={}){
 const output=[],calls=[],slots=[null,{existing:true}],dictionary={};let counter=0;
 class LiveAPI{
  constructor(callback,p){this.callback=callback;this.path=p;this.id=options.bassData&&p==='live_set tracks 0'?10:options.bassData&&p==='live_set tracks 1'?11:options.bassData&&p==='live_set tracks 0 clip_slots 0 clip'?40:++counter;this.type=p==='this_device'?'Device':p.includes('canonical_parent')?'Track':'Object';}
  get path(){return this._path;}set path(p){this._path=p;if(p.endsWith('canonical_parent'))this.type='Track';}
  getcount(k){if(options.bassData&&k==='tracks')return 2;if(options.bassData&&k==='clip_slots'&&this.path==='live_set tracks 0')return 1;if(k==='clip_slots')return slots.length;throw Error(k);}
  get(k){if(k==='is_playing')return [0];if(options.bassData){if(k==='has_midi_input')return [1];if(k==='name')return [this.path==='live_set tracks 0'?'Bass':'G loop'];if(k==='arrangement_clips')return [];if(k==='playing_slot_index')return [0];if(k==='current_song_time'||k==='start_time')return [0];if(k==='is_midi_clip')return [1];if(k==='loop_start')return [0];if(k==='loop_end')return [16];if(k==='has_clip'&&this.path==='live_set tracks 0 clip_slots 0')return [1];}
   if(k==='has_clip')return [slots[Number(this.path.match(/clip_slots (\d+)/)[1])]?1:0];throw Error(k);}
  set(k,v){calls.push(['set',this.path,k,v]);}
  call(k,...args){calls.push([k,this.path,...args]);const i=Number(this.path.match(/clip_slots (\d+)/)?.[1]||0);if(k==='get_notes_extended'&&options.bassData)return JSON.stringify({notes:options.bassData});if(k==='create_clip'){assert.equal(slots[i],null);slots[i]={created:true};return null;}if(k==='delete_clip'){slots[i]=null;return;}if(k==='add_new_notes'){if(options.failNotes)throw Error('simulated API failure');const notes=JSON.parse(dictionary.payload).notes;return notes.map((_,j)=>j+1);}throw Error(k);}
 }
 class Dict{setparse(k,v){dictionary[k]=v;}get(k){return k;}clear(){}}
 class Task{constructor(fn){this.fn=fn;this.scheduled=false;}schedule(){this.scheduled=true;}cancel(){this.scheduled=false;}execute(){this.fn();}}
 const sandbox={JSON,Math,Date,LiveAPI,Dict,Task,include(name){vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),context);},arrayfromargs:a=>Array.from(a),outlet:(...args)=>output.push(args),notifyclients:()=>{},embedmessage:()=>{},post:()=>{}};
 const context=vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(dir,'quinta-device.js'),'utf8'),context);return {context,output,calls,slots};
}
test('device edits, undo, serialization and independent instances',()=>{
 const {context:a}=deviceHarness(),{context:b}=deviceHarness();a.init();a.command('root',2);assert.equal(a.model.state.root,2);assert.equal(b.model.state.root,0);
 a.command('undo');assert.equal(a.model.state.root,0);a.command('redo');assert.equal(a.model.state.root,2);
 b.setvalueof(a.getvalueof());assert.equal(b.getvalueof(),a.getvalueof());
 for(const op of [['add',6],['invert',1],['invert',-1],['duration',-0.5],['octave',1],['lock'],['generate'],['lead'],['duplicate'],['reorder',-1],['remove'],['grid'],['register'],['count',1],['complexity'],['mode',1]])a.command(...op);
 Q.validate(JSON.parse(a.getvalueof()));assert(!a.statusText.includes('inválid'));
});
test('preview is separate from playback, and clear preserves key and mode with undo',()=>{
 const h=deviceHarness(),d=h.context;d.init();d.command('root',2);d.command('mode',1);
 d.command('preview',JSON.stringify([62,65,62]));assert.equal(h.output.filter(o=>o[0]===0&&o[1]===145).length,2);
 d.command('previewoff');assert.equal(h.output.filter(o=>o[0]===0&&o[1]===129).length,2);
 d.command('clear');assert.equal(d.model.state.chords.length,0);assert.equal(d.model.state.root,2);assert.equal(d.model.state.mode,1);
 d.command('undo');assert.equal(d.model.state.chords.length,4);
});
test('editing notes across chords changes only the intended chord and keeps timeline order',()=>{
 const h=deviceHarness(),d=h.context,all=d.model.state.chords.map(c=>Q.clone(c.notes));
 all[2][0].pitch=66;d.command('editallnotes',JSON.stringify(all));
 assert.equal(d.model.state.chords[2].notes[0].pitch,66);assert.equal(d.model.state.chords[2].edited,true);
 assert.equal(d.model.state.chords[0].edited,false);assert.equal(Q.flatten(d.model.state).find(n=>n.id==='2:0').start,8);
});
test('changing beats on a later chord shifts following chords without repeating the first',()=>{
 const h=deviceHarness(),d=h.context;d.command('select',1);d.command('duration',1);
 const notes=Q.flatten(d.model.state);
 assert.equal(d.model.state.chords[0].duration,4);assert.equal(d.model.state.chords[1].duration,5);
 assert.equal(notes.find(n=>n.id==='1:0').start,4);assert.equal(notes.find(n=>n.id==='2:0').start,9);
 assert.notEqual(notes.find(n=>n.id==='0:0').pitch,notes.find(n=>n.id==='1:0').pitch);
});
test('editor draws the full timeline and handles note preview and both zoom gestures',()=>{
 const output=[],graphics=new Proxy({init(){}},{get:(target,key)=>key in target?target[key]:()=>{}});
 const sandbox={JSON,Math,Date,mgraphics:graphics,jsarguments:[0],box:{rect:[0,0,1120,700]},include(name){vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),context);},arrayfromargs:a=>Array.from(a),outlet:(...args)=>output.push(args),post:()=>{}};
 const context=vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(dir,'quinta-ui.js'),'utf8'),context);
 context.paint();assert.equal(context.gridBox.duration,16);assert.equal(context.noteRects.length,16);
 const second=context.noteRects.find(r=>r.chord===1);context.onclick(second.x+3,second.y+2,1,0,0);
 assert(output.some(o=>o[1][0]==='command'&&o[1][1]==='select'&&o[1][2]===1));
 assert(output.some(o=>o[1][0]==='command'&&o[1][1]==='preview'));
 context.ondrag(second.x+28,second.y+2,0);assert(output.some(o=>o[1][0]==='command'&&o[1][1]==='editallnotes'));
 context.paint();context.onwheel(700,450,0,1,1);assert(context.zoomX>1);
 context.paint();context.onclick(280,445,1,0,0);context.ondrag(340,445,1);assert(context.zoomY>1);context.ondrag(340,445,0);
});
test('piano roll ruler does not draw a beat number over a chord label',()=>{
 const labels=[];let point=[0,0];
 const graphics=new Proxy({init(){},move_to(x,y){point=[x,y]},show_text(value){labels.push({value:String(value),x:point[0],y:point[1]})}},{get:(target,key)=>key in target?target[key]:()=>{}});
 const sandbox={JSON,Math,Date,mgraphics:graphics,jsarguments:[0],box:{rect:[0,0,1120,700]},include(name){vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),context);},arrayfromargs:a=>Array.from(a),outlet:()=>{},post:()=>{}};
 const context=vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(dir,'quinta-ui.js'),'utf8'),context);context.paint();
 assert(labels.some(x=>x.value.startsWith('1:')&&x.y===386));
 assert(!labels.some(x=>x.value==='1.1'&&x.y===386));
});
test('clip export uses owning track, empty slot, confirms notes, switches mode; no track creation',()=>{
 const h=deviceHarness();h.context.init();h.context.command('clip');assert(h.context.statusText.includes('Clip creado'));assert.equal(h.context.model.state.enabled,false);
 assert(h.calls.some(c=>c[0]==='create_clip'));assert(h.calls.every(c=>c[0]!=='create_midi_track'));assert.deepEqual(h.slots[1],{existing:true});
 assert(h.calls.find(c=>c[0]==='create_clip')[1].includes('canonical_parent'));
});
test('clip export failures clean only the newly created clip and leave generator on',()=>{
 const h=deviceHarness({failNotes:true});h.context.init();h.context.command('clip');assert(h.context.statusText.includes('simulated API failure'));assert.equal(h.slots[0],null);assert.deepEqual(h.slots[1],{existing:true});assert.equal(h.context.model.state.enabled,true);
});
test('device reads the playing bass clip and builds pedal harmony with a melody guide',()=>{
 const data=[{pitch:43,start_time:0,duration:1,velocity:90,mute:0,probability:1},{pitch:44,start_time:1,duration:1,velocity:90,mute:1,probability:1}];
 const h=deviceHarness({bassData:data}),d=h.context;
 d.init();d.command('bass_tracks');assert.equal(d.bassTracks.length,2);d.command('bass_read');assert.equal(d.bassInfo.pitch,7);assert.equal(d.bassInfo.moving,false);
 d.command('bass_mood',1);d.command('bass_generate',0);assert.equal(d.model.state.root,7);assert.equal(d.model.state.pedal.mood,1);
 d.command('bass_melody');assert(d.model.state.melody.length>0);assert(h.calls.some(c=>c[0]==='get_notes_extended'));
 data[0].pitch=45;d.command('bass_refresh');assert.equal(d.model.state.root,9);assert.equal(d.model.state.pedal.pitch,9);
 d.command('undo');assert.equal(d.model.state.root,7);
});
test('AMXD payload matches source and all patch cords refer to real objects',()=>{
 const data=fs.readFileSync(path.join(dir,'QUINTA MIDI.amxd'));assert.equal(data.toString('ascii',0,4),'ampf');assert.equal(data.toString('ascii',8,12),'mmmm');assert.equal(data.readUInt32LE(28),data.length-32);
 assert.equal(data.subarray(32,-1).toString(),fs.readFileSync(path.join(dir,'QUINTA MIDI.maxpat'),'utf8').replace(/\r\n/g,'\n'));
 function inspect(p){const ids=new Set(p.boxes.map(b=>b.box.id));for(const l of p.lines){assert(ids.has(l.patchline.source[0]));assert(ids.has(l.patchline.destination[0]));}for(const b of p.boxes)if(b.box.patcher)inspect(b.box.patcher);}inspect(JSON.parse(data.subarray(32,-1)).patcher);
});
test('arrangement takes, scoped edits, recall and per-part export',()=>{
 const h=deviceHarness(),d=h.context;d.init();
 const opts={role:'melody',style:'plugg',take:0,seed:8,scope:'all',octave:0,target:-1};
 const take=(extra={})=>d.command('phrase_take',JSON.stringify({...opts,...extra}));
 const original=d.getvalueof();take();assert.equal(d.getvalueof(),original);
 assert(d.phraseDraft.melody.length);d.command('phrase_cancel');assert.equal(d.phraseDraft,null);
 take();d.command('phrase_apply');const first=d.getvalueof(),melody=JSON.parse(first).melody;
 take({scope:'ending',take:2});d.command('phrase_apply');
 assert.deepEqual(JSON.parse(d.getvalueof()).melody.filter(n=>n.start<8),melody.filter(n=>n.start<8));
 d.command('undo');assert.equal(d.getvalueof(),first);
 take({keepRhythm:true,take:1,target:3});d.command('phrase_apply');
 const revised=JSON.parse(d.getvalueof()).melody;
 assert.deepEqual(revised.map(n=>[n.start,n.duration,n.velocity]),melody.map(n=>[n.start,n.duration,n.velocity]));
 assert.equal(revised.at(-1).pitch%12,3);
 take({role:'bass',style:'techno'});d.command('phrase_apply');const saved=d.getvalueof();
 assert(JSON.parse(saved).bass.every(n=>n.pitch<60));
 d.setvalueof(saved);assert.equal(d.getvalueof(),saved);
 d.command('clip','bass');assert(d.statusText.includes('Clip creado'));
 assert(h.calls.some(call=>call[0]==='set'&&call[2]==='name'&&call[3].includes('Bajo')));
});
test('harmonization reads the detail clip, leaves the project intact until applied',()=>{
 const data=[{pitch:64,start_time:0,duration:4,velocity:90},{pitch:67,start_time:4,duration:4,velocity:90}];
 const h=deviceHarness({bassData:data}),d=h.context;d.init();const before=d.getvalueof();
 d.command('phrase_take',JSON.stringify({role:'harmony',useClip:true,take:1}));
 assert.equal(d.getvalueof(),before);assert.equal(d.phraseDraft.melody.length,2);
 assert(h.calls.some(c=>c[0]==='get_notes_extended'&&c[1]==='live_set view detail_clip'));
 d.command('phrase_apply');assert.equal(d.model.state.chords.length,4);
 d.command('undo');assert.equal(d.getvalueof(),before);
});
test('progression endings preserve protected chords and edited layer notes survive recall',()=>{
 const d=deviceHarness().context;d.init();d.command('lock');
 const before=JSON.parse(d.getvalueof());
 d.command('phrase_take',JSON.stringify({role:'progression',scope:'ending',seed:0,take:1}));
 assert.deepEqual(JSON.parse(JSON.stringify(d.phraseDraft.chords.slice(0,2))),before.chords.slice(0,2));
 d.command('phrase_apply');
 const notes=[{pitch:71,start:.5,duration:.75,velocity:74}];
 d.command('editpart','melody',JSON.stringify(notes));assert.deepEqual(JSON.parse(d.getvalueof()).melody,notes);
 d.command('editpart','melody',JSON.stringify([{...notes[0],pitch:-1}]));assert.deepEqual(JSON.parse(d.getvalueof()).melody,notes);
 d.command('undo');assert.equal(d.model.state.melody.length,0);
});
console.log(`${count} QUINTA MIDI tests passed.`);
