const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cache=path.join(__dirname,'.build-cache');fs.mkdirSync(cache,{recursive:true});
app.setPath('userData',fs.mkdtempSync(path.join(cache,'studio-shell-')));app.commandLine.appendSwitch('mute-audio');
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1440,height:1000,webPreferences:{offscreen:true,backgroundThrottling:false}});
 session.defaultSession.webRequest.onBeforeRequest({urls:['https://*/*','http://*/*']},(_d,cb)=>cb({cancel:true}));
 const run=async code=>{
  const result=await win.webContents.executeJavaScript(`(()=>{try{const value=eval(${JSON.stringify(code)});return {value:typeof value==='object'?undefined:value}}catch(error){return {error:error.stack}}})()`,true);
  if(result.error)throw Error(result.error);
  return result.value;
 },pause=ms=>new Promise(ok=>setTimeout(ok,ms));
 try{
  await win.loadFile(path.join(__dirname,'index.html'));
  for(let i=0;i<100&&!await run("!!document.querySelector('.studio-mixer')");i++)await pause(50);
  assert(await run("!!document.querySelector('.studio-mixer')"),'shell initialized');
  await run("document.querySelector('[data-part=progression]').click();document.querySelector('#arrangeTakes button').click();$('arrangeSave').click()");
  assert(await run("$('play').closest('.toolbar') !== null"));
  for(const id of ['quality','inv','duration','bass','openvoicing','omit','movement','locktop','lockbass','voice'])assert(await run(`!!document.getElementById('${id}').closest('.inspector-group')`),id);
  assert(await run("!!$('prepare').closest('.advanced-harmony') && !!$('borrow').closest('.advanced-harmony')"));
  await run("state.chords=[0,4,5,3].map(index=>materialize(degree(index)));render()");
  for(const part of ['melody','bass']){
   await run(`document.querySelector('[data-part=${part}]').click();arrangeSeed=7;document.querySelector('#arrangeTakes button').click()`);
   assert(await run("!$('arrangeSave').disabled"),await run("$('arrangeStatus').textContent"));
   await run("$('arrangeSave').click()");
   await pause(60);
  }
  assert(await run("tracks().length===2 && document.querySelectorAll('.studio-rail .quick-channels button').length===3"));
  await run("document.querySelector('.quick-channels button').click();$('chords').children[1].click();fit()");
  await run("refreshJump();$('studioJump').value=String(jumpTargets.findIndex(([name])=>name==='Canales y mezcla'));$('studioJump').dispatchEvent(new Event('change')); ");
  assert(await run("document.querySelector('.studio-mixer').open"),'jump opens mixer');
  await pause(100);fs.writeFileSync(path.join(cache,'studio-shell-mixer.png'),(await win.webContents.capturePage()).toPNG());
  await run("document.querySelector('.studio-mixer').open=false;window.scrollTo(0,0)");await pause(200);
  fs.writeFileSync(path.join(cache,'studio-shell-desktop.png'),(await win.webContents.capturePage()).toPNG());
  assert(await run("document.querySelector('.inspector').getBoundingClientRect().left >= document.querySelector('.editor').getBoundingClientRect().right-1"),'inspector beside progression');
  for(const width of [1440,1024,768,390]){
   win.setSize(width,1000);await pause(100);
   assert(await run('document.documentElement.scrollWidth <= innerWidth+1'),'no page overflow at '+width);
   assert(await run("document.querySelector('[data-part=melody]').getBoundingClientRect().width > 0"));
  }
  fs.writeFileSync(path.join(cache,'studio-shell-mobile.png'),(await win.webContents.capturePage()).toPNG());
  console.log('PASS Studio shell: inspector controls, persistent transport, mixer navigation, generation and responsive widths.');app.exit(0);
 }catch(error){console.error(error);app.exit(1)}
});
