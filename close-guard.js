// Explicit saves define the clean state. Autosave remains available for recovery.
function projectFingerprint(project=state){const copy={...project};delete copy.audioEmbedded;if(!copy.voiceChannels?.length)delete copy.voiceChannels;return JSON.stringify(copy)}
let savedProjectFingerprint=null;
function markProjectSaved(project=state){savedProjectFingerprint=projectFingerprint(project);try{localStorage.setItem('quinta-saved-fingerprint',savedProjectFingerprint)}catch{}}
function projectIsDirty(){return savedProjectFingerprint!==null&&projectFingerprint()!==savedProjectFingerprint}
window.addEventListener('load',()=>{
 if(typeof ensureVoiceChannels==='function')ensureVoiceChannels();
 try{savedProjectFingerprint=localStorage.getItem('quinta-saved-fingerprint')}catch{}
 if(savedProjectFingerprint===null)markProjectSaved();
});
if(window.quintaClose){
 let dialog;
 window.quintaClose.onRequest(()=>{
  if(!projectIsDirty()&&!recorderIsActive()){window.quintaClose.resolve(true);return}
  if(dialog?.open)return;
  dialog=document.createElement('dialog');dialog.className='session-dialog close-guard';
  dialog.innerHTML='<div class="close-guard-light">● QUINTA · SESIÓN</div><h2>¿Cerrar Quinta?</h2><p>Hay cambios sin guardar. Guardá la sesión para conservarlos.</p><p class="close-recording-note" hidden>La grabación está en curso. Terminála antes de cerrar.</p><div class="actions"><button class="close-cancel">Cancelar</button><button class="close-discard">Salir sin guardar</button><button class="close-save accent">Guardar y salir</button></div><p class="close-status" role="status"></p>';
  document.body.append(dialog);const active=recorderIsActive();dialog.querySelector('.close-recording-note').hidden=!active;
  if(active){dialog.querySelector('.close-save').disabled=true;dialog.querySelector('.close-discard').disabled=true}
  let resolved=false;const finish=allow=>{resolved=true;dialog.close();window.quintaClose.resolve(allow)};
  dialog.querySelector('.close-cancel').onclick=()=>finish(false);dialog.querySelector('.close-discard').onclick=()=>finish(true);
  dialog.querySelector('.close-save').onclick=async()=>{
   const button=dialog.querySelector('.close-save');button.disabled=true;
   try{if(window.quintaSaveProject&&await window.quintaSaveProject()){finish(true);return}dialog.querySelector('.close-status').textContent='Guardado cancelado o incompleto.'}
   catch(e){dialog.querySelector('.close-status').textContent=e.message}finally{button.disabled=false}
  };
  const currentDialog=dialog;dialog.onclose=()=>{currentDialog.remove();if(!resolved)window.quintaClose.resolve(false)};dialog.showModal();
 });
}
function recorderIsActive(){return (typeof recorder!=='undefined'&&recorder?.state==='recording')||(typeof asioRecording!=='undefined'&&asioRecording)}
