const asar=require('@electron/asar');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const resources=process.argv[2]||path.join('release','win-unpacked','resources');
if(process.platform==='win32'&&!process.argv[2]){
 const executable=path.resolve(resources,'..','QUINTA.exe');
 const info=JSON.parse(require('node:child_process').execFileSync('powershell.exe',[
  '-NoProfile','-NonInteractive','-Command',
  '$v=[System.Diagnostics.FileVersionInfo]::GetVersionInfo($env:QUINTA_VERSION_FILE); @{version=$v.ProductVersion;name=$v.ProductName} | ConvertTo-Json -Compress'
 ],{encoding:'utf8',env:{...process.env,QUINTA_VERSION_FILE:executable}}));
 const expected=require('./package.json').version;
 assert([expected,expected+'.0'].includes(info.version),'LUNA reads ProductVersion from QUINTA.exe: '+info.version);
 assert.equal(info.name,'QUINTA','Unexpected Windows product name');
}
const archive=path.join(resources,'app.asar');
const files=asar.listPackage(archive).map(name=>name.replaceAll('\\','/'));
for(const name of ['index.html','app.js','studio.js','session.js','harmony.js','plugg.js','techno.js','instruments.js','inspector.js','transport.js','loop-editor.js','style.css','studio.css','desktop/main.cjs','desktop/preload.cjs','desktop/max-for-live.cjs','max-for-live.js','arranger.js','melody-import.js','ableton/QUINTA MIDI/quinta-engine.js']){
 assert(files.includes('/'+name),'Missing packaged file: '+name);
 if(name.endsWith('.js')||name.endsWith('.cjs'))new (require('node:vm').Script)(asar.extractFile(archive,path.normalize(name)).toString(),{filename:name});
}
assert(!files.some(name=>name.includes('test-')));
for(const name of ['arcade.css','assets/arcade/MixRefesArcade.ttf','assets/arcade/console-housing.png','assets/arcade/crt-frame.png','assets/arcade/crt-reflections.png'])assert(files.includes('/'+name),'Missing Arcade resource: '+name);
const arcadeCSS=asar.extractFile(archive,'arcade.css').toString();
for(const [,name] of arcadeCSS.matchAll(/url\('([^']+)'\)/g))assert(files.includes('/'+name),'Missing Arcade CSS asset: '+name);
assert(!files.some(name=>/\.blend$|\.arcade-source|\/referencias\//.test(name)),'Source artwork leaked into application');
for(const name of ['audio-timeline.js','close-guard.js','recording.css','desktop/asio.cjs','desktop/live-audio-files.cjs','desktop/live-transport.cjs'])assert(files.includes('/'+name),'Missing recording resource: '+name);
for(const name of ['quinta_receiver.js','Remote Scripts/QUINTA/control_surface.py'])assert.deepEqual(fs.readFileSync(path.join(resources,'ableton',name)),fs.readFileSync(path.join('ableton',name)),'Stale Live integration: '+name);
assert(fs.readFileSync(path.join(resources,'asio-host.exe')).equals(fs.readFileSync('desktop/asio-host.exe')),'Stale ASIO host');
for(const name of require('./desktop/max-for-live.cjs').FILES){
 const packaged=path.join(resources,'ableton','QUINTA MIDI',name);
 assert.deepEqual(fs.readFileSync(packaged),fs.readFileSync(path.join('ableton','QUINTA MIDI',name)),'Stale/missing device resource: '+name);
}
assert(fs.existsSync(path.join(resources,'ableton','Install-MidiDevice.ps1')));
console.log('PASS: packaged HTML, styles and all modules present; JavaScript parses; tests excluded.');
