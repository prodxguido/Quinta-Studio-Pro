const assert=require('node:assert/strict');
const {technoMoods,technoPresets,analyzeTechnoBass,buildTechno,technoMelody}=require('./techno.js');
for(let root=0;root<12;root++)for(let mood=0;mood<technoMoods.length;mood++)for(let preset=0;preset<technoPresets.length;preset++){
 const idea=buildTechno(mood,root,preset);assert.equal(idea.guide.length,4);
 for(const note of idea.notes){assert(technoMoods[mood].scale.includes((note.pitch-root+120)%12));assert(note.start>=0&&note.start+note.len<=idea.length);}
 for(const note of technoMelody(idea,()=>1))assert(note.start+note.len<=idea.length);
}
const fixed=analyzeTechnoBass([{pitch:43,len:1},{pitch:55,len:1},{pitch:44,len:4,muted:true},{pitch:42,len:4,probability:0}]);
assert.equal(fixed.pitch,7);assert.equal(fixed.moving,false);
assert.equal(analyzeTechnoBass([{pitch:43,len:1},{pitch:45,len:1}]).moving,true);
for(let i=0;i<100;i++){const idea=buildTechno(-1,7,-1,Math.random);assert(idea.guide.length>=2&&idea.guide.length<=4);}
console.log('PASS techno pedal palettes, presets, melody guides, and bass analysis.');
