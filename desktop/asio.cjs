const {execFile,spawn}=require('node:child_process'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
module.exports=function registerAsio(ipcMain,app){
 const exe=app.isPackaged?path.join(process.resourcesPath,'asio-host.exe'):path.join(__dirname,'asio-host.exe');let active=null;
 const run=args=>new Promise((resolve,reject)=>execFile(exe,args,{windowsHide:true,timeout:15000,maxBuffer:1024*1024},(err,out,stderr)=>{if(err)reject(Error(stderr.trim()||err.message));else{try{resolve(JSON.parse(out))}catch(e){reject(e)}}}));
 async function driver(id){const list=await run(['list']);const d=list.find(x=>x.clsid===id);if(!d)throw Error('Controlador ASIO desconocido.');return d}
 ipcMain.handle('quinta-asio',async(event,req)=>{
  try{
   if(!event.senderFrame?.url.startsWith('file:'))throw Error('Origen no permitido.');
   if(process.platform!=='win32')throw Error('ASIO está disponible en Windows.');
   if(req.action==='list')return {ok:true,drivers:await run(['list'])};
   if(req.action==='probe'){await driver(req.id);if(active)throw Error('Terminá la grabación primero.');return {ok:true,...await run(['probe',req.id])}}
   if(req.action==='start'){
    if(active)throw Error('Ya hay una grabación ASIO.');await driver(req.id);
    if(!Number.isInteger(req.channel)||req.channel<0||req.channel>255)throw Error('Entrada inválida.');
    const file=path.join(app.getPath('temp'),'quinta-'+crypto.randomUUID()+'.wav');
    const child=spawn(exe,['record',req.id,String(req.channel),file],{windowsHide:true,stdio:['pipe','pipe','pipe']});
    let error='';child.stderr.on('data',d=>error+=d);const entry={child,file};active=entry;
    entry.done=new Promise(resolve=>child.on('close',code=>{if(active===entry)active=null;resolve(code)}));
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill();reject(Error('El controlador ASIO no respondió.'))},15000);
     child.stdout.on('data',d=>{if(d.toString().includes('READY')){clearTimeout(timer);resolve()}});child.on('error',e=>{clearTimeout(timer);reject(e)});child.on('close',()=>{clearTimeout(timer);reject(Error(error||'No se pudo iniciar ASIO.'))})});
    return {ok:true};
   }
   if(req.action==='stop'){
    if(!active)throw Error('No hay grabación ASIO.');const entry=active;entry.child.stdin.end('stop\n');const code=await entry.done;
    try{if(code!==0)throw Error('Falló la captura ASIO.');const data=await fs.readFile(entry.file);return {ok:true,data:data.toString('base64')}}finally{await fs.unlink(entry.file).catch(()=>{})}
   }
   throw Error('Acción inválida.');
  }catch(e){return {ok:false,message:e.message}}
 });
 app.on('before-quit',()=>{if(active)active.child.kill()});
};
