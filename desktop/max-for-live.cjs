const fs=require('node:fs');
const path=require('node:path');
const {fileURLToPath}=require('node:url');
const {createHash,randomUUID}=require('node:crypto');
const {execFile}=require('node:child_process');
const FILES=['QUINTA MIDI.amxd','quinta-engine.js','quinta-device.js','quinta-ui.js','LEEME.html','README.md'];
const RELATIVE=path.join('Presets','MIDI Effects','Max MIDI Effect','QUINTA MIDI');
function hash(file){
 return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function status({documents,resources,version}){
 const manifest=path.join(documents,'Ableton','QUINTA-midi-install.json');
 let record;
 try{record=JSON.parse(fs.readFileSync(manifest,'utf8').replace(/^\uFEFF/,''));}
 catch(e){return {installed:false,message:e.code==='ENOENT'?'El dispositivo todavía no está instalado. Usá Instalar / reparar.':'No se pudo leer la instalación. Elegí tu User Library para repararla.'};}
 if(record?.schema!==1||typeof record.libraryPath!=='string'||!path.isAbsolute(record.libraryPath))return {installed:false,message:'Ruta de instalación inválida. Elegí tu User Library.'};
 const directory=path.join(record.libraryPath,RELATIVE),devicePath=path.join(directory,FILES[0]);
 if(path.normalize(record.devicePath||'')!==devicePath)return {installed:false,message:'El registro del dispositivo no coincide con la User Library. Elegí la carpeta otra vez.'};
 const missing=FILES.filter(name=>!fs.existsSync(path.join(directory,name)));
 const changed=FILES.filter(name=>{
  if(missing.includes(name))return false;
  try{return hash(path.join(directory,name))!==record.files?.[name];}catch{return true;}
 });
 const updatedFiles=FILES.some(name=>{
  const source=path.join(resources,'QUINTA MIDI',name);
  return fs.existsSync(source)&&hash(source)!==record.files?.[name];
 });
 return {installed:missing.length===0&&changed.length===0,devicePath,directory,libraryPath:record.libraryPath,version:record.version,updateAvailable:record.version!==version||updatedFiles,missing,changed,
  message:missing.length?'Faltan archivos del dispositivo. Usá Instalar / reparar.':changed.length?'Los archivos cambiaron desde la instalación. Repará para cargar una versión verificada.':`QUINTA MIDI ${record.version} instalado.`};
}
function installOnMac({documents,resources,version},libraryPath){
 if(!path.isAbsolute(libraryPath))throw Error('La User Library debe ser una ruta absoluta.');
 const library=path.normalize(libraryPath);
 const directory=path.join(library,RELATIVE);
 const metadata=path.join(documents,'Ableton');
 const manifest=path.join(metadata,'QUINTA-midi-install.json');
 const id=randomUUID();
 const backup=path.join(metadata,'QUINTA-MIDI-backup-'+id);
 const temporary=path.join(metadata,id+'.tmp');
 const source=path.join(resources,'QUINTA MIDI');
 const files=Object.fromEntries(FILES.map(name=>[name,hash(path.join(source,name))]));
 fs.mkdirSync(directory,{recursive:true});
 fs.mkdirSync(metadata,{recursive:true});
 const existing=new Set(FILES.filter(name=>fs.existsSync(path.join(directory,name))));
 const hasManifest=fs.existsSync(manifest);
 if(existing.size||hasManifest){
  fs.mkdirSync(backup);
  for(const name of existing)fs.copyFileSync(path.join(directory,name),path.join(backup,name));
  if(hasManifest)fs.copyFileSync(manifest,path.join(backup,path.basename(manifest)));
 }
 const changed=[];
 try{
  for(const name of FILES){
   const destination=path.join(directory,name);
   changed.push(name);
   fs.copyFileSync(path.join(source,name),destination);
   if(hash(destination)!==files[name])throw Error('No se pudo verificar '+name+'.');
  }
  fs.writeFileSync(temporary,JSON.stringify({
   schema:1,version,libraryPath:library,devicePath:path.join(directory,FILES[0]),files,
   installedAt:new Date().toISOString(),backupPath:existing.size||hasManifest?backup:null
  }));
  fs.renameSync(temporary,manifest);
 }catch(error){
  for(const name of changed){
   const destination=path.join(directory,name);
   try{
    if(existing.has(name))fs.copyFileSync(path.join(backup,name),destination);
    else fs.rmSync(destination,{force:true});
   }catch(rollback){error.message+=' Restauración incompleta ('+name+'): '+rollback.message;}
  }
  try{fs.rmSync(temporary,{force:true});}catch(cleanup){error.message+=' '+cleanup.message;}
  throw error;
 }
}
function register(ipcMain,app,shell,dialog,{run=execFile,platform=process.platform}={}){
 let busy=false;
 const context=()=>({documents:app.getPath('documents'),resources:app.isPackaged?path.join(process.resourcesPath,'ableton'):path.join(__dirname,'..','ableton'),version:app.getVersion()});
 ipcMain.handle('max-for-live',async(event,action)=>{
  try{
   const expected=path.resolve(__dirname,'..','index.html');
   if(!event.senderFrame||path.resolve(fileURLToPath(event.senderFrame.url))!==expected||event.senderFrame!==event.sender.mainFrame)throw Error('Solicitud no autorizada.');
   if(!['status','open','folder','guide','repair','choose-library'].includes(action))throw Error('Acción inválida.');
   const ctx=context(),current=status(ctx);
   if(action==='status')return {ok:true,...current};
   if(action==='folder'){
    if(!current.directory||!fs.existsSync(current.directory))throw Error('La carpeta no existe. Instalá o repará el dispositivo.');
    const error=await shell.openPath(current.directory);if(error)throw Error(error);return {ok:true,message:'Carpeta del dispositivo abierta.'};
   }
   if(action==='guide'){
    const guide=path.join(ctx.resources,'QUINTA MIDI','LEEME.html');
    const error=await shell.openPath(guide);if(error)throw Error(error);return {ok:true};
   }
   if(action==='open'){
    if(!current.installed)throw Error(current.message);
    const error=await shell.openPath(current.devicePath);if(error)throw Error('No se pudo abrir en Ableton. Usá Mostrar carpeta y arrastrá el .amxd a una pista MIDI. '+error);
    return {ok:true,message:'Apertura solicitada. Revisá la pista seleccionada en Live y cargá un sintetizador después de QUINTA. Si no apareció, usá Mostrar carpeta y arrastrá el dispositivo.'};
   }
   if(busy)throw Error('Ya hay una instalación en curso.');
   busy=true;
   try{
    let libraryPath;
    const defaultLibrary=path.join(platform==='darwin'?app.getPath('music'):ctx.documents,'Ableton','User Library');
    if(action==='choose-library'){
     const result=await dialog.showOpenDialog({title:'Elegí la raíz de tu User Library de Ableton',defaultPath:current.libraryPath||defaultLibrary,properties:['openDirectory','createDirectory']});
     if(result.canceled)return {ok:true,canceled:true};libraryPath=result.filePaths[0];
    }
    if(platform==='darwin'){
     if(!libraryPath&&!current.libraryPath&&fs.existsSync(path.join(ctx.documents,'Ableton','QUINTA-midi-install.json')))throw Error('El registro de instalación es inválido. Elegí tu User Library desde QUINTA.');
     installOnMac(ctx,libraryPath||current.libraryPath||defaultLibrary);
    }else{
     const args=['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(ctx.resources,'Install-MidiDevice.ps1'),'-DocumentsPath',ctx.documents,'-Version',ctx.version];
     if(libraryPath)args.push('-LibraryPath',libraryPath);
     await new Promise((resolve,reject)=>run('powershell.exe',args,{windowsHide:true,timeout:120000,maxBuffer:1024*1024},(error,stdout,stderr)=>error?reject(Error((stderr||error.message).trim())):resolve(stdout)));
    }
    return {ok:true,...status(ctx),message:'Instalación verificada. Cerrá y volvé a cargar el dispositivo en Live si ya estaba abierto.'};
   }finally{busy=false;}
  }catch(error){return {ok:false,message:error.message};}
 });
}
module.exports={register,status,FILES,RELATIVE};
