const {app,BrowserWindow,shell,Menu,ipcMain,nativeImage,dialog}=require('electron');
const {autoUpdater}=require('electron-updater');
const fs=require('node:fs');
const path=require('node:path');
const {sendToLive}=require('./live-transport.cjs');
if(process.platform==='win32')app.setAppUserModelId('com.quinta.studio');
function createWindow(){
 const win=new BrowserWindow({width:1440,height:940,minWidth:900,minHeight:650,backgroundColor:'#141615',title:'QUINTA',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false}});
 let mayClose=false,closePending=false;
 win.on('close',event=>{if(mayClose)return;event.preventDefault();if(closePending)return;closePending=true;const request=()=>{if(!win.isDestroyed())win.webContents.send('request-close')};if(win.webContents.isLoading())win.webContents.once('did-finish-load',request);else request()});
 function resolveClose(event,allow){if(event.sender!==win.webContents)return;closePending=false;if(allow===true){mayClose=true;win.close()}}
 ipcMain.on('resolve-close',resolveClose);win.on('closed',()=>ipcMain.removeListener('resolve-close',resolveClose));
 if(process.platform!=='darwin')Menu.setApplicationMenu(null);
 win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https://'))shell.openExternal(url);return {action:'deny'}});
 win.webContents.on('will-navigate',(event)=>event.preventDefault());
 win.webContents.session.setPermissionRequestHandler((contents,permission,callback,details)=>callback(permission==='media'&&contents===win.webContents&&contents.getURL().startsWith('file:')&&(!details.mediaTypes||details.mediaTypes.every(t=>t==='audio'))));
 win.loadFile(path.join(__dirname,'..','index.html'));
}
require('./project-files.cjs')(ipcMain,app);
require('./asio.cjs')(ipcMain,app);
require('./max-for-live.cjs').register(ipcMain,app,shell,dialog);
app.whenReady().then(createWindow);
let exportingLive=false;
ipcMain.handle('send-to-live',async(event,payload)=>{
 if(!event.senderFrame?.url.startsWith('file:')||exportingLive)throw Error('Envío no disponible.');
 exportingLive=true;try{
  if(!payload||payload.protocol!=='quinta-live-v1')throw Error('Proyecto inválido.');
  const project=await require('./live-audio-files.cjs').prepareLiveAudio(payload,path.join(app.getPath('userData'),'Live Exports'));
  return await sendToLive(project);
 }finally{exportingLive=false}
});
autoUpdater.autoDownload=false;
autoUpdater.autoInstallOnAppQuit=false;
let updateState='idle';
function sendUpdate(channel,payload={}){for(const win of BrowserWindow.getAllWindows())win.webContents.send('update-status',{channel,...payload});}
ipcMain.handle('update-check',async()=>{if(!app.isPackaged)return {ok:false,message:'Las actualizaciones están disponibles en la versión instalada.'};if(updateState==='checking'||updateState==='downloading')return {ok:false,message:'Ya hay una comprobación o descarga en curso.'};updateState='checking';try{const result=await autoUpdater.checkForUpdates();if(!result){updateState='idle';return {ok:true,available:false,version:app.getVersion()};}const current=app.getVersion(),latest=result.updateInfo.version;const available=!!result.isUpdateAvailable||latest!==current;if(!available)updateState='idle';return {ok:true,available,version:latest,currentVersion:current};}catch(error){updateState='idle';return {ok:false,message:error.message};}});
ipcMain.handle('update-download',async()=>{if(updateState!=='available')return {ok:false,message:'Primero comprobá si hay una actualización disponible.'};updateState='downloading';try{await autoUpdater.downloadUpdate();return {ok:true};}catch(error){updateState='idle';return {ok:false,message:error.message};}});
autoUpdater.on('update-available',info=>{updateState='available';sendUpdate('available',{version:info.version});});
autoUpdater.on('update-not-available',info=>{updateState='idle';sendUpdate('up-to-date',{version:info.version});});
autoUpdater.on('download-progress',p=>sendUpdate('progress',{percent:Math.round(p.percent)}));
autoUpdater.on('update-downloaded',info=>{updateState='downloaded';sendUpdate('downloaded',{version:info.version});});
autoUpdater.on('error',error=>{updateState='idle';sendUpdate('error',{message:error.message});});
ipcMain.handle('update-install',()=>{if(updateState==='downloaded')autoUpdater.quitAndInstall();});
ipcMain.on('drag-midi',(event,bytes)=>{
 if(!event.senderFrame?.url.startsWith('file:')||!Array.isArray(bytes)||bytes.length>10000000||!bytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255))return;
 const data=Buffer.from(bytes);if(data.subarray(0,4).toString()!=='MThd')return;
 const dir=path.join(app.getPath('temp'),'quinta-midi');fs.mkdirSync(dir,{recursive:true});
 const file=path.join(dir,'QUINTA-'+Date.now()+'.mid');fs.writeFileSync(file,data);
 const icon=nativeImage.createFromBuffer(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64'));
 event.sender.startDrag({file,icon});
});
app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
