/* Installation and access UI, separate from the legacy project receiver. */
(()=>{
 const api=window.quintaDesktop?.maxForLive;if(!api)return;
 const actions=document.querySelector('main>header .actions');if(!actions)return;
 const load=document.createElement('button');load.textContent='Cargar dispositivo Max for Live';
 const help=document.createElement('button');help.textContent='Ayuda M4L';help.title='Instalación, ubicación y uso de QUINTA MIDI';
 actions.append(load,help);
 const style=document.createElement('style');style.textContent=`
 .mfl-dialog{width:min(660px,calc(100vw - 32px));max-height:85vh;overflow:auto;background:#171d1b;color:#edf0e8;border:1px solid #39463b;border-radius:16px;padding:28px;box-shadow:0 25px 90px #0008}
 .mfl-dialog::backdrop{background:#060b09c9}.mfl-dialog h2{font-size:25px;margin:8px 0 18px}.mfl-dialog p,.mfl-dialog li{line-height:1.65}.mfl-dialog li{margin:8px 0}.mfl-dialog .mfl-path{display:block;background:#101512;border:1px solid #303b32;border-radius:8px;padding:12px;overflow-wrap:anywhere;font-size:12px;color:#c6d5c7}.mfl-dialog .mfl-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}.mfl-dialog .mfl-status{color:#ceef86;font-size:13px;white-space:pre-wrap}.mfl-dialog .mfl-close{float:right}.mfl-dialog small{color:#9eae9f}
 `;document.head.append(style);
 const panel=document.createElement('dialog');panel.className='mfl-dialog';panel.setAttribute('aria-labelledby','mfl-title');
 panel.innerHTML=`<button class="mfl-close" data-action="close" aria-label="Cerrar ayuda">Cerrar</button><span class="eyebrow">ABLETON LIVE / MAX FOR LIVE</span><h2 id="mfl-title">QUINTA MIDI</h2><p>Tu estudio de armonía, dentro de una pista de Live.</p><ol><li>Abrí Live y seleccioná una <b>pista MIDI</b>.</li><li>Cargá <b>QUINTA MIDI</b> y colocá tu sintetizador después del dispositivo.</li><li>Abrí el editor, elegí tonalidad y grados o generá una progresión. Pulsá <b>Play en Live</b> para escuchar.</li><li><b>Crear clip MIDI</b> utiliza un slot vacío de Session y cambia a modo entrada. Lanzá ese clip para reproducirlo.</li></ol><p><b>Siempre a mano:</b> buscá QUINTA MIDI en User Library y asignale un color de Colecciones en el navegador de Live. También podés guardar QUINTA y tu sintetizador en un Instrument Rack dentro de Live.</p><small>Requiere Live con Max for Live. QUINTA MIDI no necesita Control Surface ni el receptor usado por “Enviar a Ableton”.</small><p><b>Ubicación instalada</b></p><code class="mfl-path"></code><p class="mfl-status" role="status" aria-live="polite"></p><div class="mfl-actions"><button class="accent" data-action="open">Cargar en Ableton</button><button data-action="folder">Mostrar carpeta</button><button data-action="guide">Guía completa</button><button data-action="repair">Instalar / reparar</button><button data-action="choose-library">Elegir User Library…</button></div><p><small>Si moviste tu biblioteca, elegí su carpeta raíz. Reparar conserva un respaldo de los archivos anteriores; las actualizaciones usarán esta ubicación. Cerrá Live antes de actualizar los archivos del dispositivo.</small></p>`;
 document.body.append(panel);
 const message=panel.querySelector('.mfl-status'),location=panel.querySelector('.mfl-path');
 let busy=false;
 async function refresh(){const r=await api('status');location.textContent=r.devicePath||'Todavía no hay una instalación registrada.';message.textContent=r.message+(r.updateAvailable?' Hay una versión nueva incluida en esta app. Usá Instalar / reparar.':'');return r;}
 async function show(){if(!panel.open)panel.showModal();return refresh();}
 async function perform(action){
  if(busy)return;busy=true;const buttons=[...panel.querySelectorAll('[data-action]:not([data-action="close"])')];buttons.forEach(b=>b.disabled=true);
  try{message.textContent=['repair','choose-library'].includes(action)?'Preparando instalación…':'Abriendo…';const result=await api(action);await refresh();if(!result.canceled)message.textContent=result.message||'Guía abierta.';}
  catch(e){message.textContent='No se pudo completar: '+e.message;}
  finally{busy=false;buttons.forEach(b=>b.disabled=false);}
 }
 load.onclick=async()=>{try{const r=await show();if(r.installed&&!r.updateAvailable)await perform('open');}catch(e){message.textContent=e.message;}};
 help.onclick=()=>show().catch(e=>message.textContent=e.message);
 panel.addEventListener('click',event=>{const action=event.target.closest('[data-action]')?.dataset.action;if(action==='close')panel.close();else if(action)perform(action);});
})();
