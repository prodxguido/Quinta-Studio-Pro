/* Native vector UI: one renderer for the dock and the expanded editor. */
autowatch=0;
inlets=1;outlets=1;
include('quinta-engine.js');
mgraphics.init();mgraphics.relative_coords=0;mgraphics.autofill=0;
var compact=jsarguments.length>1&&Number(jsarguments[1])===1;
var W=compact?820:1120,H=compact?169:700;
var state=Quinta.initial(),selected=0,hit=[],noteRects=[],selectedNotes=[],drag=null,hover='',help=false,technoOpen=false,confirmRefresh=false,lastScrub='';
var head=0,running=false,zoomX=1,zoomY=1,panX=0,center=60,gridBox=null,previewNotes=true;
var phraseOpen=false,phraseTake=-1;
var rollPart='chords',partSelection=[];
var phraseOptions={role:'melody',style:'plugg',scope:'all',seed:0,octave:0,target:-1,keepRhythm:false,useClip:false,from:0,end:4};
var C={bg:[0.055,0.067,0.075,1],panel:[0.085,0.10,0.11,1],raised:[0.12,0.14,0.15,1],line:[0.18,0.21,0.22,1],text:[0.91,0.94,0.91,1],muted:[0.52,0.59,0.60,1],green:[0.68,0.91,0.46,1],dark:[0.13,0.21,0.12,1],amber:[0.94,0.72,0.39,1]};
function color(c){mgraphics.set_source_rgba(c);}
function rect(x,y,w,h,c,r){color(c);if(r)mgraphics.rectangle_rounded(x,y,w,h,r,r);else mgraphics.rectangle(x,y,w,h);mgraphics.fill();}
function line(x,y,x2,y2,c,width){color(c);mgraphics.set_line_width(width||1);mgraphics.move_to(x,y);mgraphics.line_to(x2,y2);mgraphics.stroke();}
function text(t,x,y,size,c,bold){color(c||C.text);mgraphics.select_font_face('Arial','normal',bold?'bold':'normal');mgraphics.set_font_size(size||12);mgraphics.move_to(x,y);mgraphics.show_text(String(t));}
function button(label,x,y,w,action,hint,active,disabled,h){
    h=h||30;rect(x,y,w,h,disabled?C.panel:active?C.green:C.raised,6);
    var fullLabel=label,limit=Math.max(2,Math.floor((w-19)/5.8));
    if(label.length>limit)label=label.slice(0,Math.max(1,limit-1))+'…';
    text(label,x+10,y+h/2+4,11,disabled?C.muted:active?C.bg:C.text,active);
    hit.push({x:x,y:y,w:w,h:h,action:action,hint:hint||fullLabel,disabled:disabled});
}
function send(op){var args=arrayfromargs(arguments);outlet(0,['command'].concat(args));}
function snapshot(v){
    try{state=JSON.parse(String(v));selected=state.selected||0;
        partSelection=partSelection.filter(function(i){return (state[rollPart]||[])[i];});
        selectedNotes=selectedNotes.filter(function(key){var parts=key.split(':'),chord=state.chords[Number(parts[0])];return chord&&chord.notes[Number(parts[1])];});
        mgraphics.redraw();
    }catch(e){post('QUINTA UI: '+e+'\n');}
}
function playhead(v,active){head=Number(v);running=!!Number(active);mgraphics.redraw();}
function fitPitch(){var notes=Quinta.flatten(state);if(notes.length){var pitches=notes.map(function(n){return n.pitch;});center=Math.round((Math.min.apply(null,pitches)+Math.max.apply(null,pitches))/2);}zoomY=1;}
function chordOffset(){var t=0;for(var i=0;i<selected;i++)t+=state.chords[i].duration;return t;}
function timeline(){return Math.max(4,Quinta.length(state));}
function keyFor(c,n){return c+':'+n;}
function editAll(notes){send('editallnotes',JSON.stringify(notes));}
function audition(pitches){if(previewNotes&&pitches.length)send('preview',JSON.stringify(pitches));}
function chordName(c){return c.edited?'Notas manuales':c.pedalLabel||Quinta.label(state,c);}
function paint(){
    var actualW=box.rect[2]-box.rect[0],actualH=box.rect[3]-box.rect[1];
    mgraphics.save();mgraphics.scale(actualW/W,actualH/H);hit=[];noteRects=[];
    rect(0,0,W,H,C.bg);
    if(compact)paintCompact();else paintEditor();
    mgraphics.restore();
}
function paintCompact(){
    rect(14,14,32,32,C.green,9);text('Q',22,37,23,C.bg,true);
    text('QUINTA',56,29,18,C.text,true);text('M I D I',57,44,9,C.muted);
    button(state.enabled?'GENERADOR':'CLIP / ENTRADA',175,16,132,['enabled'],'Alternar entre generador y MIDI de entrada',state.enabled);
    button('Abrir editor',660,16,145,['open'],'Abrir piano roll y herramientas de armonía',true);
    text(Quinta.names[state.root]+' · '+Quinta.modes[state.mode],326,35,13,C.text,true);
    button('Generar',535,16,110,['generate'],'Regenerar conservando bloqueos y notas manuales');
    var count=state.chords.length,cw=126,start=Math.floor(selected/5)*5;
    for(var i=start;i<Math.min(count,start+5);i++){
        var c=state.chords[i],x=16+(i-start)*cw;
        if(x+cw>651)break;
        button((i+1)+'. '+chordName(c),x,62,cw-5,['select',i],Quinta.romans[c.degree]+' · '+c.duration+' beats'+(c.locked?' · bloqueado':''),i===selected,false,43);
        if(c.locked)rect(x+cw-15,68,4,4,C.amber,2);
    }
    if(!count)text('Agregá tu primer acorde desde el editor.',18,88,12,C.muted);
    button('Crear clip',660,62,145,['clip'],'Crear clip en un slot vacío de esta pista',false,!state.ready,43);
    var total=Quinta.length(state);rect(16,119,789,3,C.line,1);if(total)rect(16,119,789*(head/total),3,running?C.green:C.muted,1);
    text(hover||state.status||'QUINTA MIDI',16,145,10,C.muted);
}
function paintEditor(){
    rect(22,20,40,40,C.green,11);text('Q',33,49,28,C.bg,true);
    text('QUINTA',76,39,22,C.text,true);text('M I D I   /   H A R M O N Y   S T U D I O',77,56,9,C.muted);
    button(state.enabled?'GENERADOR ACTIVO':'CLIP / ENTRADA',468,25,161,['enabled'],'En modo clip, QUINTA deja pasar el MIDI de la pista',state.enabled);
    button('Deshacer',644,25,83,['undo'],'Deshacer el último cambio',false,!state.undo);
    button('Rehacer',735,25,78,['redo'],'Rehacer el último cambio',false,!state.redo);
    button('Crear clip MIDI',827,25,143,['clip'],'Crear un clip en Session y pasar a modo entrada',true,!state.ready);
    button('Vaciar todo',980,25,85,['clear'],'Borrar la progresión; conserva tonalidad y escala. Deshacer disponible.',false,!state.chords.length);
    button('?',1073,25,23,['help'],'Ayuda y gestos de edición');
    line(22,78,1098,78,C.line);
    // A quiet, fixed inspector keeps the piano roll dominant.
    rect(22,96,220,558,C.panel,10);
    text('TONALIDAD',38,121,10,C.muted,true);
    button('<',38,135,30,['root',-1],'Tónica anterior');button(Quinta.names[state.root],74,135,116,['root',1],'Cambiar tónica (transpone las notas)',true);button('>',196,135,30,['root',1],'Tónica siguiente');
    button(Quinta.modes[state.mode],38,175,188,['mode',1],'Cambiar escala; conserva acordes protegidos');
    text('COLOR DE ACORDE',38,233,10,C.muted,true);
    button(['Tríadas','Séptimas','Novenas'][state.complexity],38,247,188,['complexity'],'Color de los nuevos acordes y generaciones');
    text('GENERACIÓN',38,305,10,C.muted,true);
    button('−',38,320,30,['count',-1],'Menos acordes');text(state.count+' acordes',83,340,13,C.text,true);button('+',196,320,30,['count',1],'Más acordes');
    button('Generar progresión',38,364,188,['generate'],'Conserva acordes bloqueados y notas manuales',true);
    button('Techno · bajo pedal',38,404,188,['bass_open'],'Leer un bajo MIDI de Live y crear armonías sobre una nota fija');
    button('Arreglar melodía y bajo',258,25,200,['phrase_open'],'Crear frases, bajos y acordes desde una melodía',true);
    line(38,453,226,453,C.line);
    text('CONDUCCIÓN DE VOCES',38,478,10,C.muted,true);
    button('Registro: '+['grave','medio','agudo'][state.register+1],38,493,188,['register'],'Registro usado por la conducción de voces');
    button('Conducir voces',38,533,188,['lead'],'Reducir saltos entre acordes no protegidos');
    text('TRANSPORTE DE LIVE',38,603,9,C.muted,true);
    rect(38,618,6,6,running?C.green:C.muted,3);text(running?'Reproduciendo':'Esperando Play en Live',51,626,10,C.muted);
    text('CONSTRUIR',262,113,10,C.muted,true);text('Elegí un grado para agregarlo a la progresión',355,113,11,C.muted);
    for(var i=0;i<7;i++){
        var stub=Quinta.chord(state,i),bx=262+i*120;
        button(Quinta.romans[i]+'   '+Quinta.label(state,stub),bx,127,112,['add',i],'Agregar grado '+Quinta.romans[i],false,state.chords.length>=16,36);
    }
    text('PROGRESIÓN',262,190,10,C.muted,true);text(Quinta.length(state)+' beats · '+state.chords.length+' acordes',929,190,10,C.muted);
    var cols=8,cw=104;
    for(i=0;i<state.chords.length;i++){
        var c=state.chords[i],x=262+(i%cols)*cw,y=202+Math.floor(i/cols)*43;
        button((i+1)+'. '+chordName(c),x,y,cw-6,['select',i],(c.locked?'Bloqueado · ':'')+c.duration+' beats',selected===i,false,36);
        if(c.locked)rect(x+cw-16,y+5,4,4,selected===i?C.bg:C.amber,2);
    }
    if(!state.chords.length)text('Tu próxima idea empieza con un grado. Elegí uno arriba.',278,237,14,C.muted);
    var c=state.chords[selected],disabled=!c;
    button(c&&c.locked?'Desbloquear':'Bloquear',262,294,100,['lock'],'Proteger este acorde al generar',c&&c.locked,disabled);
    button('Duplicar',370,294,76,['duplicate'],'Duplicar acorde',false,disabled);
    button('Eliminar',454,294,76,['remove'],'Eliminar acorde (se puede deshacer)',false,disabled);
    button('<',538,294,29,['reorder',-1],'Mover acorde a la izquierda',false,disabled||selected===0);
    button('>',573,294,29,['reorder',1],'Mover acorde a la derecha',false,disabled||selected===state.chords.length-1);
    button('−',618,294,28,['duration',-0.5],'Acortar medio beat del acorde seleccionado',false,disabled);text(c?c.duration+' beats':'—',655,314,11,C.text);button('+',720,294,28,['duration',0.5],'Alargar medio beat del acorde seleccionado',false,disabled);
    button('Inv. −',762,294,67,['invert',-1],'Inversión descendente',false,disabled);button('Inv. +',837,294,67,['invert',1],'Inversión ascendente',false,disabled);
    button('Color',913,294,65,['extension'],'Cambiar extensión del acorde seleccionado',false,disabled);
    button('Restablecer',986,294,110,['reset'],'Recrear las notas del acorde con el color elegido; deshacer disponible',false,disabled);
    paintRoll();
    text(hover||state.status||'Listo.',24,680,11,C.muted);
    if(help)paintHelp();
    if(technoOpen)paintTechno();
    if(phraseOpen)paintPhrase();
}
function paintRoll(){
    button({chords:'Acordes',melody:'Melodía',bass:'Bajo'}[rollPart]+' ›',262,333,94,['part_cycle'],'Cambiar la capa que dibujás y editás en el piano roll');
    button('Grilla 1/'+Math.round(4/state.grid),362,333,92,['grid'],'Cambiar resolución de la grilla');
    button('H −',466,333,48,['zoomx',-1],'Alejar horizontalmente');button('H +',520,333,48,['zoomx',1],'Acercar horizontalmente');
    button('V −',578,333,48,['zoomy',-1],'Alejar verticalmente');button('V +',632,333,48,['zoomy',1],'Acercar verticalmente');
    button('Ajustar',690,333,66,['fit'],'Mostrar toda la progresión');
    var c=state.chords[selected];
    button('Oct −',766,333,63,['octave',-1],'Bajar el acorde una octava',false,!c);button('Oct +',837,333,63,['octave',1],'Subir el acorde una octava',false,!c);
    button('Borrar notas',910,333,102,['deletenotes'],'Eliminar las notas seleccionadas',false,rollPart==='chords'?!selectedNotes.length:!partSelection.length);
    button('Todas',1020,333,76,['selectall'],'Seleccionar todas las notas de la progresión',false,!state.chords.length);
    var gx=304,gy=393,gw=792,gh=204,rows=Math.max(8,Math.round(24/zoomY)),lo=Quinta.clamp(Math.round(center-rows/2),0,128-rows),rh=gh/rows;
    var duration=timeline(),visible=duration/zoomX;panX=Quinta.clamp(panX,0,duration-visible);
    gridBox={x:gx,y:gy,w:gw,h:gh,low:lo,rows:rows,rh:rh,span:visible,start:panX,duration:duration};
    rect(262,374,834,255,C.panel,5);
    for(var r=0;r<rows;r++){
        var pitch=lo+rows-1-r,y=gy+r*rh,black=[1,3,6,8,10].indexOf(pitch%12)>=0;
        rect(gx,y,gw,rh,black?C.bg:C.panel);line(gx,y,gx+gw,y,C.line,0.4);
        rect(264,y,36,rh,black?C.raised:[0.26,0.29,0.29,1]);
        if(pitch%12===0||rh>15)text(Quinta.names[pitch%12]+(Math.floor(pitch/12)-2),267,y+rh-2,8,black?C.muted:C.text);
    }
    var step=Math.max(state.grid,visible/64);
    for(var t=Math.ceil(panX/step)*step;t<=panX+visible+0.0001;t+=step){
        var x=gx+(t-panX)/visible*gw,strong=Math.abs(t-Math.round(t))<0.001;
        line(x,gy,x,gy+gh,strong?C.line:[0.11,0.13,0.14,1],strong?1:0.5);
        var chordStart=0,atChord=false;
        state.chords.forEach(function(ch){if(Math.abs(chordStart-t)<0.001)atChord=true;chordStart+=ch.duration;});
        if(strong&&!atChord&&gw/visible>=44)text((Math.floor(t/4)+1)+'.'+(Math.round(t)%4+1),x+4,386,9,C.muted);
    }
    var offset=0;
    state.chords.forEach(function(ch,ci){
        if(offset>=panX&&offset<=panX+visible){var bx=gx+(offset-panX)/visible*gw;line(bx,gy,bx,gy+gh,C.amber,1.5);var available=ch.duration/visible*gw,label=(ci+1)+':'+(ch.pedalLabel?'pedal':chordName(ch));text(available<52?String(ci+1):label,bx+4,386,9,C.muted);}
        var notes=drag&&drag.notes?drag.notes[ci]:ch.notes;
        notes.forEach(function(n,i){
            var start=offset+n.start,key=keyFor(ci,i);
            if(n.pitch<lo||n.pitch>=lo+rows||start+n.duration<=panX||start>=panX+visible)return;
            var x=gx+(Math.max(start,panX)-panX)/visible*gw,y=gy+(lo+rows-1-n.pitch)*rh+1;
            var end=gx+(Math.min(start+n.duration,panX+visible)-panX)/visible*gw,w=Math.max(2,end-x-1),sel=selectedNotes.indexOf(key)>=0;
            rect(x,y,w,rh-2,sel?C.green:[0.29,0.47,0.32,1],2);
            if(rollPart!=='chords'){rect(x,y,w,rh-2,C.raised,2);return;}
            if(w>27&&rh>12)text(Quinta.names[n.pitch%12],x+5,y+rh-5,9,sel?C.bg:C.text);
            if(w>12){rect(x+w-10,y+2,9,rh-4,sel?C.dark:C.green,2);line(x+w-6,y+4,x+w-6,y+rh-6,sel?C.green:C.bg,1);}
            noteRects.push({x:x,y:y,w:w,h:rh-2,chord:ci,index:i,key:key,end:end,pitch:n.pitch,start:start});
            var vx=gx+(start-panX)/visible*gw;
            if(vx>=gx&&vx<gx+gw){var vh=n.velocity/127*21;rect(vx,625-vh,4,vh,sel?C.green:C.muted,1);}
        });offset+=ch.duration;
    });
    function drawPart(n,color,role,i){
        if(n.pitch<lo||n.pitch>=lo+rows||n.start+n.duration<=panX||n.start>=panX+visible)return;
        var x=gx+(Math.max(n.start,panX)-panX)/visible*gw,y=gy+(lo+rows-1-n.pitch)*rh+2;
        var end=gx+(Math.min(n.start+n.duration,panX+visible)-panX)/visible*gw;
        var w=Math.max(2,end-x-1),chosen=role===rollPart&&partSelection.indexOf(i)>=0;
        rect(x,y,w,Math.max(2,rh-4),chosen?C.green:color,2);
        if(role===rollPart){
            noteRects.push({x:x,y:y,w:w,h:rh-2,index:i,pitch:n.pitch,start:n.start,key:role+':'+i});
            if(w>13)line(x+w-5,y+1,x+w-5,y+rh-5,C.bg,1);
            var vh=n.velocity/127*21;rect(x,625-vh,4,vh,chosen?C.green:C.muted,1);
        }
    }
    ['melody','bass'].forEach(function(role){
        var notes=role===rollPart&&drag&&drag.partNotes?drag.partNotes:state[role]||[];
        notes.forEach(function(n,i){drawPart(n,role==='melody'?C.amber:[0.50,0.78,0.91,1],role,i);});
    });
    text('VEL',268,618,8,C.muted);
    if(drag&&drag.kind==='marquee'){var sx=Math.min(drag.x,drag.ex),sy=Math.min(drag.y,drag.ey);rect(sx,sy,Math.abs(drag.ex-drag.x),Math.abs(drag.ey-drag.y),[0.68,0.91,0.46,0.12]);}
    if(running&&head>=panX&&head<=panX+visible)line(gx+(head-panX)/visible*gw,gy,gx+(head-panX)/visible*gw,gy+gh,C.green,2);
    button('<',262,637,29,['pan',-1],'Ver beats anteriores',false,zoomX===1,22);button('>',297,637,29,['pan',1],'Ver beats siguientes',false,zoomX===1,22);
    button('↓',337,637,29,['pitchpan',-6],'Ver registro más grave',false,false,22);button('↑',372,637,29,['pitchpan',6],'Ver registro más agudo',false,false,22);
    text('Ctrl + rueda: tiempo · Arrastrar teclado: altura · Shift: selección múltiple',415,652,10,C.muted);
    button(previewNotes?'Escucha: sí':'Escucha: no',861,637,126,['previewtoggle'],'Escuchar notas al seleccionarlas',previewNotes,false,22);
    button('Panic',997,637,99,['panic'],'Detener notas activas',false,false,22);
}
function paintHelp(){
    rect(0,0,W,H,[0,0,0,0.72]);rect(275,145,570,396,C.panel,16);
    text('Un lugar para encontrar tu próxima progresión.',301,185,19,C.text,true);
    var rows=['1. Elegí tonalidad y agregá grados, o generá una progresión.','2. Cargá un sintetizador después de QUINTA y pulsá Play en Live.','3. El piano roll muestra todos los acordes; clic escucha la nota.','4. Ctrl + rueda acerca o aleja el tiempo bajo el puntero.','5. Arrastrá el teclado a derecha/izquierda para cambiar altura.','6. Doble clic agrega; Shift + clic suma; borde cambia duración.','7. Vaciar todo conserva tonalidad y escala; Deshacer recupera.','8. Crear clip usa un slot vacío y cambia a modo clip/entrada.'];
    rows.forEach(function(r,i){text(r,301,220+i*29,12,C.muted);});
    button('Entendido',301,477,518,['help'],'Cerrar ayuda',true);
}
function paintTechno(){
    rect(0,0,W,H,[0,0,0,0.78]);rect(156,54,808,584,C.panel,15);
    text('TECHNO · BAJO PEDAL',180,87,19,C.text,true);
    button('Cerrar',870,65,72,['bass_close'],'Cerrar el laboratorio');
    text('Armonías y melodías sobre el bajo MIDI que ya tenés en Live.',180,111,12,C.muted);
    text('RECIBIR BAJO DE',180,145,10,C.muted,true);
    var tracks=state.bassTracks||[],track=tracks[state.bassTrack],clips=state.bassClips||[];
    button('◀',180,155,38,['bass_track_cycle',-1],'Pista MIDI anterior',false,!tracks.length);
    button(track?track.name:'Buscar pistas MIDI',225,155,285,['bass_tracks'],'Actualizar la lista de pistas MIDI');
    button('▶',516,155,38,['bass_track_cycle',1],'Pista MIDI siguiente',false,!tracks.length);
    text('CLIP',580,145,10,C.muted,true);
    button('◀',580,155,38,['bass_clip_cycle',-1],'Clip anterior',false,!track);
    button(state.bassClip<0?'El que suena':clips[state.bassClip]?clips[state.bassClip].name:'Elegí un clip',625,155,250,['bass_clip_cycle',1],'Elegir el clip; por defecto el que suena',false,!track);
    button('▶',881,155,38,['bass_clip_cycle',1],'Clip siguiente',false,!track);
    text('TRAMO DEL CLIP · EN BEATS',180,212,10,C.muted,true);
    button('−',180,224,35,['bass_region','start',-1],'Inicio cuatro beats antes');
    text('Desde '+(state.bassStart||0),226,245,12,C.text);
    button('+',320,224,35,['bass_region','start',1],'Inicio cuatro beats después');
    button('−',388,224,35,['bass_region','length',-1],'Cuatro beats menos');
    text('Duración '+(state.bassLength||16),434,245,12,C.text);
    button('+',550,224,35,['bass_region','length',1],'Cuatro beats más');
    button('Leer bajo de Live',610,224,309,['bass_read'],'Leer las notas activas del clip y tramo',true,!track);
    var info=state.bassInfo;
    rect(180,270,739,67,C.raised,6);
    text(info?'Detectado: '+Quinta.names[info.pitch]+' · '+info.notes+' notas · '+Math.round(info.share*100)+' % en esta nota':'Leé el clip o elegí la nota pedal manualmente.',195,294,13,C.text,true);
    text(info&&info.moving?'Varias notas estructurales: acotá el tramo o indicá la nota pedal.':info?'Fuente: '+info.track+' · '+info.clip:'El bajo de Live seguirá sonando en su propia pista.',195,318,11,info&&info.moving?C.amber:C.muted);
    button('−',180,349,35,['bass_pitch_delta',-1],'Nota pedal anterior');
    text('NOTA PEDAL: '+Quinta.names[info?info.pitch:state.root],226,370,12,C.text,true);
    button('+',360,349,35,['bass_pitch_delta',1],'Nota pedal siguiente');
    button('Usar tonalidad actual',410,349,180,['bass_pitch',state.root],'Elegir manualmente la tónica actual');
    text('SENSACIÓN',180,416,10,C.muted,true);
    var moods=Quinta.pedalMoods.concat(['Cualquiera']);
    moods.forEach(function(m,i){var x=180+(i%4)*185,y=428+Math.floor(i/4)*37;button(m,x,y,176,['bass_mood',i===6?-1:i],'Elegir sensación de la armonía',state.bassMood===(i===6?-1:i));});
    text('ACORDES',180,516,10,C.muted,true);
    button('2 acordes',245,497,100,['bass_count',2],'Generar dos colores',state.bassCount===2);
    button('4 acordes',352,497,100,['bass_count',4],'Generar cuatro colores',state.bassCount!==2);
    text('PRESETS',180,547,10,C.muted,true);
    var presets=Quinta.pedalPresets(state.bassMood<0?1:state.bassMood);
    presets.forEach(function(p,i){button(p.name,180+i*144,555,136,['bass_generate',i],'Crear '+p.name+' sobre el bajo pedal');});
    button('Generar variante',770,555,149,['bass_generate',-1],'Generar una secuencia nueva dentro de la sensación elegida',true);
    button('Actualizar desde Live',180,595,190,['bass_confirm'],'Volver a leer el clip; pide confirmación',false,!info||info.track==='Manual');
    button('Crear guía melódica',391,595,190,['bass_melody'],'Agregar una frase breve con notas de apoyo',false,!state.pedal);
    text(state.status||'',180,631,11,C.amber);
    if(confirmRefresh){
        rect(156,54,808,584,[0,0,0,0.78]);rect(330,270,460,150,C.raised,12);
        text('¿Actualizar desde Live?',352,307,18,C.text,true);
        text('Si cambia la nota, se rehace la armonía. Podés deshacer.',352,337,11,C.muted);
        button('Cancelar',352,365,180,['bass_cancel_refresh'],'Conservar la lectura actual');
        button('Sí, actualizar',545,365,220,['bass_do_refresh'],'Volver a leer el clip y adaptar la armonía',true);
    }
}
function coords(x,y){return [x*W/(box.rect[2]-box.rect[0]),y*H/(box.rect[3]-box.rect[1])];}
function paintPhrase(){
    hit=[];gridBox=null;noteRects=[];
    rect(0,0,W,H,[0,0,0,0.82]);rect(146,54,828,586,C.panel,14);
    text('Arreglar la progresión',174,98,22,C.text,true);
    button('Cerrar',858,70,86,['phrase_close'],'Volver al editor y descartar la toma en escucha');
    var o=phraseOptions,harmony=o.role==='harmony',progression=o.role==='progression';
    ['Progresión','Melodía','Bajo','Armonizar melodía'].forEach(function(label,i){
        var role=['progression','melody','bass','harmony'][i];button(label,174+i*193,123,183,['phrase_setting','role',role],'Elegir '+label,o.role===role);
    });
    if(harmony){
        text('MELODÍA DE ORIGEN',174,195,11,C.muted,true);
        button('Melodía del dispositivo',174,213,260,['phrase_setting','useClip',0],'Usar las notas guardadas en esta instancia',!o.useClip);
        button('Clip MIDI seleccionado en Live',444,213,365,['phrase_setting','useClip',1],'Lee las notas del loop del clip visible en la vista de detalle',o.useClip);
        text('Usar toma guarda estos acordes y la melodía de origen en el dispositivo.',174,290,13,C.text);
    }else{
        if(!progression){
        text('INTERPRETACIÓN',174,187,10,C.muted,true);
        button('Plugg',174,201,110,['phrase_setting','style','plugg'],'Frase sincopada',o.style==='plugg');
        button('Techno',292,201,110,['phrase_setting','style','techno'],'Frase repetida',o.style==='techno');
        button('Registro: '+['grave','medio','agudo'][o.octave+1],422,201,155,['phrase_setting','octave',(o.octave+2)%3-1],'Cambiar la octava del arreglo');
        button('Final: '+(o.target<0?'automático':Quinta.names[o.target]),587,201,166,['phrase_setting','target',(o.target+2)%13-1],'Elegir la nota de llegada');
        }else text('Elegí un cierre. Los acordes editados o bloqueados se conservan.',174,222,12,C.text);
        button('Otro motivo',772,201,168,['phrase_seed'],'Cambiar el motivo de partida');
        text('TRAMO A VARIAR',174,268,10,C.muted,true);
        ['Frase completa','Conservar comienzo','Acorde elegido','Tramo libre'].forEach(function(label,i){
            var scope=['all','ending','chord','range'][i];
            button(label,174+i*194,280,183,['phrase_setting','scope',scope],'Variar '+label,o.scope===scope);
        });
        if(!progression)button(o.keepRhythm?'Ritmo fijo':'Fijar ritmo',174,323,172,['phrase_setting','keepRhythm',o.keepRhythm?0:1],'Variar las notas manteniendo el ritmo existente',o.keepRhythm);
        if(o.scope==='range'){
            button('−',363,323,30,['phrase_setting','from',Math.max(0,o.from-1)],'Comenzar un beat antes');
            text('Inicio '+o.from,405,344,12,C.text);button('+',486,323,30,['phrase_setting','from',Math.min(o.end-1,o.from+1)],'Comenzar un beat después');
            button('−',545,323,30,['phrase_setting','end',Math.max(o.from+1,o.end-1)],'Terminar un beat antes');
            text('Fin '+o.end,590,344,12,C.text);button('+',670,323,30,['phrase_setting','end',Math.min(256,o.end+1)],'Terminar un beat después');
        }
    }
    text('ESCUCHAR CON EL TRANSPORTE DE LIVE',174,398,11,C.muted,true);
    (harmony?['Estable','Relativa','Contraste']:progression?['Resolver','Dejar abierto','Giro al sexto grado']:['Volver a casa','Dejar tensión','Dejar aire']).forEach(function(label,i){
        button(label,174+i*258,411,246,['phrase_listen',i],'Escuchar esta toma con la progresión',state.hasPhraseDraft&&phraseTake===i);
    });
    if((harmony||progression)&&state.hasPhraseDraft)text(state.chords.map(chordName).join('  ·  ').slice(0,95),174,474,13,C.text);
    else text('Melodía en ámbar y bajo en azul en el piano roll.',174,474,12,C.muted);
    button('Usar toma',174,496,198,['phrase_keep'],'Guardar la toma y volver al editor',true,!state.hasPhraseDraft);
    button('Original',383,496,143,['phrase_original'],'Volver a escuchar el original',false,!state.hasPhraseDraft);
    if(!harmony&&!progression)button('Crear clip de la parte guardada',541,496,399,['phrase_export'],'Exportar sólo esta parte a un slot vacío',false,state.hasPhraseDraft||!(state[o.role]||[]).length||!state.ready);
    text(state.status||'',174,583,12,C.amber);
}
function inside(r,x,y){return x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;}
function localAction(a){
    var op=a[0];
    if(op==='part_cycle'){
        var roles=['chords','melody','bass'];rollPart=roles[(roles.indexOf(rollPart)+1)%3];
        partSelection=[];selectedNotes=[];drag=null;
        if(rollPart==='chords')fitPitch();else{var notes=state[rollPart]||[];center=notes.length?notes[0].pitch:rollPart==='bass'?41:72;}
        mgraphics.redraw();return;
    }
    if(rollPart!=='chords'&&['selectall','deletenotes','octave'].indexOf(op)>=0){
        var part=Quinta.clone(state[rollPart]||[]);
        if(op==='selectall'){partSelection=part.map(function(_,i){return i;});mgraphics.redraw();return;}
        if(op==='deletenotes'){part=part.filter(function(_,i){return partSelection.indexOf(i)<0;});partSelection=[];}
        if(op==='octave')part.forEach(function(n,i){if(!partSelection.length||partSelection.indexOf(i)>=0)n.pitch=Quinta.clamp(n.pitch+12*a[1],0,127);});
        send('editpart',rollPart,JSON.stringify(part));return;
    }
    if(op==='phrase_open'){phraseOpen=true;phraseTake=-1;phraseOptions.seed=Math.floor(Math.random()*120);drag=null;mgraphics.redraw();return;}
    if(op==='phrase_seed'){phraseOptions.seed=(phraseOptions.seed+1+Math.floor(Math.random()*11))%120;phraseOptions.take=0;phraseTake=0;send('phrase_take',JSON.stringify(phraseOptions));return;}
    if(op==='phrase_close'||op==='phrase_original'){phraseOpen=op==='phrase_original';phraseTake=-1;send('phrase_cancel');mgraphics.redraw();return;}
    if(op==='phrase_setting'){phraseOptions[a[1]]=a[2];phraseTake=-1;send('phrase_cancel');mgraphics.redraw();return;}
    if(op==='phrase_listen'){phraseOptions.take=a[1];phraseTake=a[1];send('phrase_take',JSON.stringify(phraseOptions));return;}
    if(op==='phrase_keep'){send('phrase_apply');phraseOpen=false;selectedNotes=[];mgraphics.redraw();return;}
    if(op==='phrase_export'){send('clip',phraseOptions.role);return;}
    if(op==='bass_open'){technoOpen=true;send('bass_tracks');mgraphics.redraw();return;}
    if(op==='bass_close'){technoOpen=false;confirmRefresh=false;mgraphics.redraw();return;}
    if(op==='bass_confirm'){confirmRefresh=true;mgraphics.redraw();return;}
    if(op==='bass_cancel_refresh'){confirmRefresh=false;mgraphics.redraw();return;}
    if(op==='bass_do_refresh'){confirmRefresh=false;send('bass_refresh');mgraphics.redraw();return;}
    if(op==='bass_track_cycle'){var nt=(state.bassTracks||[]).length;if(nt)send('bass_track',Quinta.mod((state.bassTrack<0?0:state.bassTrack)+a[1],nt));return;}
    if(op==='bass_clip_cycle'){var nc=(state.bassClips||[]).length,cur=typeof state.bassClip==='number'?state.bassClip:-1;send('bass_clip',Quinta.mod(cur+1+a[1],nc+1)-1);return;}
    if(op==='bass_pitch_delta'){send('bass_pitch',Quinta.mod((state.bassInfo?state.bassInfo.pitch:state.root)+a[1],12));return;}
    if(op==='bass_generate'){selectedNotes=[];send.apply(this,a);return;}
    if(op==='help'){help=!help;mgraphics.redraw();return;}
    if(op==='previewtoggle'){previewNotes=!previewNotes;if(!previewNotes)send('previewoff');mgraphics.redraw();return;}
    if(op==='clear'){selectedNotes=[];panX=0;zoomX=1;center=60;zoomY=1;send('clear');return;}
    if(op==='zoomx'){zoomX=Quinta.clamp(zoomX*Math.pow(2,a[1]),1,timeline());}
    else if(op==='zoomy'){zoomY=Quinta.clamp(zoomY*Math.pow(1.5,a[1]),0.5,3);}
    else if(op==='fit'){zoomX=1;panX=0;fitPitch();}
    else if(op==='pan'){panX+=a[1]*gridBox.span/2;}
    else if(op==='pitchpan'){center=Quinta.clamp(center+a[1],0,127);}
    else if(op==='selectall'){selectedNotes=[];state.chords.forEach(function(c,ci){c.notes.forEach(function(n,i){selectedNotes.push(keyFor(ci,i));});});}
    else if(op==='deletenotes'){var all=state.chords.map(function(c,ci){return c.notes.filter(function(n,i){return selectedNotes.indexOf(keyFor(ci,i))<0;});});selectedNotes=[];editAll(all);}
    else {if(op==='remove'||op==='duplicate'||op==='generate'||op==='reorder'||op==='add')selectedNotes=[];send.apply(this,a);return;}
    mgraphics.redraw();
}
function onclick(x,y,but,mod1,shift){
    var p=coords(x,y);x=p[0];y=p[1];
    for(var i=hit.length-1;i>=0;i--)if(inside(hit[i],x,y)){if(help&&hit[i].action[0]!=='help')return;if(technoOpen&&!confirmRefresh&&hit[i].action[0].indexOf('bass_')!==0)return;if(confirmRefresh&&['bass_do_refresh','bass_cancel_refresh'].indexOf(hit[i].action[0])<0)return;if(!hit[i].disabled)localAction(hit[i].action);return;}
    if(compact||help||technoOpen||phraseOpen||!gridBox)return;
    var g=gridBox;
    if(x>=264&&x<=300&&y>=g.y&&y<=g.y+g.h){
        var row=Math.min(g.rows-1,Math.floor((y-g.y)/g.rh));
        drag={kind:'pitchzoom',x:x,y:y,zoom:zoomY,pitch:g.low+g.rows-1-row};return;
    }
    if(rollPart!=='chords'){
        var velocity=y>=600&&y<=629,hitNote=null,distance=Infinity;
        for(i=noteRects.length-1;i>=0;i--){
            var rectNote=noteRects[i],dx=Math.abs(x-rectNote.x);
            if(velocity&&x>=g.x&&x<=g.x+g.w&&dx<distance){hitNote=rectNote;distance=dx;}
            if(!velocity&&inside(rectNote,x,y)){hitNote=rectNote;break;}
        }
        if(hitNote){
            var idx=partSelection.indexOf(hitNote.index);
            if(shift&&idx>=0)partSelection.splice(idx,1);else if(idx<0)partSelection=shift?partSelection.concat(hitNote.index):[hitNote.index];
            audition([hitNote.pitch]);var original=Quinta.clone(state[rollPart]);
            drag={kind:'part',mode:velocity?'velocity':x>=hitNote.x+hitNote.w-Math.min(10,hitNote.w/3)?'resize':'move',x:x,y:y,original:original,partNotes:Quinta.clone(original)};
        }else if(inside(g,x,y))drag={kind:'partSelect',x:x,y:y,previous:shift?partSelection.slice():[]};
        mgraphics.redraw();return;
    }
    for(i=noteRects.length-1;i>=0;i--)if(inside(noteRects[i],x,y)){
        var r=noteRects[i],idx=selectedNotes.indexOf(r.key);
        if(shift){if(idx<0)selectedNotes.push(r.key);else selectedNotes.splice(idx,1);}else if(idx<0)selectedNotes=[r.key];
        send('select',r.chord);audition([r.pitch]);
        drag={kind:x>=r.x+r.w-12?'resize':'move',x:x,y:y,original:state.chords.map(function(c){return Quinta.clone(c.notes);}),notes:state.chords.map(function(c){return Quinta.clone(c.notes);})};mgraphics.redraw();return;
    }
    if(x>=g.x&&x<=g.x+g.w&&y>=600&&y<=629){
        var nearest=null,distance=Infinity;noteRects.forEach(function(r){var dx=Math.abs(x-(g.x+(r.start-g.start)/g.span*g.w));if(dx<distance){distance=dx;nearest=r;}});
        if(nearest){if(selectedNotes.indexOf(nearest.key)<0)selectedNotes=[nearest.key];send('select',nearest.chord);drag={kind:'velocity',x:x,y:y,original:state.chords.map(function(c){return Quinta.clone(c.notes);}),notes:state.chords.map(function(c){return Quinta.clone(c.notes);})};ondrag(x*(box.rect[2]-box.rect[0])/W,y*(box.rect[3]-box.rect[1])/H,1);}
    }else if(inside(g,x,y)){if(!shift)selectedNotes=[];drag={kind:'marquee',x:x,y:y,ex:x,ey:y,previous:selectedNotes.slice()};mgraphics.redraw();}
}
function ondrag(x,y,but){
    if(!drag)return;var p=coords(x,y);x=p[0];y=p[1];var g=gridBox;
    if(drag.kind==='partSelect'){
        partSelection=drag.previous.slice();
        noteRects.forEach(function(r){if(r.x<Math.max(x,drag.x)&&r.x+r.w>Math.min(x,drag.x)&&r.y<Math.max(y,drag.y)&&r.y+r.h>Math.min(y,drag.y)&&partSelection.indexOf(r.index)<0)partSelection.push(r.index);});
        if(!but)drag=null;mgraphics.redraw();return;
    }
    if(drag.kind==='part'){
        var dt=Math.round((x-drag.x)/g.w*g.span/state.grid)*state.grid,dp=Math.round((drag.y-y)/g.rh);
        var limit=Quinta.length(state);
        drag.partNotes=Quinta.clone(drag.original);
        partSelection.forEach(function(i){
            var n=drag.partNotes[i];
            if(drag.mode==='move'){n.start=Quinta.clamp(n.start+dt,0,Math.max(0,limit-n.duration));n.pitch=Quinta.clamp(n.pitch+dp,0,127);}
            if(drag.mode==='resize')n.duration=Quinta.clamp(n.duration+dt,0.03125,Math.max(0.03125,limit-n.start));
            if(drag.mode==='velocity')n.velocity=Quinta.clamp(Math.round((625-y)/21*127),1,127);
        });
        if(!but){var take=drag;drag=null;if(JSON.stringify(take.partNotes)!==JSON.stringify(take.original))send('editpart',rollPart,JSON.stringify(take.partNotes));}
        mgraphics.redraw();return;
    }
    if(drag.kind==='pitchzoom'){
        if(!but){drag=null;return;}
        zoomY=Quinta.clamp(drag.zoom*Math.exp((x-drag.x)/150),0.5,3);
        var rows=Math.max(8,Math.round(24/zoomY)),row=Math.min(rows-1,Math.floor((drag.y-g.y)/(g.h/rows)));
        center=Quinta.clamp(drag.pitch-rows+1+row+rows/2,0,127);mgraphics.redraw();return;
    }
    if(drag.kind==='marquee'){
        drag.ex=Quinta.clamp(x,g.x,g.x+g.w);drag.ey=Quinta.clamp(y,g.y,g.y+g.h);
        selectedNotes=drag.previous.slice();var x1=Math.min(drag.x,drag.ex),x2=Math.max(drag.x,drag.ex),y1=Math.min(drag.y,drag.ey),y2=Math.max(drag.y,drag.ey);
        noteRects.forEach(function(r){if(r.x<x2&&r.x+r.w>x1&&r.y<y2&&r.y+r.h>y1&&selectedNotes.indexOf(r.key)<0)selectedNotes.push(r.key);});
        for(var k=noteRects.length-1;k>=0;k--){var r=noteRects[k];if(inside(r,x,y)&&lastScrub!==r.key){lastScrub=r.key;audition([r.pitch]);break;}}
    }else{
        var dt=Math.round((x-drag.x)/g.w*g.span/state.grid)*state.grid,dp=Math.round((drag.y-y)/g.rh),dl=dt,minDt=-Infinity,maxDt=Infinity,minDp=-Infinity,maxDp=Infinity,minDl=-Infinity,maxDl=Infinity;
        selectedNotes.forEach(function(key){var parts=key.split(':'),ci=Number(parts[0]),n=drag.original[ci][Number(parts[1])],c=state.chords[ci];if(!n)return;
            if(drag.kind==='move'){minDt=Math.max(minDt,-n.start);maxDt=Math.min(maxDt,c.duration-n.start-n.duration);minDp=Math.max(minDp,-n.pitch);maxDp=Math.min(maxDp,127-n.pitch);}
            else if(drag.kind==='resize'){minDl=Math.max(minDl,0.03125-n.duration);maxDl=Math.min(maxDl,c.duration-n.start-n.duration);}
        });
        if(drag.kind==='move'){dt=Quinta.clamp(dt,minDt,maxDt);dp=Quinta.clamp(dp,minDp,maxDp);}
        if(drag.kind==='resize')dl=Quinta.clamp(dl,minDl,maxDl);
        drag.notes=Quinta.clone(drag.original);selectedNotes.forEach(function(key){var parts=key.split(':'),notes=drag.notes[Number(parts[0])],n=notes&&notes[Number(parts[1])];if(!n)return;if(drag.kind==='move'){n.start+=dt;n.pitch+=dp;}else if(drag.kind==='resize')n.duration+=dl;else if(drag.kind==='velocity')n.velocity=Quinta.clamp(Math.round((625-y)/21*127),1,127);});
    }
    if(!but){var completed=drag;drag=null;lastScrub='';if(completed.notes&&JSON.stringify(completed.notes)!==JSON.stringify(completed.original))editAll(completed.notes);}
    mgraphics.redraw();
}
function ondblclick(x,y){
    if(compact||help||technoOpen||phraseOpen||!gridBox||!state.chords.length)return;var p=coords(x,y);x=p[0];y=p[1];var g=gridBox;
    if(!inside(g,x,y))return;
    for(var i=0;i<noteRects.length;i++)if(inside(noteRects[i],x,y))return;
    if(rollPart!=='chords'){
        var part=Quinta.clone(state[rollPart]||[]),t=Math.floor((g.start+(x-g.x)/g.w*g.span)/state.grid)*state.grid;
        var len=Math.min(state.grid,Quinta.length(state)-t);if(len<=0)return;
        var note=g.low+g.rows-1-Math.min(g.rows-1,Math.floor((y-g.y)/g.rh));
        part.push({pitch:note,start:t,duration:len,velocity:90});partSelection=[part.length-1];
        drag=null;send('editpart',rollPart,JSON.stringify(part));audition([note]);return;
    }
    var beat=g.start+(x-g.x)/g.w*g.span,offset=0,ci=-1;
    for(i=0;i<state.chords.length;i++){if(beat<offset+state.chords[i].duration){ci=i;break;}offset+=state.chords[i].duration;}
    if(ci<0)return;var c=state.chords[ci],all=state.chords.map(function(ch){return Quinta.clone(ch.notes);}),notes=all[ci],start=Math.floor((beat-offset)/state.grid)*state.grid;
    if(notes.length>=128)return;start=Quinta.clamp(start,0,c.duration-0.03125);
    var pitch=g.low+g.rows-1-Math.min(g.rows-1,Math.floor((y-g.y)/g.rh));
    notes.push({pitch:pitch,start:start,duration:Math.min(state.grid,c.duration-start),velocity:96});
    selectedNotes=[keyFor(ci,notes.length-1)];drag=null;send('select',ci);editAll(all);audition([pitch]);
}
function onwheel(x,y,scrollx,scrolly,mod1){
    if(compact||help||!gridBox||!mod1||!scrolly)return;var p=coords(x,y),g=gridBox;
    if(!inside(g,p[0],p[1]))return;
    var ratio=Quinta.clamp((p[0]-g.x)/g.w,0,1),beat=g.start+ratio*g.span;
    zoomX=Quinta.clamp(zoomX*Math.pow(1.2,scrolly),1,Math.max(1,g.duration));
    var span=g.duration/zoomX;panX=Quinta.clamp(beat-ratio*span,0,g.duration-span);mgraphics.redraw();
}
function onidle(x,y){var p=coords(x,y),next='',over=null;for(var i=hit.length-1;i>=0;i--)if(inside(hit[i],p[0],p[1])){next=hit[i].hint;break;}if(!next&&!compact&&!help&&!technoOpen){for(i=noteRects.length-1;i>=0;i--)if(inside(noteRects[i],p[0],p[1])){over=noteRects[i];next=p[0]>=over.x+over.w-12?'⇔ Arrastrar borde: cambiar duración':'Nota '+Quinta.names[over.pitch%12];break;}}if(over&&selectedNotes.indexOf(over.key)>=0&&lastScrub!==over.key){lastScrub=over.key;audition([over.pitch]);}if(!over)lastScrub='';if(next!==hover){hover=next;mgraphics.redraw();}}
function onidleout(){hover='';lastScrub='';mgraphics.redraw();}
function onresize(){mgraphics.redraw();}
