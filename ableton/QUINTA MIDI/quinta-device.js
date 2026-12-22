autowatch=0;
inlets=1;
outlets=4; // raw MIDI, UI snapshots, editor open, input gate/flush
include('quinta-engine.js');
var model=new Quinta.Model(),selected=0,ready=false,playing=false,position=0,lastDraw=0;
var statusText='Cargá un sintetizador después de QUINTA.',song=null,playObserver=null,deviceObserver=null,deviceActive=true;
var bassTracks=[],bassClips=[],bassTrack=-1,bassClip=-1,bassStart=0,bassLength=16,bassInfo=null,bassSource=null,bassMood=1,bassCount=4;
var phraseDraft=null,phrasePlaying=null,phrasePending=false,phraseCycle=null;
function discardPhrase(){phraseDraft=null;phrasePlaying=null;phrasePending=false;phraseCycle=null;}
function liveNotes(raw){
    if(Array.isArray(raw)&&raw[0]==='dictionary')raw=new Dict(String(raw[1])).stringify();
    else if(Array.isArray(raw))raw=raw[0];
    var payload=typeof raw==='string'?JSON.parse(raw):raw;
    if(!payload||!Array.isArray(payload.notes))throw Error('Live devolvió las notas en un formato inesperado.');
    return payload.notes;
}
function readSelectedPhrase(){
    var clip=new LiveAPI(null,'live_set view detail_clip');
    if(!Number(clip.id)||!Number(scalar(clip.get('is_midi_clip'))))throw Error('Seleccioná un clip MIDI en la vista de detalle de Live.');
    var start=Number(scalar(clip.get('loop_start'))),end=Number(scalar(clip.get('loop_end'))),span=end-start;
    if(!(span>=0.25&&span<=64))throw Error('Elegí un loop de entre un cuarto de beat y 16 compases.');
    var raw=clip.call('get_notes_extended',0,128,start,span);
    var notes=liveNotes(raw).filter(function(n){return !n.mute&&n.probability!==0&&n.velocity>0;}).map(function(n){
        return {start:n.start_time-start,duration:Math.min(n.duration,end-n.start_time),pitch:n.pitch,velocity:n.velocity};
    });
    return {notes:notes,end:span};
}
function createPhraseDraft(opts){
    var s=Quinta.clone(model.state),end=Quinta.length(s),role=opts.role,offset=0;
    if(role==='progression'){
        var old=s.chords,count=old.length||s.count,degrees=QuintaPhrase.progression(count,opts.seed,opts.take);
        s.chords=degrees.map(function(d,i){
            var current=old[i],duration=current?current.duration:4,start=offset;offset+=duration;
            if(current&&(current.locked||current.edited||(opts.scope==='ending'&&i<Math.floor(count/2))||
                (opts.scope==='chord'&&selected!==i)||(opts.scope==='range'&&(start>=opts.end||offset<=opts.from))))return current;
            if(opts.scope==='chord')d=[0,4,5][opts.take];
            var chord=Quinta.chord(s,d);chord.duration=duration;Quinta.remake(s,chord);return chord;
        });
        s.pedal=null;s.count=count;
    }else if(role==='harmony'){
        var source=opts.useClip?readSelectedPhrase():{notes:s.melody||[],end:end};
        if(!source.notes.length)throw Error('Creá una melodía o elegí un clip MIDI de Live.');
        if(source.end>64)throw Error('Elegí hasta 16 compases para armonizar.');
        var degrees=QuintaPhrase.harmonize(source.notes,s.root,Quinta.scales[s.mode],source.end,opts.take);
        s.pedal=null;s.chords=degrees.map(function(d,i){
            var c=Quinta.chord(s,d);
            c.duration=Math.max(0.25,Math.min(4,source.end-i*4));Quinta.remake(s,c);return c;
        });s.count=s.chords.length;s.melody=source.notes;Quinta.voicelead(s);
    }else{
        if(['melody','bass'].indexOf(role)<0)throw Error('Parte desconocida.');
        if(!end)throw Error('Agregá acordes o generá una progresión primero.');
        var spans=s.chords.map(function(c){
            var root=s.pedal?s.pedal.pitch:Quinta.pitches(s,c.degree,c.extension)[0];
            var h={start:offset,len:c.duration,root:root,pitches:c.notes.map(function(n){return n.pitch;})};
            offset+=c.duration;return h;
        });
        var settings={role:role,key:s.root,scale:Quinta.scales[s.mode],style:opts.style,seed:opts.seed,take:opts.take,octave:opts.octave,target:opts.target,from:0,end:end,notes:s[role]||[]};
        if(opts.scope==='ending'){
            if(!settings.notes.length){settings.take=0;settings.notes=QuintaPhrase.arrange(spans,settings);settings.take=opts.take;}
            settings.from=end/2;
        }else if(opts.scope==='chord'){
            settings.from=spans[selected].start;settings.end=settings.from+spans[selected].len;
        }else if(opts.scope==='range'){
            settings.from=opts.from;settings.end=Math.min(end,opts.end);
            if(!(settings.from>=0&&settings.from<settings.end))throw Error('El tramo queda fuera de la progresión.');
        }
        settings.keepRhythm=opts.keepRhythm;s[role]=QuintaPhrase.arrange(spans,settings);
    }
    s.enabled=true;return Quinta.validate(s);
}
function scalar(v){return Array.isArray(v)?v[0]:v;}
function liveIds(v){var out=[];for(var i=0;i<v.length;i++)if(v[i]==='id'&&Number(v[i+1])>0)out.push(Number(v[++i]));return out;}
function liveName(v){return Array.isArray(v)?v.join(' '):String(v||'');}
function listBassTracks(){
    if(!ready)throw Error('Abrí QUINTA MIDI dentro de Live.');
    bassTracks=[];var count=Number(song.getcount('tracks'));
    for(var i=0;i<count;i++){var t=new LiveAPI(null,'live_set tracks '+i);if(Number(scalar(t.get('has_midi_input')))===1)bassTracks.push({index:i,id:Number(t.id),name:liveName(t.get('name'))||('MIDI '+(i+1))});}
    if(!bassTracks.length)throw Error('No hay pistas MIDI para leer.');
    if(bassTrack<0||bassTrack>=bassTracks.length)bassTrack=0;
    listBassClips();
}
function listBassClips(){
    if(bassTrack<0||!bassTracks[bassTrack])throw Error('Elegí una pista MIDI.');
    var t=new LiveAPI(null,'live_set tracks '+bassTracks[bassTrack].index),base='live_set tracks '+bassTracks[bassTrack].index;
    bassClips=[];
    for(var i=0;i<Number(t.getcount('clip_slots'));i++){
        var slot=new LiveAPI(null,base+' clip_slots '+i);
        if(Number(scalar(slot.get('has_clip')))===1){var sc=new LiveAPI(null,base+' clip_slots '+i+' clip');if(Number(scalar(sc.get('is_midi_clip')))===1)bassClips.push({id:Number(sc.id),path:base+' clip_slots '+i+' clip',name:'Session '+(i+1)+' · '+liveName(sc.get('name')),kind:'session',slot:i});}
    }
    var arrangement=liveIds(t.get('arrangement_clips'));
    arrangement.forEach(function(id,i){var ac=new LiveAPI(null,'id '+id);if(Number(scalar(ac.get('is_midi_clip')))===1)bassClips.push({id:id,path:'id '+id,name:'Arrangement · '+liveName(ac.get('name'))+' · '+(Number(scalar(ac.get('start_time')))/4+1).toFixed(1),kind:'arrangement',start:Number(scalar(ac.get('start_time'))),end:Number(scalar(ac.get('end_time')))});});
    if(bassClip>=bassClips.length)bassClip=-1;
}
function chosenBassClip(){
    if(bassClip>=0){if(!bassClips[bassClip])throw Error('El clip elegido ya no existe. Actualizá la lista.');return bassClips[bassClip];}
    var t=new LiveAPI(null,'live_set tracks '+bassTracks[bassTrack].index),playing=Number(scalar(t.get('playing_slot_index')));
    if(playing>=0){for(var i=0;i<bassClips.length;i++)if(bassClips[i].kind==='session'&&bassClips[i].slot===playing)return bassClips[i];}
    var now=Number(scalar(song.get('current_song_time')));
    for(i=0;i<bassClips.length;i++)if(bassClips[i].kind==='arrangement'&&now>=bassClips[i].start&&now<bassClips[i].end)return bassClips[i];
    throw Error('No suena un clip MIDI de esa pista. Elegí un clip de la lista.');
}
function readBass(){
    if(!bassTracks.length)listBassTracks();else listBassClips();
    if(Number(parentTrack().id)===bassTracks[bassTrack].id)throw Error('Para oír el bajo junto a la armonía, cargá QUINTA MIDI en otra pista MIDI y seleccioná esta pista como fuente.');
    var source=chosenBassClip(),clip=new LiveAPI(null,source.path);
    if(Number(scalar(clip.get('is_midi_clip')))!==1)throw Error('La fuente debe ser un clip MIDI.');
    var start=bassStart,span=bassLength,notes=[];
    for(var at=start;at<start+span;at+=16){var raw=clip.call('get_notes_extended',0,128,at,Math.min(16,start+span-at));
        notes=notes.concat(liveNotes(raw));
    }
    var info=Quinta.analyzeBass(notes);
    var loopStart=Number(scalar(clip.get('loop_start')))||0,clipStart=source.kind==='arrangement'?source.start:Number(scalar(clip.get('start_time')))||0;
    bassInfo={pitch:info.pitch,share:info.share,moving:info.moving,notes:info.notes,track:bassTracks[bassTrack].name,clip:source.name,start:start,length:span,anchor:Math.max(0,clipStart+start-loopStart)};
    bassSource={trackId:bassTracks[bassTrack].id,clipId:source.id,trackName:bassInfo.track,clipName:bassInfo.clip};
    statusText=info.moving?'Bajo con varias notas: elegí la nota pedal o acotá el tramo.':'Bajo detectado: '+Quinta.names[info.pitch]+' · '+info.notes+' notas activas.';
}
var scheduler=new Quinta.Scheduler(function(p,v){outlet(0,v?144:128);outlet(0,p);outlet(0,v);});
var previewPitches=[],previewTask=new Task(function(){stopPreview();},this);
function previewMidi(p,v){outlet(0,v?145:129);outlet(0,p);outlet(0,v);}
function stopPreview(){previewTask.cancel();previewPitches.forEach(function(p){previewMidi(p,0);});previewPitches=[];}
function preview(value){
    stopPreview();var pitches=JSON.parse(String(value));
    if(!Array.isArray(pitches))throw Error('Preescucha inválida.');
    var seen={};pitches.forEach(function(p){if(typeof p!=='number'||p%1||p<0||p>127)throw Error('Nota de preescucha inválida.');if(!seen[p]){seen[p]=true;previewPitches.push(p);previewMidi(p,90);}});
    if(previewPitches.length)previewTask.schedule(300);
}
function getvalueof(){return JSON.stringify(model.state);}
function setvalueof(value){
    try{var restored=Quinta.validate(JSON.parse(String(value)));discardPhrase();scheduler.flush();stopPreview();model=new Quinta.Model(restored);selected=0;bassSource=null;bassInfo=null;if(restored.pedal)statusText='Armonía recuperada. Volvé a leer el bajo de Live para actualizar su fuente.';if(ready)publish();}
    catch(e){statusText='No se pudo restaurar: '+e;if(ready)publish();}
}
function save(){embedmessage('setvalueof',getvalueof());}
function notifydeleted(){scheduler.flush();stopPreview();if(playObserver)playObserver.property='';if(deviceObserver)deviceObserver.property='';}
function loadbang(){publish();}
function init(){
    try{
        song=new LiveAPI(null,'live_set');
        playObserver=new LiveAPI(function(a){if(a[0]==='is_playing'){playing=Number(a[1])===1;if(!playing)scheduler.flush();}},'live_set');playObserver.property='is_playing';
        deviceObserver=new LiveAPI(function(a){if(a[0]==='value'){deviceActive=Number(a[1])>0;if(!deviceActive)scheduler.flush();}},'this_device parameters 0');deviceObserver.property='value';
        playing=Number(song.get('is_playing'))===1;ready=true;statusText='Listo. Play en Live para escuchar la progresión.';publish();
    }catch(e){statusText='Live API: '+e;publish();}
}
function publish(){
    var c=Quinta.clone(phraseDraft||model.state);c.hasPhraseDraft=!!phraseDraft;c.selected=selected;c.undo=model.past.length>0;c.redo=model.future.length>0;c.status=statusText;c.ready=ready;
    c.bassTracks=bassTracks;c.bassClips=bassClips.map(function(v){return {name:v.name};});c.bassTrack=bassTrack;c.bassClip=bassClip;c.bassStart=bassStart;c.bassLength=bassLength;c.bassInfo=bassInfo;c.bassMood=bassMood;c.bassCount=bassCount;
    outlet(1,'snapshot',JSON.stringify(c));
    outlet(3,'mode',phraseDraft||model.state.enabled?0:1);
}
function ticks(v){
    position=Number(v)/480;
    var current=phrasePlaying||model.state,relative=position-(current.pedal&&current.pedal.anchor||0);
    var cycle=Math.floor(relative/(Quinta.length(current)||4));
    if(phrasePending&&(!playing||phraseCycle===null||cycle!==phraseCycle||position<scheduler.last)){
        scheduler.flush();phrasePlaying=phraseDraft;phrasePending=false;current=phrasePlaying||model.state;
        relative=position-(current.pedal&&current.pedal.anchor||0);
    }
    phraseCycle=Math.floor(relative/(Quinta.length(current)||4));
    scheduler.tick(current,position,playing&&deviceActive);
    if(Date.now()-lastDraw>40){lastDraw=Date.now();outlet(1,'playhead',Quinta.length(current)&&relative>=0?Quinta.mod(relative,Quinta.length(current)):0,playing&&current.enabled&&deviceActive&&relative>=0?1:0);}
}
function transportstate(v){playing=Number(v)===1;if(!playing)scheduler.flush();}
function fail(e){statusText=String(e.message||e);publish();}
function command(){
    var a=arrayfromargs(arguments),op=String(a.shift());
    try{
        if(op==='phrase_take'){
            var opts=JSON.parse(String(a[0]));
            var draft=createPhraseDraft(opts);
            if(!phraseDraft||!playing){scheduler.flush();outlet(3,'flush');phrasePlaying=draft;phrasePending=false;}else phrasePending=true;
            phraseDraft=draft;statusText=phrasePending?'Toma preparada para la próxima vuelta.':'Toma en escucha. Pulsá Play en Live; Usar toma conserva el resultado.';publish();return;
        }
        if(op==='phrase_apply'){
            if(!phraseDraft)throw Error('Escuchá una toma primero.');
            var chosen=phraseDraft;
            model.commit(function(s){s.chords=chosen.chords;s.melody=chosen.melody;s.bass=chosen.bass;s.pedal=chosen.pedal;s.count=chosen.count;s.enabled=true;});
            selected=Math.min(selected,Math.max(0,chosen.chords.length-1));discardPhrase();scheduler.flush();notifyclients();statusText='Arreglo guardado. Podés deshacer o crear un clip.';publish();return;
        }
        if(op==='phrase_cancel'){
            if(phraseDraft){discardPhrase();scheduler.flush();statusText='Toma descartada.';}
            publish();return;
        }
        if(phraseDraft){discardPhrase();scheduler.flush();}
        if(op==='open'){outlet(2,'open');publish();return;}
        if(op==='select'){selected=Quinta.clamp(Number(a[0]),0,Math.max(0,model.state.chords.length-1));publish();return;}
        if(op==='panic'){scheduler.flush();stopPreview();outlet(3,'flush');statusText='Notas detenidas.';publish();return;}
        if(op==='preview'){preview(a[0]);return;}
        if(op==='previewoff'){stopPreview();return;}
        if(op==='clip'){exportClip(a[0]);return;}
        if(op==='bass_tracks'){listBassTracks();publish();return;}
        if(op==='bass_track'){if(!bassTracks.length)listBassTracks();bassTrack=Quinta.clamp(Number(a[0]),0,bassTracks.length-1);bassClip=-1;listBassClips();bassInfo=null;publish();return;}
        if(op==='bass_clip'){bassClip=Quinta.clamp(Number(a[0]),-1,bassClips.length-1);bassInfo=null;if(bassClip>=0){var sourceClip=new LiveAPI(null,bassClips[bassClip].path);bassStart=Number(scalar(sourceClip.get('loop_start')))||0;bassLength=Quinta.clamp((Number(scalar(sourceClip.get('loop_end')))||16)-bassStart,4,256);}publish();return;}
        if(op==='bass_region'){if(String(a[0])==='start')bassStart=Math.max(0,bassStart+Number(a[1])*4);else bassLength=Quinta.clamp(bassLength+Number(a[1])*4,4,256);bassInfo=null;publish();return;}
        if(op==='bass_read'){readBass();publish();return;}
        if(op==='bass_mood'){bassMood=Quinta.clamp(Number(a[0]),-1,5);publish();return;}
        if(op==='bass_count'){bassCount=Number(a[0])===2?2:4;publish();return;}
        if(op==='bass_pitch'){if(!bassInfo)bassInfo={pitch:0,share:1,moving:false,notes:0,track:'Manual',clip:'Sin clip',start:0,length:16};bassInfo.pitch=Quinta.mod(Number(a[0]),12);bassInfo.moving=false;publish();return;}
        if(op==='bass_generate'){
            if(!bassInfo)throw Error('Primero leé un clip de bajo o elegí una nota manual.');
            if(bassInfo.moving)throw Error('El bajo cambia de nota. Acotá el tramo o elegí la nota pedal manualmente.');
            var preset=Number(a[0]);model.commit(function(s){s.root=bassInfo.pitch;Quinta.pedalGenerate(s,bassMood,preset,null,bassCount);s.pedal.anchor=bassInfo.anchor||0;s.enabled=true;});
            selected=0;scheduler.flush();notifyclients();statusText='Bajo pedal '+Quinta.names[bassInfo.pitch]+' · '+Quinta.pedalMoods[model.state.pedal.mood]+'. Escuchá con el bajo de Live.';publish();return;
        }
        if(op==='bass_melody'){
            model.commit(function(s){Quinta.pedalMelody(s);});scheduler.flush();notifyclients();statusText='Guía melódica creada: notas de apoyo, silencios y espacio para variar. Se incluye en el clip MIDI.';publish();return;
        }
        if(op==='bass_refresh'){
            if(!bassSource)throw Error('Primero elegí y leé una fuente de bajo.');
            var oldSource=bassSource,oldInfo=bassInfo;
            readBass();
            if(oldSource.trackId!==bassSource.trackId||oldSource.clipId!==bassSource.clipId){bassInfo=oldInfo;bassSource=oldSource;throw Error('La fuente cambió. Volvé a seleccionar el clip antes de actualizar.');}
            if(model.state.pedal&&!bassInfo.moving&&model.state.pedal.pitch!==bassInfo.pitch){
                var previous=model.state.pedal;
                model.commit(function(s){s.root=bassInfo.pitch;Quinta.pedalGenerate(s,previous.mood,previous.preset,null,bassCount);s.pedal.anchor=bassInfo.anchor||0;});
                selected=0;scheduler.flush();notifyclients();statusText='Bajo actualizado y armonía adaptada a '+Quinta.names[bassInfo.pitch]+'. Podés deshacer.';
            }else if(bassInfo.moving)statusText='El bajo ahora cambia de nota. La armonía se conserva; acotá el tramo o elegí una nota pedal.';
            else {if(model.state.pedal&&model.state.pedal.anchor!==bassInfo.anchor){model.commit(function(s){s.pedal.anchor=bassInfo.anchor||0;});scheduler.flush();notifyclients();}statusText='Bajo actualizado desde Live. La armonía conserva su centro en '+Quinta.names[bassInfo.pitch]+'.';}
            publish();return;
        }
        if(op==='undo'||op==='redo'){scheduler.flush();stopPreview();model[op]();selected=Math.min(selected,Math.max(0,model.state.chords.length-1));notifyclients();publish();return;}
        var changed=model.commit(function(s){
            var c=s.chords[selected],n=Number(a[0]),i;
            if(['mode','generate','clear','add'].indexOf(op)>=0){s.pedal=null;s.chords.forEach(function(ch){delete ch.pedalLabel;});}
            if(op==='clear'){s.melody=[];s.bass=[];}
            if(op==='enabled'){s.enabled=!s.enabled;outlet(3,'flush');}
            else if(op==='root'){var root=Quinta.mod(s.root+n,12),delta=root-s.root;if(delta>6)delta-=12;if(delta< -6)delta+=12;s.root=root;if(s.pedal)s.pedal.pitch=root;s.chords.forEach(function(ch){ch.notes.forEach(function(note){note.pitch=Quinta.clamp(note.pitch+delta,0,127);});});(s.melody||[]).concat(s.bass||[]).forEach(function(note){note.pitch=Quinta.clamp(note.pitch+delta,0,127);});}
            else if(op==='mode'){s.mode=Quinta.mod(s.mode+n,Quinta.modes.length);s.chords.forEach(function(ch){if(!ch.edited&&!ch.locked)Quinta.remake(s,ch);});}
            else if(op==='complexity')s.complexity=Quinta.mod(s.complexity+1,3);
            else if(op==='count')s.count=Quinta.clamp(s.count+n,1,16);
            else if(op==='grid'){var grids=[0.125,0.25,0.5,1];s.grid=grids[(grids.indexOf(s.grid)+1)%grids.length];}
            else if(op==='register')s.register=Quinta.mod(s.register+2,3)-1;
            else if(op==='generate')Quinta.generate(s);
            else if(op==='lead')Quinta.voicelead(s);
            else if(op==='clear'){s.chords=[];selected=0;}
            else if(op==='add'){if(s.chords.length>=16)throw Error('Máximo: 16 acordes.');s.chords.push(Quinta.chord(s,n));selected=s.chords.length-1;}
            else if(op==='editpart'){
                if(['melody','bass'].indexOf(String(a[0]))<0)throw Error('Parte MIDI inválida.');
                s[String(a[0])]=JSON.parse(String(a[1]));
            }
            else if(!c)throw Error('Agregá un acorde con los grados I–VII.');
            else if(op==='lock')c.locked=!c.locked;
            else if(op==='duplicate'){if(s.chords.length>=16)throw Error('Máximo: 16 acordes.');s.chords.splice(selected+1,0,Quinta.clone(c));selected++;}
            else if(op==='remove'){s.chords.splice(selected,1);selected=Math.max(0,selected-1);}
            else if(op==='reorder'){i=selected+n;if(i>=0&&i<s.chords.length){s.chords.splice(selected,1);s.chords.splice(i,0,c);selected=i;}}
            else if(op==='duration'){var d=Quinta.clamp(c.duration+n,0.25,16);c.notes.forEach(function(note){note.start*=d/c.duration;note.duration*=d/c.duration;});c.duration=d;}
            else if(op==='reset'){c.extension=s.complexity;Quinta.remake(s,c);}
            else if(op==='extension'){if(c.edited)throw Error('Notas manuales protegidas. Usá Restablecer para rehacer el acorde.');c.extension=Quinta.mod(c.extension+1,3);Quinta.remake(s,c);}
            else if(op==='invert'){if(c.notes.length){c.notes.sort(function(x,y){return x.pitch-y.pitch;});i=n>0?0:c.notes.length-1;c.notes[i].pitch=Quinta.clamp(c.notes[i].pitch+(n>0?12:-12),0,127);}}
            else if(op==='octave')c.notes.forEach(function(note){note.pitch=Quinta.clamp(note.pitch+n*12,0,127);});
            else if(op==='editnotes'){var edits=JSON.parse(String(a[0]));c.notes=edits;c.edited=true;}
            else if(op==='editallnotes'){var all=JSON.parse(String(a[0]));if(!Array.isArray(all)||all.length!==s.chords.length)throw Error('Edición de progresión inválida.');s.chords.forEach(function(ch,i){if(JSON.stringify(ch.notes)!==JSON.stringify(all[i])){ch.notes=all[i];ch.edited=true;}});}
            else throw Error('Acción desconocida: '+op);
        });
        if(changed){scheduler.flush();stopPreview();notifyclients();}
        statusText=op==='generate'?'Progresión generada. Bloqueos y notas manuales conservados.':op==='clear'?'Progresión vacía. Tonalidad conservada; Deshacer la recupera.':op==='lead'?'Conducción aplicada a los acordes no protegidos.':op==='enabled'?(model.state.enabled?'Generador activo · Play en Live.':'Modo clip/entrada · MIDI de la pista hacia el sintetizador.'):'Cambios guardados en el dispositivo.';
        publish();
    }catch(e){if(op==='phrase_take'){discardPhrase();scheduler.flush();}fail(e);}
}
function parentTrack(){
    var object=new LiveAPI(null,'this_device');
    for(var i=0;i<16;i++){
        if(String(object.type)==='Track')return object;
        object.path=object.path.replace(/^"|"$/g,'')+' canonical_parent';
    }
    throw Error('No se encontró la pista del dispositivo.');
}
function exportClip(part){
    if(!ready){fail('Abrí el dispositivo dentro de Live para crear el clip.');return;}
    var span=Quinta.length(model.state);
    var notes=Quinta.flatten(model.state).filter(function(n){return n.start<span&&(!part||n.id.split(':')[0]===part);});
    notes.forEach(function(n){n.duration=Math.min(n.duration,span-n.start);});
    if(!notes.length){fail('La parte elegida no tiene notas.');return;}
    var slot=null,created=false,dict=null;
    try{
        var track=parentTrack(),count=Number(track.getcount('clip_slots'));
        for(var i=0;i<count;i++){
            var candidate=new LiveAPI(null,track.path.replace(/^"|"$/g,'')+' clip_slots '+i);
            if(!Number(candidate.get('has_clip'))){slot=candidate;break;}
        }
        if(!slot)throw Error('No hay un slot vacío en esta pista. Agregá una escena en Session.');
        slot.call('create_clip',Quinta.length(model.state));created=true;
        var clip=new LiveAPI(null,slot.path.replace(/^"|"$/g,'')+' clip');
        if(!Number(clip.id))throw Error('Live no confirmó la creación del clip.');
        dict=new Dict();dict.setparse('payload',JSON.stringify({notes:notes.map(function(n){return {pitch:n.pitch,start_time:n.start,duration:n.duration,velocity:n.velocity,mute:0};})}));
        var result=clip.call('add_new_notes',dict.get('payload'));
        var confirmed=0;for(var j=0;j<result.length;j++)if(typeof result[j]==='number')confirmed++;
        if(confirmed!==notes.length)throw Error('Live no confirmó todas las notas.');
        clip.set('name','QUINTA · '+(part==='bass'?'Bajo · ':part==='melody'?'Melodía · ':'')+Quinta.names[model.state.root]+' '+Quinta.modes[model.state.mode]);
        clip.set('loop_start',0);clip.set('loop_end',Quinta.length(model.state));clip.set('looping',1);
        scheduler.flush();outlet(3,'flush');model.commit(function(s){s.enabled=false;});notifyclients();
        statusText='Clip creado en Session, escena '+(i+1)+'. Lanzalo para escucharlo · generador apagado.';publish();
    }catch(e){
        var message=String(e.message||e);
        if(created&&slot){try{slot.call('delete_clip');}catch(cleanup){message+=' · No se pudo limpiar el clip incompleto: '+cleanup;}}
        fail(message);
    }finally{if(dict)dict.clear();}
}
