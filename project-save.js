if(window.quintaDesktop?.projectFiles){
 const files=window.quintaDesktop.projectFiles;
 async function saveProject(as=false){
  let data;try{data=typeof portableProject==='function'?await portableProject():JSON.stringify(state,null,2)}catch(e){toast(e.message);return false}
  const result=await files({action:as?'saveAs':'save',data});
  if(result.ok&&typeof markProjectSaved==='function')markProjectSaved(JSON.parse(data));
  toast(result.ok?'Guardado: '+result.name:result.canceled?'Guardado cancelado.':result.message);return result.ok;
 }
 window.quintaSaveProject=saveProject;
 $('save').onclick=()=>saveProject();
 const saveAs=document.createElement('button');saveAs.textContent='Guardar como…';saveAs.onclick=()=>saveProject(true);$('save').after(saveAs);
 const saveDefault=document.createElement('button');saveDefault.textContent='Guardar en carpeta predeterminada…';saveDefault.onclick=async()=>{
  const name=prompt('Nombre de la sesión',state.projectName||'Mi sesión');if(!name)return;
  try{const data=typeof portableProject==='function'?await portableProject():JSON.stringify(state);const r=await files({action:'saveDefault',name,data});if(r.ok&&typeof markProjectSaved==='function')markProjectSaved(JSON.parse(data));toast(r.ok?'Guardado: '+r.name:r.message)}catch(e){toast(e.message)}
 };saveAs.after(saveDefault);
 const folder=document.createElement('button');folder.textContent='Carpeta de progresiones';folder.onclick=async()=>{const r=await files({action:'folder'});if(r.ok)toast('Carpeta predeterminada: '+r.directory);else if(!r.canceled)toast(r.message)};saveAs.after(folder);
 const oldReset=resetSession;resetSession=function(){files({action:'reset'});oldReset()};$('sessionDiscard').onclick=resetSession;
 $('sessionSave').onclick=async()=>{const buttons=[$('sessionSave'),$('sessionDiscard'),$('sessionCancel')];buttons.forEach(b=>b.disabled=true);try{if(await saveProject())resetSession()}finally{buttons.forEach(b=>b.disabled=false)}};
 const loadProject=$('file').onchange;$('file').onchange=async e=>{const before=state;await loadProject(e);await files({action:'reset'});if(state!==before&&typeof markProjectSaved==='function')markProjectSaved()};
 $('load').onclick=async()=>{const r=await files({action:'open'});if(!r.ok){if(!r.canceled)toast(r.message);return}const before=state;await loadProject({target:{files:[{text:async()=>r.data}],value:''}});if(state===before)await files({action:'reset'});else{if(typeof markProjectSaved==='function')markProjectSaved();toast('Abierto: '+r.name)}};
}
