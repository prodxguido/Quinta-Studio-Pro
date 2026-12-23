// Presentation only: move existing controls, preserving their handlers and IDs.
(()=>{
 function install(){
  if(document.body.classList.contains('quinta-studio'))return true;
  const main=document.querySelector('main'),editor=document.querySelector('.editor');
  if(!document.querySelector('.edit-disclosure')||!document.querySelector('.advanced-harmony')||!document.querySelector('.arrange-panel')||!document.querySelector('.mixer-frame')||!document.querySelector('.quick-channels'))return false;
  document.body.classList.add('quinta-studio');
  const css=document.createElement('link');css.rel='stylesheet';css.href='studio-shell.css';css.onload=()=>requestAnimationFrame(()=>fit());document.head.append(css);
  const arcade=document.createElement('link');arcade.rel='stylesheet';arcade.href='arcade.css';arcade.onload=()=>requestAnimationFrame(()=>fit());document.head.append(arcade);
  const header=main.querySelector('header'),actions=header.querySelector('.actions');
  const brand=document.createElement('div');brand.className='studio-brand';brand.innerHTML='<strong>QUINTA <span>/</span></strong><span>HARMONIC STUDIO</span>';header.prepend(brand);
  function menu(title,ids){const details=document.createElement('details');details.className='studio-menu';const summary=document.createElement('summary');summary.textContent=title;const content=document.createElement('div');content.className='studio-menu-content';details.append(summary,content);actions.prepend(details);ids.forEach(id=>{const node=document.getElementById(id);if(node)content.append(node)});return details;}
  // All remaining header actions stay reachable, including late desktop actions.
  const project=menu('Proyecto',[]),settings=menu('Integración',[]);
  function organize(){for(const node of [...actions.children]){if(node.tagName!=='BUTTON'||['save','export','sendLive'].includes(node.id))continue;(/update|live|m4l|midi|install/i.test(node.id)?settings:project).lastElementChild.append(node);}}
  organize();new MutationObserver(organize).observe(actions,{childList:true});
  document.addEventListener('click',e=>{for(const menu of [project,settings])if(!menu.contains(e.target))menu.open=false});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){project.open=false;settings.open=false}});
  const toolbar=document.querySelector('.toolbar');toolbar.prepend(document.getElementById('play'));
  const footer=editor.querySelector('footer');footer.classList.add('performance-options');
  const title=editor.querySelector('h2');for(const node of title.childNodes)if(node.nodeType===3)node.textContent=' Progresión y notas';
  document.querySelector('.degrees h2').textContent='Paleta armónica';
  const inspector=document.querySelector('.inspector');inspector.querySelector('h2').textContent='Inspector';
  function group(title,nodes){const section=document.createElement('section');section.className='inspector-group';const h=document.createElement('h3');h.textContent=title;section.append(h);nodes.filter(Boolean).forEach(n=>section.append(n));return section;}
  const quality=document.getElementById('quality').closest('label'),inversion=document.getElementById('inv').closest('.pair'),bass=document.getElementById('bass').closest('label');
  const voicing=document.getElementById('openvoicing').closest('.pair'),movement=document.getElementById('movement').closest('label'),locks=document.getElementById('locktop').closest('.pair'),voice=document.getElementById('voice');
  const anchor=document.createElement('div');quality.before(anchor);
  anchor.replaceWith(group('Acorde',[quality,inversion,bass]),group('Disposición de voces',[voicing]),group('Conducción de voces',[movement,locks,voice]));
  const channels=document.querySelector('.channels');const mixer=document.createElement('details');mixer.className='studio-mixer';const summary=document.createElement('summary');summary.textContent='Mezclador · sonidos y efectos';channels.before(mixer);mixer.append(summary,channels);
  // Navigation must reveal collapsed ancestors before scrolling or focusing.
  const jump=document.getElementById('studioJump'),oldJump=jump.onchange;
  jump.onchange=e=>{if(e.target.value!==''){const target=jumpTargets[Number(e.target.value)]?.[1];for(let n=target;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;}oldJump(e);};
  const context=document.createElement('div');context.className='studio-context';context.setAttribute('aria-live','polite');editor.prepend(context);
  const paint=()=>{const channel=activeTrack<0?'Acordes':tracks()[activeTrack]?.name||'Canal';context.textContent='EDITANDO / '+channel;};
  new MutationObserver(paint).observe(document.getElementById('trackList'),{childList:true,subtree:true});paint();
  // A bounded workstation replaces the vertically stacked document.
  const palette=document.querySelector('.degrees');context.after(palette);
  const dock=document.createElement('div');dock.className='studio-dock';main.append(dock);dock.append(mixer);
  const explore=document.createElement('dialog');explore.className='session-dialog studio-explore';
  const exploreHead=document.createElement('div');exploreHead.className='explore-heading';
  const exploreTitle=document.createElement('h2');exploreTitle.textContent='Herramientas y versiones';
  const close=document.createElement('button');close.textContent='Cerrar';close.onclick=()=>explore.close();exploreHead.append(exploreTitle,close);explore.append(exploreHead);document.body.append(explore);
  for(const node of [...main.children])if(![header,toolbar,document.querySelector('.arrange-panel'),document.querySelector('.workspace'),dock].includes(node)&&!['INPUT','SCRIPT'].includes(node.tagName)&&node.id!=='toast')explore.append(node);
  for(let node=footer.nextElementSibling;node;){const next=node.nextElementSibling;explore.append(node);node=next;}
  const browse=document.createElement('button');browse.textContent='Herramientas y versiones';browse.onclick=()=>explore.showModal();dock.append(browse);
  const hint=document.createElement('span');hint.className='dock-hint';hint.textContent='ESPACIO · reproducir / detener';dock.append(hint);
  const previousJump=jump.onchange;
  jump.onchange=e=>{if(e.target.value!==''){const target=jumpTargets[Number(e.target.value)]?.[1];if(target&&explore.contains(target))explore.showModal();}previousJump(e);};
  // Include tools moved into the accessible library dialog in the jump list.
  const originalDestinations=studioDestinations;
  studioDestinations=function(){const result=originalDestinations();for(const summary of explore.querySelectorAll('details > summary')){const node=summary.parentElement;if(!result.some(([,target])=>target===node))result.push([summary.textContent.trim(),node]);}return result;};
  const caption=document.createElement('div');caption.className='canvas-caption';caption.innerHTML='<span>PIANO ROLL</span><span>Doble clic · dibujar &nbsp; / &nbsp; Shift + clic · seleccionar</span>';document.getElementById('rollwrap').before(caption);
  const workspace=document.querySelector('.workspace');
  const rail=document.createElement('nav');rail.className='studio-rail';rail.setAttribute('aria-label','Canales y loops');
  const railLabel=document.createElement('div');railLabel.className='rail-label';railLabel.textContent='Canales';
  const channelButtons=document.querySelector('.quick-channels');
  const loops=document.createElement('button');loops.textContent='Loops';
  loops.onclick=()=>{mixer.open=!mixer.open;summary.focus();};
  rail.append(railLabel,channelButtons,loops);workspace.prepend(rail);
  const projectTitle=document.createElement('div');projectTitle.className='studio-project';
  const projectName=document.createElement('strong'),projectLength=document.createElement('span');
  projectTitle.append(projectName,projectLength);brand.after(projectTitle);
  const playButton=document.getElementById('play');playButton.classList.add('studio-play');
  const reflectPlayback=()=>playButton.setAttribute('aria-label',playing?'Detener':'Reproducir');
  new MutationObserver(reflectPlayback).observe(playButton,{childList:true});reflectPlayback();
  const position=document.getElementById('position');
  const beatDisplay=document.createElement('span');beatDisplay.className='studio-position';
  const showPosition=()=>{beatDisplay.textContent=playing?(position.textContent.match(/\d+/)?.[0]||'1'):'1';};
  if(position){new MutationObserver(showPosition).observe(position,{childList:true});new MutationObserver(showPosition).observe(playButton,{childList:true});showPosition();beatDisplay.setAttribute('aria-label','Compás actual');playButton.after(beatDisplay);}
  const timeSignature=document.createElement('span');timeSignature.className='studio-signature';timeSignature.textContent='4/4';document.getElementById('tempo').closest('label').after(timeSignature);
  toolbar.append(document.getElementById('export'));
  const arrangement=document.querySelector('.arrange-panel');context.after(arrangement);arrangement.after(palette);
  const random=document.getElementById('randomProgression');
  random.textContent='⤨ Probar variación';
  const progressionOptions=document.createElement('details');progressionOptions.className='progression-options';
  progressionOptions.innerHTML='<summary>Más</summary>';
  const progressionMenu=document.createElement('div');progressionMenu.className='studio-menu-content';
  progressionOptions.append(progressionMenu);random.after(progressionOptions);
  for(const id of ['preset','randomChordCount','clear']){const control=document.getElementById(id);if(control)progressionMenu.append(control);}
  const noteOptions=document.createElement('details');noteOptions.className='notes-options';
  noteOptions.innerHTML='<summary>Edición</summary>';
  const noteTools=document.createElement('div');noteTools.className='studio-menu-content';
  noteOptions.append(noteTools);caption.firstElementChild.after(noteOptions);
  const noteControls=document.getElementById('grid').closest('.studio-controls');
  for(const item of [...noteControls.children])if(!['grid','expandRoll','selectionCount'].includes(item.id))noteTools.append(item);
  const editingTools=editor.querySelector('.edit-disclosure');
  noteTools.append(editingTools,footer);
  const noteDestinations=studioDestinations;
  studioDestinations=function(){
   const result=noteDestinations();
   if(!result.some(([,node])=>node===editingTools))result.push(['Herramientas de edición',editingTools]);
   return result;
  };
  caption.append(noteControls);
  const inspectQuick=document.createElement('div');inspectQuick.className='inspector-quick inspector-group';
  const chordSummary=document.createElement('div');chordSummary.className='inspector-chord';
  chordSummary.append(inspector.querySelector('.detail-heading')||document.getElementById('chordname'),document.getElementById('notes'));
  chordSummary.querySelector('#delete').textContent='Eliminar';
  inspectQuick.append(chordSummary,inversion);
  const inspectMore=document.createElement('details');inspectMore.className='inspector-more';
  inspectMore.innerHTML='<summary>Acorde y voces</summary>';
  for(const item of [...inspector.children])if(!item.matches('.sectiontitle,hr'))inspectMore.append(item);
  inspectQuick.append(inspectMore);inspector.append(inspectQuick);
  const status=document.createElement('span');status.className='studio-status';dock.append(status);
  const updateView=()=>{
   const channel=tracks()[activeTrack];
   const name=channel?.name||'Acordes';
   context.textContent=channel?'Editar '+name:'Componer acordes';
   caption.firstElementChild.textContent='Notas · '+name;
   projectName.textContent=state.projectName||'Proyecto sin título';
   const bars=Math.ceil(timeline()/4);
   projectLength.textContent=bars===1?'1 compás':bars+' compases';
   status.textContent=(tracks().length+2)+' canales';
   [...channelButtons.children].forEach((button,i)=>{
    if(button.querySelector('.track-preview'))return;
    const track=tracks()[i-1],sound=document.createElement('span');sound.className='track-sound';
    const preset=(i?document.querySelectorAll('#trackList .preset-browser > summary')[i]:toolbar.querySelector('.preset-browser > summary'));
    sound.textContent=preset?.textContent.trim()||(track?'Canal MIDI':'Sonido global');
    const preview=document.createElement('span');preview.className='track-preview';preview.setAttribute('aria-hidden','true');
    const notes=track?.notes||state.chords.slice(0,4).flatMap(chord=>chord.notes.slice(0,3));
    for(const note of notes.slice(0,12)){const mark=document.createElement('i');mark.style.setProperty('--pitch',String(note.pitch%9));preview.append(mark);}
    button.append(sound,preview);
   });
  };
  new MutationObserver(updateView).observe(document.getElementById('trackList'),{childList:true,subtree:true});updateView();
  document.querySelector('body > aside')?.setAttribute('hidden','');
  // A single screen owns transport, harmony settings and the note editor.
  // Move live nodes so listeners, keyboard behavior and saved state stay intact.
  workspace.prepend(toolbar);
  const digitalRoll=document.createElement('section');digitalRoll.className='digital-roll';
  digitalRoll.setAttribute('aria-label','Pantalla de notas y loop');
  const rollViewport=document.getElementById('rollwrap');
  const loopControls=editor.querySelector('.loop-panel');
  caption.before(digitalRoll);digitalRoll.append(caption,loopControls,rollViewport);
  mixer.addEventListener('toggle',()=>{if(mixer.open)requestAnimationFrame(()=>mixer.querySelector('.channels').scrollTop=0)});
  // Read the existing playhead; presentation never schedules or changes audio.
  const reflectChordPlayback=()=>{
   const head=document.getElementById('playhead');
   const beat=playing&&head&&!head.hidden?(parseFloat(head.style.left)-52)/unit:-1;
   let offset=0;
   [...document.getElementById('chords').children].forEach((card,i)=>{
    const duration=state.chords[i]?.duration||0;
    card.classList.toggle('is-sounding',beat>=offset&&beat<offset+duration);
    offset+=duration;
   });
   document.body.classList.toggle('arcade-playing',playing);
  };
  const playbackObserver=new MutationObserver(reflectChordPlayback);
  playbackObserver.observe(document.getElementById('roll'),{subtree:true,attributes:true,attributeFilter:['style','hidden'],childList:true});
  playbackObserver.observe(playButton,{childList:true});
  window.addEventListener('pagehide',()=>playbackObserver.disconnect(),{once:true});
  return true;
 }
 const timer=setInterval(()=>{if(install())clearInterval(timer)},50);
 window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
})();
