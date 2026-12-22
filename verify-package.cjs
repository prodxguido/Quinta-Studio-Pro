const asar=require('@electron/asar');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const resources=process.argv[2]||path.join('release','win-unpacked','resources');
const archive=path.join(resources,'app.asar');
const files=asar.listPackage(archive).map(name=>name.replaceAll('\\','/'));
for(const name of ['index.html','app.js','studio.js','session.js','harmony.js','plugg.js','techno.js','instruments.js','inspector.js','transport.js','loop-editor.js','style.css','studio.css','desktop/main.cjs','desktop/preload.cjs','desktop/max-for-live.cjs','max-for-live.js','arranger.js','melody-import.js','ableton/QUINTA MIDI/quinta-engine.js']){
 assert(files.includes('/'+name),'Missing packaged file: '+name);
 if(name.endsWith('.js')||name.endsWith('.cjs'))new (require('node:vm').Script)(asar.extractFile(archive,path.normalize(name)).toString(),{filename:name});
}
assert(!files.some(name=>name.includes('test-')));
for(const name of require('./desktop/max-for-live.cjs').FILES){
 const packaged=path.join(resources,'ableton','QUINTA MIDI',name);
 assert.deepEqual(fs.readFileSync(packaged),fs.readFileSync(path.join('ableton','QUINTA MIDI',name)),'Stale/missing device resource: '+name);
}
assert(fs.existsSync(path.join(resources,'ableton','Install-MidiDevice.ps1')));
console.log('PASS: packaged HTML, styles and all modules present; JavaScript parses; tests excluded.');
