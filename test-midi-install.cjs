const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const {status,register,FILES,RELATIVE}=require('./desktop/max-for-live.cjs');
fs.mkdirSync(path.join(__dirname,'.build-cache'),{recursive:true});
const root=fs.mkdtempSync(path.join(__dirname,'.build-cache','midi-install-'));
const documents=path.join(root,'Documents con espacios ñ'),resources=path.join(root,'resources','ableton');
fs.mkdirSync(resources,{recursive:true});fs.cpSync(path.join(__dirname,'ableton','QUINTA MIDI'),path.join(resources,'QUINTA MIDI'),{recursive:true});
fs.copyFileSync('ableton/Install-MidiDevice.ps1',path.join(resources,'Install-MidiDevice.ps1'));
const context={documents,resources,version:'0.7.0'};
function install(extra=[],ok=true){const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(resources,'Install-MidiDevice.ps1'),'-DocumentsPath',documents,...extra],{encoding:'utf8',windowsHide:true});if(ok)assert.equal(p.status,0,p.stderr||p.stdout);else assert.notEqual(p.status,0);return p;}
(async()=>{
 assert.equal(status(context).installed,false);
 install();let state=status(context);assert(state.installed);assert.equal(state.version,'0.7.0');assert.equal(state.directory,path.join(documents,'Ableton','User Library',RELATIVE));
 for(const name of FILES)assert.deepEqual(fs.readFileSync(path.join(state.directory,name)),fs.readFileSync(path.join(resources,'QUINTA MIDI',name)));
 console.log('PASS default install, Unicode paths, manifest and hashes');
 fs.appendFileSync(path.join(state.directory,'quinta-ui.js'),'\n// edited copy');assert.deepEqual(status(context).changed,['quinta-ui.js']);
 install();state=status(context);assert(state.installed);const record=JSON.parse(fs.readFileSync(path.join(documents,'Ableton','QUINTA-midi-install.json')));assert(fs.readFileSync(path.join(record.backupPath,'quinta-ui.js'),'utf8').includes('// edited copy'));
 console.log('PASS repair preserves previous files in backup');
 const custom=path.join(root,'Biblioteca personalizada');install(['-LibraryPath',custom]);state=status(context);assert.equal(state.libraryPath,custom);
 install(['-Version','0.7.1']);assert.equal(status(context).libraryPath,custom);assert.equal(status(context).version,'0.7.1');assert(status(context).updateAvailable);
 console.log('PASS custom User Library is retained on subsequent update');
 const oldManifest=fs.readFileSync(path.join(documents,'Ableton','QUINTA-midi-install.json'));
 fs.renameSync(path.join(resources,'QUINTA MIDI','quinta-engine.js'),path.join(resources,'QUINTA MIDI','quinta-engine.missing'));
 install([],false);assert.deepEqual(fs.readFileSync(path.join(documents,'Ableton','QUINTA-midi-install.json')),oldManifest);assert(status(context).installed);
 console.log('PASS missing source fails before changing installed files or record');
 let handler;const opened=[],app={isPackaged:false,getPath:()=>documents,getVersion:()=>context.version};
 register({handle:(channel,fn)=>{assert.equal(channel,'max-for-live');handler=fn;}},app,{openPath:async p=>{opened.push(p);return '';}},{showOpenDialog:async()=>({canceled:true})});
 const frame={url:pathToFileURL(path.join(__dirname,'index.html')).href},event={senderFrame:frame,sender:{mainFrame:frame}};
 assert((await handler(event,'status')).installed);assert((await handler(event,'open')).ok);assert.equal(opened[0],status(context).devicePath);
 const foreign={url:'https://example.com/'};assert.equal((await handler({senderFrame:foreign,sender:{mainFrame:foreign}},'open')).ok,false);
 assert.equal((await handler({...event,sender:{mainFrame:{}}},'open')).ok,false);
 assert.equal((await handler(event,'execute')).ok,false);assert((await handler(event,'choose-library')).canceled);
 fs.appendFileSync(status(context).devicePath,'broken');assert.equal((await handler(event,'open')).ok,false);assert.equal(opened.length,1);
 console.log('PASS IPC permits only the app main frame and opens only a verified installed AMXD');
 const macDocuments=path.join(root,'Mac Documents');
 const music=path.join(root,'Music');
 const macContext={...context,documents:macDocuments};
 const customMac=path.join(root,'Biblioteca macOS');
 register({handle:(_channel,fn)=>{handler=fn;}},{
  isPackaged:false,getPath:name=>name==='music'?music:macDocuments,getVersion:()=>context.version
 },{},{showOpenDialog:async options=>{
  assert.equal(options.defaultPath,path.join(music,'Ableton','User Library'));
  return {canceled:false,filePaths:[customMac]};
 }},{platform:'darwin',run:()=>assert.fail('macOS installer invoked PowerShell')});
 const macInstall=await handler(event,'repair');
 assert(macInstall.ok,macInstall.message);
 assert.equal(macInstall.libraryPath,path.join(music,'Ableton','User Library'));
 assert(macInstall.installed);
 fs.appendFileSync(path.join(macInstall.directory,'quinta-ui.js'),'\n// mac edit');
 assert((await handler(event,'repair')).installed);
 const macManifest=path.join(macDocuments,'Ableton','QUINTA-midi-install.json');
 const macRecord=JSON.parse(fs.readFileSync(macManifest));
 assert(fs.readFileSync(path.join(macRecord.backupPath,'quinta-ui.js'),'utf8').includes('// mac edit'));
 assert.equal((await handler(event,'choose-library')).libraryPath,customMac);
 assert.equal(status(macContext).libraryPath,customMac);
 assert.equal((await handler(event,'repair')).libraryPath,customMac);
 console.log('PASS macOS installer path selection, checksums, repair backup and custom User Library');
 console.log('Installation tests passed. Fixtures: '+root);
})().catch(error=>{console.error(error);process.exitCode=1;});
