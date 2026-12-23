const {app,BrowserWindow,session}=require('electron'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
app.setPath('userData',fs.mkdtempSync(path.join(__dirname,'.build-cache','record-test-')));
app.commandLine.appendSwitch('use-fake-device-for-media-stream');app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1440,height:940,webPreferences:{offscreen:true,backgroundThrottling:false}});
 session.defaultSession.setPermissionRequestHandler((c,p,cb)=>cb(p==='media'));
 const run=s=>w.webContents.executeJavaScript(s,true),pause=ms=>new Promise(r=>setTimeout(r,ms));
 try{
 await w.loadFile(path.join(__dirname,'index.html'));
 for(let i=0;i<150&&!await run("!!document.querySelector('.record-start')");i++)await pause(100);
 assert(await run("!!document.querySelector('.session-screen') && !!document.querySelector('.record-start')"));
 assert(await run("!document.querySelector('.voice-strip') && !document.querySelector('.voice-record-disclosure').open"),'no phantom voices');
 await run("document.querySelector('.voice-record-disclosure').open=true");await pause(100);
 assert(await run("state.voiceChannels.length===1 && document.querySelectorAll('.voice-strip').length===1"),'first voice on opening');
 await run("[...document.querySelectorAll('.record-panel button')].find(b=>b.textContent.includes('Agregar canal de voz')).click()");
 assert(await run("state.voiceChannels.length===2 && document.querySelectorAll('.voice-strip').length===2"),'additional voice mixer');
 await run("voiceTarget.selectedIndex=0;markProjectSaved();");assert(await run('!projectIsDirty()'));
 await run("state.voiceChannels[0].gain=.5");assert(await run('projectIsDirty() && voiceMix({channelId:state.voiceChannels[0].id,gain:1}).gain===.5'));
 await run("document.querySelector('.record-monitor').click()");
 for(let i=0;i<100&&!await run('!!listenNode');i++)await pause(100);
 assert(await run('!!listenNode'),'independent microphone monitoring');
 await run("document.querySelector('.record-monitor').click()");
 assert(await run('!listenNode'),'monitor stopped');
 await run("document.querySelector('.record-start').click()");
 for(let i=0;i<100&&!await run("typeof recorder!=='undefined'&&recorder?.state==='recording'");i++)await pause(100);
 assert(await run("recorder?.state==='recording'"),'recording started');await pause(800);
 await run("document.querySelector('.record-start').click();stop()");
 for(let i=0;i<100&&!await run("!!state.audioClips?.length");i++)await pause(100);
 assert(await run("state.audioClips?.length===1"),'take saved');
 assert(await run("!!document.querySelector('.voice-loop-ruler') && !!document.querySelector('.voice-effects')"),'voice controls');
 await run("state.audioClips[0].compensation=100;state.audioClips[0].fx={reverb:.3,delay:.2,delayMs:250,feedback:.3};state.audioClips[0].loopEnabled=true;render()");
 assert(await run("takeStart(state.audioClips[0])<state.audioClips[0].start"),'positive compensation advances voice');
 assert(await run("(async()=>{const p=JSON.parse(await portableProject());return !!p.audioEmbedded[p.audioClips[0].media]})()"),'portable audio');
 await run("state.audioClips[0].start=2;render();play()");await pause(100);assert(await run('playing'));
 await run("stop();document.querySelector('.voice-record-disclosure').open=true;document.querySelector('.studio-mixer').open=true;document.querySelector('.voice-effects').open=true;document.querySelector('.studio-mixer').scrollIntoView({block:'center'})");await pause(200);
 const rendered=await run(`(async()=>{
  state.tempo=120;$('grid').value='0.25';const b=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);b.getChannelData(0)[Math.round(ctx.sampleRate*.1)]=.5;
  takeBuffers.set('impulse-test',b);state.audioClips=[{id:'impulse',media:'impulse-test',name:'Test',start:4.13,length:2,offset:0,compensation:100}];
  const [r]=await quintaAudioExports();const bytes=Uint8Array.from(atob(r.wav),c=>c.charCodeAt(0));const decoded=await ctx.decodeAudioData(bytes.buffer);
  const data=decoded.getChannelData(0),peak=data.findIndex(x=>Math.abs(x)>.2);return {start:r.start_time,peak:peak/decoded.sampleRate,duration:decoded.duration};
 })()`);
 assert(Math.abs(rendered.start-4.05)<1e-8,'grid and compensation '+JSON.stringify(rendered));assert(Math.abs(rendered.peak-.1)<.002,'sample placement '+JSON.stringify(rendered));assert(Math.abs(rendered.duration-1)<.002,'duration');
 const looped=await run(`(async()=>{
  const b=takeBuffers.get('impulse-test');b.getChannelData(0)[Math.round(ctx.sampleRate*.3)]=.5;
  Object.assign(state.audioClips[0],{loopEnabled:true,loopStart:.5,loopEnd:1,fx:{delay:.2,delayMs:100,feedback:.2}});
  const [r]=await quintaAudioExports(),bytes=Uint8Array.from(atob(r.wav),c=>c.charCodeAt(0));const decoded=await ctx.decodeAudioData(bytes.buffer),d=decoded.getChannelData(0);
  const peakNear=t=>{let p=0;for(let i=Math.round((t-.002)*decoded.sampleRate);i<Math.round((t+.002)*decoded.sampleRate);i++)p=Math.max(p,Math.abs(d[i]||0));return p};return [peakNear(.3),peakNear(.55),peakNear(.4)];
 })()`);
 assert(looped.every(x=>x>.05),'voice loop and delay '+JSON.stringify(looped));
 fs.writeFileSync(path.join(__dirname,'quinta-voz.png'),(await w.webContents.capturePage()).toPNG());
 console.log('PASS fake microphone recording, IndexedDB, portable project and playback');app.exit(0);
 }catch(e){console.error(e);app.exit(1)}
});
