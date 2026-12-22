// Render the actual app/preload and the M4L panel without touching a Live Set.
const {app,BrowserWindow,ipcMain}=require('electron');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
ipcMain.handle('max-for-live',(_e,action)=>({ok:true,installed:true,devicePath:'C:\\Users\\Musician\\Documents\\Ableton\\User Library\\Presets\\MIDI Effects\\Max MIDI Effect\\QUINTA MIDI\\QUINTA MIDI.amxd',message:action==='status'?'QUINTA MIDI 0.7.0 instalado.':'Apertura solicitada.'}));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1280,height:900,show:false,webPreferences:{preload:path.join(__dirname,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,offscreen:true,backgroundThrottling:false}});
 try{
  await win.loadFile(path.join(__dirname,'index.html'));
  for(let i=0;i<100;i++){if(await win.webContents.executeJavaScript("!!document.querySelector('.techno-lab')"))break;await new Promise(r=>setTimeout(r,100));}
  assert(await win.webContents.executeJavaScript("!!document.querySelector('.techno-lab')"),'Techno laboratory was not loaded');
  const techno=await win.webContents.executeJavaScript("(()=>{document.querySelector('.techno-lab summary').click();document.querySelector('#technoBass').value='manual';document.querySelector('#technoPitch').value='7';document.querySelector('#technoPitch').dispatchEvent(new Event('change'));const before=tracks().length;document.querySelector('#technoCards button').click();return {before,tracks:tracks().length,text:document.querySelector('#technoInfo').textContent};})()");
  assert.equal(techno.tracks,techno.before+1);assert(techno.text.includes('Melancólico'));
  await win.webContents.executeJavaScript("document.querySelector('.techno-lab').scrollIntoView()");
  await new Promise(r=>setTimeout(r,250));fs.mkdirSync('.build-cache',{recursive:true});fs.writeFileSync('.build-cache/techno-lab.png',(await win.webContents.capturePage()).toPNG());
  for(let i=0;i<100;i++){if(await win.webContents.executeJavaScript("!!document.querySelector('.mfl-dialog')"))break;await new Promise(r=>setTimeout(r,100));}
  assert(await win.webContents.executeJavaScript("!!document.querySelector('.mfl-dialog')"),'M4L dialog was not loaded');
  await win.webContents.executeJavaScript("[...document.querySelectorAll('button')].find(b=>b.textContent==='Ayuda M4L').click()");
  await new Promise(r=>setTimeout(r,300));
  const info=await win.webContents.executeJavaScript("(()=>{const d=document.querySelector('.mfl-dialog'),r=d.getBoundingClientRect();return {open:d.open,text:d.innerText,x:r.x,right:r.right,height:r.height,viewport:innerHeight};})()");
  assert(info.open);assert(info.text.includes('User Library'));assert(info.x>=0&&info.right<=1280);assert(info.height<info.viewport);
  win.webContents.invalidate();await new Promise(r=>setTimeout(r,700));
  fs.mkdirSync('.build-cache',{recursive:true});fs.writeFileSync('.build-cache/midi-help.png',(await win.webContents.capturePage()).toPNG());
  await win.webContents.executeJavaScript("document.querySelector('[data-action=close]').click()");
  assert.equal(await win.webContents.executeJavaScript("document.querySelector('.mfl-dialog').open"),false);
  console.log('PASS actual Electron app: M4L entry points, guide panel, installed path, responsive bounds and close.');
  app.exit(0);
 }catch(error){console.error(error);app.exit(1);}
});
