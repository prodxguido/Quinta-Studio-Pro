const {dialog,BrowserWindow}=require('electron');
const fs=require('node:fs/promises'),path=require('node:path');
module.exports=function registerProjectFiles(ipcMain,app){
 const current=new Map();let busy=false;
 const settingsPath=()=>path.join(app.getPath('userData'),'project-folders.json');
 async function settings(){try{return JSON.parse(await fs.readFile(settingsPath(),'utf8'))}catch{return {}}}
 async function folder(win){
  const previous=await settings();
  const result=await dialog.showOpenDialog(win,{title:'Elegí tu carpeta predeterminada de progresiones',defaultPath:previous.projects||app.getPath('documents'),properties:['openDirectory','createDirectory']});
  if(result.canceled)return null;
  previous.projects=result.filePaths[0];await fs.mkdir(path.dirname(settingsPath()),{recursive:true});await fs.writeFile(settingsPath(),JSON.stringify(previous));return previous.projects;
 }
 ipcMain.handle('project-files',async(event,request)=>{
  if(busy)return {ok:false,message:'Hay un diálogo de archivos abierto.'};
  busy=true;
  try{
   if(!event.senderFrame?.url.startsWith('file:'))throw Error('Origen no permitido.');
   const win=BrowserWindow.fromWebContents(event.sender),id=event.sender.id;
   if(request.action==='reset'){current.delete(id);return {ok:true}}
   if(request.action==='libraryFolder'){
    const r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory'],title:'Agregar carpeta a la biblioteca'});
    if(r.canceled)return {ok:false,canceled:true};
    const s=await settings();s.libraryFolders=[...new Set([...(s.libraryFolders||[]),r.filePaths[0]])];
    await fs.mkdir(path.dirname(settingsPath()),{recursive:true});await fs.writeFile(settingsPath(),JSON.stringify(s));return {ok:true};
   }
   if(request.action==='library'){
    const s=await settings(),folders=[...new Set([s.projects,...(s.libraryFolders||[])].filter(Boolean))],items=[];
    for(const directory of folders){let entries;try{entries=await fs.readdir(directory,{withFileTypes:true})}catch{continue}
     for(const entry of entries)if(entry.isFile()&&entry.name.toLowerCase().endsWith('.json')){
      const file=path.join(directory,entry.name);try{const stat=await fs.stat(file);if(stat.size>200e6)continue;const data=JSON.parse(await fs.readFile(file,'utf8'));if(Array.isArray(data.chords))items.push({file,name:data.projectName||path.basename(entry.name,'.json'),directory,modified:stat.mtimeMs})}catch{}
     }
    }return {ok:true,items:items.sort((a,b)=>b.modified-a.modified),defaultFolder:s.projects||''};
   }
   if(request.action==='libraryOpen'){
    const s=await settings(),allowed=[s.projects,...(s.libraryFolders||[])].filter(Boolean);
    if(!allowed.includes(path.dirname(request.file))||path.extname(request.file).toLowerCase()!=='.json')throw Error('Proyecto fuera de la biblioteca.');
    const data=await fs.readFile(request.file,'utf8');JSON.parse(data);current.set(id,request.file);return {ok:true,data,name:path.basename(request.file)};
   }
   if(request.action==='folder'){const directory=await folder(win);return {ok:!!directory,canceled:!directory,directory}}
   if(request.action==='open'){
    const s=await settings(),r=await dialog.showOpenDialog(win,{defaultPath:s.projects||app.getPath('documents'),properties:['openFile'],filters:[{name:'Proyecto QUINTA',extensions:['json']}]});
    if(r.canceled)return {ok:false,canceled:true};
    const file=r.filePaths[0];if((await fs.stat(file)).size>200e6)throw Error('El proyecto es demasiado grande.');
    const data=await fs.readFile(file,'utf8');JSON.parse(data);current.set(id,file);return {ok:true,data,name:path.basename(file)};
   }
   if(!['save','saveAs','saveDefault'].includes(request.action)||typeof request.data!=='string'||request.data.length>200e6)throw Error('Solicitud de guardado inválida.');
   JSON.parse(request.data);
   let file=request.action==='save'?current.get(id):null;
   if(request.action==='saveDefault'){
    const s=await settings();if(!s.projects)return {ok:false,message:'Elegí primero una carpeta predeterminada.'};
    const name=String(request.name||'Mi proyecto').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,120)||'Mi proyecto';
    file=path.join(s.projects,name+'.json');
    try{await fs.access(file);return {ok:false,message:'Ya existe un proyecto con ese nombre. Elegí otro.'}}catch{}
   }
    if(!file){
    let directory=(await settings()).projects;
    if(!directory)directory=await folder(win);
    if(!directory)return {ok:false,canceled:true};
    const r=await dialog.showSaveDialog(win,{title:'Guardar progresión',defaultPath:path.join(directory,'Mi progresión.json'),filters:[{name:'Proyecto QUINTA',extensions:['json']}]});
    if(r.canceled)return {ok:false,canceled:true};file=r.filePath;
    const s=await settings();s.libraryFolders=[...new Set([...(s.libraryFolders||[]),path.dirname(file)])];await fs.mkdir(path.dirname(settingsPath()),{recursive:true});await fs.writeFile(settingsPath(),JSON.stringify(s));
   }
   const temporary=file+'.quinta-tmp';
   try{await fs.writeFile(temporary,request.data);await fs.rename(temporary,file)}catch(e){await fs.unlink(temporary).catch(()=>{});throw e}
   current.set(id,file);return {ok:true,name:path.basename(file)};
  }catch(error){return {ok:false,message:error.message}}finally{busy=false}
 });
};
