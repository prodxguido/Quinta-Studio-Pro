const {app,BrowserWindow,ipcMain}=require('electron'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
app.setPath('userData',fs.mkdtempSync(path.join(__dirname,'.build-cache','close-test-')));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,webPreferences:{offscreen:true,backgroundThrottling:false,preload:path.join(__dirname,'desktop','preload.cjs')}}),answers=[];
 ipcMain.on('resolve-close',(_,allow)=>answers.push(allow));
 const run=s=>win.webContents.executeJavaScript(s,true),pause=()=>new Promise(r=>setTimeout(r,100));
 try{
  await win.loadFile(path.join(__dirname,'index.html'));for(let i=0;i<100&&!await run("!!document.querySelector('.record-start') && typeof window.quintaSaveProject === 'function'");i++)await pause();
  assert(await run("typeof window.quintaSaveProject === 'function'"),'project save initialized');
  const request=async()=>{win.webContents.send('request-close');await pause()};
  await run('markProjectSaved()');await request();assert.equal(answers.pop(),true,'clean close');
  await run('state.tempo=state.tempo===120?121:120');await request();assert(await run("!!document.querySelector('.close-guard[open]')"));
  await run("document.querySelector('.close-cancel').click()");await pause();assert.equal(answers.pop(),false,'cancel');
  await request();await run("window.quintaSaveProject=async()=>false;document.querySelector('.close-save').click()");await pause();assert.equal(answers.length,0,'failed save stays open');
  await run("window.quintaSaveProject=async()=>{markProjectSaved();return true};document.querySelector('.close-save').click()");await pause();assert.equal(answers.pop(),true,'successful save');
  await run('state.tempo++');await request();await run("document.querySelector('.close-discard').click()");await pause();assert.equal(answers.pop(),true,'discard');
  console.log('PASS close guard clean, cancel, failed save, save and discard');app.exit(0);
 }catch(e){console.error(e);app.exit(1)}
});
