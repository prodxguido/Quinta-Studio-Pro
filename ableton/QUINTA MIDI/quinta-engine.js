/* QUINTA MIDI musical model. ES5: shared by Max js and the offline tests. */
var QuintaPhrase = (function () {
    var grooves = {
        plugg: [[0, 0.75, 2.5], [0.5, 1.25, 3], [0, 1.5, 2.25, 3.5]],
        techno: [[0.5, 1.5, 2.5, 3.5], [0.75, 2.25, 3.25], [0.5, 2, 3.5]]
    };
    var contours = [[0, 3, 2, 5], [4, 2, 0, 3], [0, 0, 5, 3], [3, 5, 2, 0]];
    function pc(n) { return (n % 12 + 12) % 12; }
    function nearest(tones, target, low, high) {
        var best = low, distance = Infinity;
        for (var p = low; p <= high; p++) {
            if (tones.indexOf(pc(p)) < 0) continue;
            var d = Math.abs(p - target);
            if (d < distance) { best = p; distance = d; }
        }
        return best;
    }
    // Chord spans are absolute in beats. Rests in the harmony stay silent.
    function at(spans, t) {
        for (var i = 0; i < spans.length; i++)
            if (t >= spans[i].start && t < spans[i].start + spans[i].len) return spans[i];
        return null;
    }
    function arrange(spans, opts) {
        var from = opts.from, end = opts.end, seed = opts.seed, take = opts.take;
        var bass = opts.role === 'bass', low = (bass ? 32 : 60) + (opts.octave || 0) * 12;
        var high = low + (bass ? 18 : 24), scale = opts.scale.map(function(p){return pc(p + opts.key);});
        var grid = grooves[opts.style][seed % 3], shape = contours[Math.floor(seed / 3) % contours.length];
        var original = opts.notes || [], result = original.filter(function(n){return n.start < from || n.start >= end;});
        var heldUntil = result.reduce(function(t,n){return n.start < from ? Math.max(t,n.start+n.duration) : t;},from);
        var slots = [], lastBar = Math.max(0,Math.ceil(end / 4)-1);
        var bassPatterns=opts.style==='techno'?[[0.5,1.5,2.5,3.5],[0,1.5,2.75],[0.5,1.75,3.5]]:[[0,1.5,3],[0,2.25,3.5],[0.75,2,3]];
        var bassGrid=bassPatterns[seed%3],baseRegister=low+6+Math.floor(seed/12)%5;
        if (opts.keepRhythm) {
            original.forEach(function(n){if(n.start >= from && n.start < end) slots.push(n);});
            if (!slots.length) throw Error('El tramo elegido necesita notas para conservar su ritmo.');
        } else {
            for (var bar = Math.floor(from / 4); bar * 4 < end; bar++) {
                var attacks = bass ? bassGrid : grid;
                if (bar === lastBar && take === 2) attacks = attacks.slice(0,1);
                attacks.forEach(function(beat,index){
                    var t = bar * 4 + beat;
                    if(t >= from && t < end && t >= heldUntil)
                        slots.push({start:t,duration:Math.min(bass ? 0.68 : 0.8, (attacks[index+1] || 4)-beat),velocity:index ? 78 : 95});
                });
            }
            if(!slots.length && heldUntil < end) slots.push({start:heldUntil,duration:end-heldUntil,velocity:88});
        }
        var home = spans.filter(function(h){return h.pitches.length;})[0];
        if (!home) throw Error('Agregá acordes con notas para crear un arreglo.');
        slots.forEach(function(n,i){
            var h = at(spans,n.start);
            if(!h || !h.pitches.length){if(opts.keepRhythm)result.push(n);return;}
            var tones = h.pitches.map(pc), bar = Math.floor(n.start / 4);
            var step = opts.keepRhythm ? i : Math.max(0,(bass ? bassGrid : grid).indexOf(n.start % 4));
            var target = baseRegister + shape[step % shape.length] + (bar % 2 ? 2 : 0);
            var allowed = step % 3 === 1 && !bass ? scale : tones;
            if (bass) {
                allowed = step % 3 === 2 ? tones : [pc(h.root)];
                target = baseRegister + (step % 3 === 2 ? shape[1]+3 : 0);
            }
            if (bar === lastBar || opts.keepRhythm) target += [0,5,-3][take];
            if (i === slots.length-1) {
                allowed = take === 0 ? [pc(home.root)] : take === 1 ? [scale[6]] : [pc(h.root)];
                if (opts.target >= 0) allowed = [opts.target];
            }
            var dur = opts.keepRhythm ? n.duration : Math.min(n.duration,end-n.start,h.start+h.len-n.start);
            result.push({start:n.start,duration:dur,velocity:n.velocity,pitch:nearest(allowed,target,low,high)});
        });
        return result.sort(function(a,b){return a.start-b.start;});
    }
    // Score complete paths. Sustained notes contribute to both sides of a barline.
    function harmonize(notes, key, scale, end, take) {
        if (!notes.length || !(end > 0)) throw Error('Elegí una melodía con notas.');
        var triads = scale.map(function(_,d){return [0,2,4].map(function(i){return pc(key+scale[(d+i)%7]);});});
        var count = Math.ceil(end/4), emissions=[];
        for(var measure=0;measure<count;measure++)emissions.push([0,0,0,0,0,0,0]);
        notes.forEach(function(n){
            var first=Math.max(0,Math.floor(n.start/4)),last=Math.min(count,Math.ceil((n.start+n.duration)/4));
            for(var b=first;b<last;b++){
                var start=b*4,stop=Math.min(end,start+4);
                var overlap=Math.min(stop,n.start+n.duration)-Math.max(start,n.start);
                var weight=overlap*(n.start<=start || n.start%2===0 ? 1.5 : 1);
                triads.forEach(function(tones,d){emissions[b][d]+=weight*(tones.indexOf(pc(n.pitch))>=0 ? 2 : -1);});
            }
        });
        var alternatives=[];
        for(var version=0;version<=take;version++) alternatives.push(choosePath(version));
        return alternatives[take];
        function choosePath(version){
            var weights=[[0,3,4,5,1,2,6],[5,1,3,0,2,4,6],[3,2,5,4,0,1,6]][version];
            var paths=[{score:0,degrees:[]}];
            function descending(a,b){return b.score-a.score;}
            for(var bar=0;bar<count;bar++){
                var next=[];
                for(var d=0;d<7;d++){
                    var score=emissions[bar][d]+(6-weights.indexOf(d))*0.5;
                    alternatives.forEach(function(path){if(path[bar]===d)score-=2.5;});
                    var candidates=paths.map(function(prior){
                        var previous=prior.degrees[bar-1],movement=0;
                        if(bar)movement=pc(triads[d][0]-triads[previous][0]);
                        var transition=bar===0?0:previous===d?-1.2:movement===5?0.7:0.2;
                        return {score:prior.score+score+transition,degrees:prior.degrees.concat(d)};
                    });
                    next=next.concat(candidates.sort(descending).slice(0,version+1));
                }
                paths=next;
            }
            var used=alternatives.map(function(path){return path.join(',');});
            return paths.sort(descending).filter(function(p){return used.indexOf(p.degrees.join(','))<0;})[0].degrees;
        }
    }
    function progression(count,seed,take){
        var openings=[[0,5,3,4],[5,3,0,4],[0,2,5,3],[3,1,5,4],[0,3,2,5],[1,4,0,3]];
        var endings=[[4,0],[1,4],[0,5]],opening=openings[seed%openings.length],degrees=[];
        for(var i=0;i<count;i++)degrees.push(opening[i%opening.length]);
        if(count>2)degrees[count-2]=endings[take][0];
        degrees[count-1]=endings[take][1];
        return degrees;
    }
    return {arrange:arrange,harmonize:harmonize,progression:progression};
}());
var Quinta = (function () {
    var scales = [[0,2,4,5,7,9,11],[0,2,3,5,7,8,10],[0,2,3,5,7,9,10],[0,2,4,6,7,9,11],[0,2,4,5,7,9,10],[0,2,3,5,7,8,11],[0,1,3,5,7,8,10]];
    var modes = ['Mayor','Menor','Dórico','Lidio','Mixolidio','Menor arm.','Frigio'];
    var names = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    var romans = ['I','II','III','IV','V','VI','VII'];
    function clone(v) { return JSON.parse(JSON.stringify(v)); }
    function clamp(v,a,b) { return Math.max(a,Math.min(b,v)); }
    function mod(v,n) { return ((v%n)+n)%n; }
    function integer(v,a,b) { return typeof v === 'number' && isFinite(v) && v%1===0 && v>=a && v<=b; }
    function num(v,a,b) { return typeof v === 'number' && isFinite(v) && v>=a && v<=b; }
    function pitches(s,d,ext) {
        var result=[], scale=scales[s.mode], base=48+s.root, count=ext===0?3:ext===1?4:5;
        for(var i=0;i<count;i++){var step=d+i*2;result.push(base+scale[step%7]+12*Math.floor(step/7));}
        return result;
    }
    function chord(s,d) {
        return {degree:d,duration:4,extension:s.complexity,locked:false,edited:false,notes:pitches(s,d,s.complexity).map(function(p){return {pitch:p,start:0,duration:3.875,velocity:96};})};
    }
    function initial() {
        var s={version:1,root:0,mode:0,complexity:1,count:4,grid:0.25,register:0,enabled:true,chords:[],melody:[]};
        [0,5,3,4].forEach(function(d){s.chords.push(chord(s,d));});return s;
    }
    function length(s) { return s.chords.reduce(function(t,c){return t+c.duration;},0); }
    function flatten(s) {
        var out=[],offset=0;
        s.chords.forEach(function(c,ci){c.notes.forEach(function(n,ni){out.push({id:ci+':'+ni,pitch:n.pitch,start:offset+n.start,duration:n.duration,velocity:n.velocity});});offset+=c.duration;});
        (s.melody||[]).forEach(function(n,i){out.push({id:'melody:'+i,pitch:n.pitch,start:n.start,duration:n.duration,velocity:n.velocity});});
        (s.bass||[]).forEach(function(n,i){out.push({id:'bass:'+i,pitch:n.pitch,start:n.start,duration:n.duration,velocity:n.velocity});});
        return out;
    }
    function label(s,c) {
        var p=pitches(s,c.degree,c.extension), third=p[1]-p[0], fifth=p[2]-p[0];
        var quality=fifth===6?'dim':fifth===8?'aug':third===3?'m':'';
        if(c.extension>0)quality+=p[3]-p[0]===11?'maj7':fifth===6&&p[3]-p[0]===9?'7':'7';
        if(c.extension===2)quality+='(9)';
        return names[mod(p[0],12)]+quality;
    }
    var pedalMoods=['Hipnótico','Melancólico','Oscuro','Luminoso','Tenso','Eufórico'];
    var pedalModes=[1,1,6,2,6,0];
    var pedalColors=[
        [[3,7],[3,7,10],[3,5,10],[3,7]],
        [[3,7],[3,8],[5,8],[5,10,14]],
        [[1,5,8],[1,5,7],[1,8,10],[1,5,8]],
        [[3,7,9],[5,9,12],[2,7,9],[3,7,9]],
        [[1,5,10],[1,7,10],[3,8,10],[1,5,10]],
        [[4,7,11],[4,9,12],[5,9,12],[4,7,11]]
    ];
    function pedalPresets(mood){
        var names=['Pulso','Ascenso','Descenso','Suspensión'];
        return names.map(function(name,i){return {name:name,order:[[0,1,2,3],[0,2,1,3],[3,2,1,0],[0,1,3,2]][i]};});
    }
    function pedalChord(s,mood,slot,duration){
        var colors=pedalColors[mood][slot],base=60+s.root;
        return {degree:0,duration:duration,extension:0,locked:false,edited:false,pedalLabel:pedalMoods[mood]+' '+(slot+1),notes:colors.map(function(v){return {pitch:base+v,start:0,duration:Math.max(0.125,duration-0.125),velocity:88};})};
    }
    function pedalGenerate(s,mood,preset,random,count){
        random=random||Math.random;
        if(mood===-1)mood=Math.floor(random()*pedalMoods.length);
        if(!integer(mood,0,pedalMoods.length-1))throw Error('Sensación inválida.');
        var patterns=pedalPresets(mood),order=preset>=0&&preset<patterns.length?patterns[preset].order:patterns[Math.floor(random()*patterns.length)].order.slice();
        order=order.slice(0,count===2?2:4);
        s.mode=pedalModes[mood];s.complexity=0;s.count=order.length;
        s.chords=order.map(function(slot){return pedalChord(s,mood,slot,4);});s.melody=[];s.bass=[];
        s.pedal={mood:mood,pitch:s.root,preset:preset};
        return mood;
    }
    function analyzeBass(notes){
        if(!Array.isArray(notes))throw Error('No se recibieron notas MIDI.');
        var active=notes.filter(function(n){return !n.mute&&Number(n.probability)!==0&&num(Number(n.pitch),0,127)&&num(Number(n.duration),0,100000);});
        if(!active.length)throw Error('El clip no tiene notas de bajo activas en este tramo.');
        var weights={},lowest=127;
        active.forEach(function(n){lowest=Math.min(lowest,n.pitch);});
        active.forEach(function(n){if(n.pitch>lowest+12)return;var pc=mod(n.pitch,12);weights[pc]=(weights[pc]||0)+Math.min(Number(n.duration),4)*Math.max(0.1,Number(n.probability)||1);});
        var ranked=Object.keys(weights).map(Number).sort(function(a,b){return weights[b]-weights[a];});
        if(!ranked.length)throw Error('No se pudo reconocer el bajo.');
        var dominant=ranked[0],share=weights[dominant]/ranked.reduce(function(t,p){return t+weights[p];},0);
        return {pitch:dominant,share:share,notes:active.length,moving:share<0.8};
    }
    function pedalMelody(s,random){
        if(!s.pedal||!s.chords.length)throw Error('Generá una armonía de bajo pedal primero.');
        random=random||Math.random;var out=[],offset=0;
        s.chords.forEach(function(c,i){var tones=c.notes.map(function(n){return n.pitch%12;});
            out.push({pitch:72+tones[i%tones.length],start:offset+0.5,duration:0.5,velocity:80});
            if(random()>0.3)out.push({pitch:72+tones[(i+1)%tones.length],start:offset+2.5,duration:0.5,velocity:74});
            offset+=c.duration;
        });s.melody=out;return out;
    }
    function validate(s) {
        if(!s || s.version!==1 || !integer(s.root,0,11) || !integer(s.mode,0,6) || !integer(s.complexity,0,2) || !integer(s.count,1,16) || [0.125,0.25,0.5,1].indexOf(s.grid)<0 || !integer(s.register,-1,1) || typeof s.enabled!=='boolean' || !Array.isArray(s.chords) || s.chords.length>16)throw Error('Estado QUINTA MIDI inválido');
        if(s.pedal && (!integer(s.pedal.mood,0,5)||!integer(s.pedal.pitch,0,11)||!integer(s.pedal.preset,-1,3)||(s.pedal.anchor!==undefined&&!num(s.pedal.anchor,0,1576800))))throw Error('Estado de bajo pedal inválido');
        s.chords.forEach(function(c){
            if(!integer(c.degree,0,6)||!num(c.duration,0.25,16)||!integer(c.extension,0,2)||typeof c.locked!=='boolean'||typeof c.edited!=='boolean'||!Array.isArray(c.notes)||c.notes.length>128)throw Error('Acorde inválido');
            c.notes.forEach(function(n){if(!integer(n.pitch,0,127)||!num(n.start,0,c.duration)||!num(n.duration,0.03125,c.duration)||n.start+n.duration>c.duration+0.00001||!integer(n.velocity,1,127))throw Error('Nota inválida');});
        });
        ['melody','bass'].forEach(function(role){
            var notes=s[role];if(notes===undefined)return;
            if(!Array.isArray(notes)||notes.length>2048)throw Error('Arreglo demasiado largo.');
            notes.forEach(function(n){if(!integer(n.pitch,0,127)||!num(n.start,0,256)||!num(n.duration,0.000001,256)||!integer(n.velocity,1,127))throw Error('Nota del arreglo inválida.');});
        });
        return s;
    }
    function Model(value) { this.state=validate(clone(value||initial()));this.past=[];this.future=[]; }
    Model.prototype.commit=function(fn){var before=clone(this.state);try{fn(this.state);validate(this.state);}catch(e){this.state=before;throw e;}if(JSON.stringify(before)!==JSON.stringify(this.state)){this.past.push(before);if(this.past.length>64)this.past.shift();this.future=[];return true;}return false;};
    Model.prototype.undo=function(){if(!this.past.length)return false;this.future.push(clone(this.state));this.state=this.past.pop();return true;};
    Model.prototype.redo=function(){if(!this.future.length)return false;this.past.push(clone(this.state));this.state=this.future.pop();return true;};
    function remake(s,c){var duration=c.duration;c.notes=pitches(s,c.degree,c.extension).map(function(p){return {pitch:p,start:0,duration:Math.max(0.125,duration-0.125),velocity:96};});c.edited=false;}
    function voicelead(s) {
        var previous=null,low=36+12*s.register,high=84+12*s.register;
        s.chords.forEach(function(c){
            var sorted=c.notes.map(function(n){return n.pitch;}).sort(function(a,b){return a-b;});
            if(!sorted.length)return;
            if(c.locked||c.edited){previous=sorted;return;}
            var best=sorted,bestScore=Infinity;
            for(var inv=0;inv<sorted.length;inv++)for(var oct=-3;oct<=3;oct++){
                var cand=sorted.map(function(p,i){return p+12*oct+(i<inv?12:0);}).sort(function(a,b){return a-b;});
                if(cand[0]<low||cand[cand.length-1]>high)continue;
                var score=0;
                cand.forEach(function(p,i){var target=previous?previous[Math.min(i,previous.length-1)]:60+s.register*12;score+=Math.abs(p-target);});
                if(score<bestScore){best=cand;bestScore=score;}
            }
            c.notes.sort(function(a,b){return a.pitch-b.pitch;});c.notes.forEach(function(n,i){n.pitch=best[i];});previous=best;
        });
    }
    function generate(s,random) {
        random=random||Math.random;var patterns=[[0,5,3,4],[0,3,1,4],[5,3,0,4],[1,4,0,5],[0,4,5,3],[0,2,3,4]],p=patterns[Math.floor(random()*patterns.length)],out=[];
        // Protected material survives even if the requested count is smaller.
        var count=s.count;s.chords.forEach(function(c,i){if(c.locked||c.edited)count=Math.max(count,i+1);});
        for(var i=0;i<count;i++){var old=s.chords[i];out.push(old&&(old.locked||old.edited)?old:chord(s,random()<0.25?Math.floor(random()*7):p[i%p.length]));}
        s.chords=out;voicelead(s);
    }
    function notesAt(s,beat) {
        var duration=length(s),result={};if(!duration)return result;
        var relative=beat-(s.pedal&&s.pedal.anchor||0);if(relative<0)return result;
        var cycle=Math.floor(relative/duration),pos=mod(relative,duration);
        flatten(s).forEach(function(n){if(pos>=n.start&&pos<n.start+n.duration){var key=String(n.pitch);if(!result[key]||result[key].velocity<n.velocity)result[key]={pitch:n.pitch,velocity:n.velocity,token:cycle+':'+n.id};}});
        return result;
    }
    function Scheduler(send){this.active={};this.send=send;this.last=null;}
    Scheduler.prototype.flush=function(){for(var p in this.active)this.send(Number(p),0);this.active={};this.last=null;};
    Scheduler.prototype.tick=function(s,beat,playing){
        if(!playing||!s.enabled){this.flush();return;}
        if(this.last!==null&&(beat<this.last||beat-this.last>0.5))this.flush();
        var next=notesAt(s,beat),p;
        for(p in this.active)if(!next[p]||next[p].token!==this.active[p].token)this.send(Number(p),0);
        for(p in next)if(!this.active[p]||next[p].token!==this.active[p].token)this.send(Number(p),next[p].velocity);
        this.active=next;this.last=beat;
    };
    return {scales:scales,modes:modes,names:names,romans:romans,clone:clone,clamp:clamp,mod:mod,pitches:pitches,chord:chord,initial:initial,length:length,flatten:flatten,label:label,validate:validate,Model:Model,remake:remake,voicelead:voicelead,generate:generate,Scheduler:Scheduler,pedalMoods:pedalMoods,pedalPresets:pedalPresets,pedalGenerate:pedalGenerate,pedalMelody:pedalMelody,analyzeBass:analyzeBass};
}());
if(typeof module!=='undefined')module.exports=Quinta;
