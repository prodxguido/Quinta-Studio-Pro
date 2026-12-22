// Deterministic device builder. The MIDI AMXD header comes from the existing device.
const fs=require('node:fs'),path=require('node:path');
const dir=__dirname;
function box(id,text,x,y,w=160,extra={}){return {box:{id,maxclass:'newobj',text,patching_rect:[x,y,w,22],...extra}};}
function wire(a,ao,b,bi=0){return {patchline:{source:[a,ao],destination:[b,bi]}};}
const common={fileversion:1,appversion:{major:9,minor:1,revision:4,architecture:'x64',modernui:1},classnamespace:'box',openinpresentation:1,default_fontname:'Arial',default_fontsize:12,bgcolor:[0.055,0.067,0.075,1]};
const editor={...common,rect:[100,100,1120,700],openrect:[100,100,1120,700],title:'QUINTA MIDI · Harmony Studio',enablehscroll:0,enablevscroll:0,toolbarvisible:0,boxes:[
 box('in','inlet',20,730,40),box('out','outlet',250,730,40),
 {box:{id:'ui',maxclass:'jsui',filename:'quinta-ui.js',jsarguments:[0],numinlets:1,numoutlets:1,patching_rect:[0,0,1120,700],presentation:1,presentation_rect:[0,0,1120,700],border:0}},
 box('this','thispatcher',440,730),box('load','loadmess window flags nozoom nogrow, window exec',440,770,320)
],lines:[wire('in',0,'ui'),wire('ui',0,'out'),wire('load',0,'this')]};
const patch={patcher:{...common,rect:[100,100,1000,640],openrect:[0,0,820,169],devicewidth:820,title:'QUINTA MIDI',description:'Progresiones, armonización de melodías y arreglos de bajo con tomas comparables',boxes:[
 {box:{id:'compact',maxclass:'jsui',filename:'quinta-ui.js',jsarguments:[1],numinlets:1,numoutlets:1,patching_rect:[0,0,820,169],presentation:1,presentation_rect:[0,0,820,169],border:0}},
 box('engine','js quinta-device.js',230,240,170,{varname:'quinta_state'}),
 box('editor','p QUINTA_Editor',600,240,150,{patcher:editor}),box('pcontrol','pcontrol',600,210),
 box('thisdevice','live.thisdevice',20,200),box('init','t b b',20,232,50),box('initmsg','init',20,264,40,{maxclass:'message'}),
 box('start','1',90,264,30,{maxclass:'message'}),box('clock','metro 5',90,300,70),box('transport','transport',90,335,90),
 box('ticks','prepend ticks',200,370),box('play','prepend transportstate',20,405,170),
 box('midiin','midiin',470,330,60),box('gate','gate',470,370,60),box('flush','midiflush',470,410,80),box('midiout','midiout',300,500,70),
 box('route','route mode flush',630,345),box('flushbang','t b',750,385,40),
 box('pattr','pattr saved_state @bindto quinta_state',230,550,410,{varname:'saved_state',saved_object_attributes:{parameter_enable:1,parameter_mappable:0},saved_attribute_attributes:{valueof:{parameter_longname:'QUINTA composition',parameter_shortname:'Composition',parameter_type:3,parameter_invisible:1}}})
],lines:[wire('compact',0,'engine'),wire('engine',1,'compact'),wire('engine',1,'editor'),wire('editor',0,'engine'),wire('engine',2,'pcontrol'),wire('pcontrol',0,'editor'),
wire('thisdevice',0,'init'),wire('init',1,'initmsg'),wire('initmsg',0,'engine'),wire('init',0,'start'),wire('start',0,'clock'),wire('clock',0,'transport'),wire('transport',7,'ticks'),wire('ticks',0,'engine'),wire('transport',6,'play'),wire('play',0,'engine'),wire('engine',0,'midiout'),wire('midiin',0,'gate',1),wire('gate',0,'flush'),wire('flush',0,'midiout'),wire('engine',3,'route'),wire('route',0,'gate'),wire('route',1,'flushbang'),wire('flushbang',0,'flush')],
parameters:{pattr:['QUINTA composition','Composition',0]},dependency_cache:['quinta-engine.js','quinta-device.js','quinta-ui.js'].map(name=>({name,type:'TEXT',implicit:1}))}};
const json=JSON.stringify(patch,null,2)+'\n';fs.writeFileSync(path.join(dir,'QUINTA MIDI.maxpat'),json);
const original=fs.readFileSync(path.join(dir,'..','QUINTA Receiver.amxd')),header=original.subarray(0,28);
if(header.toString('ascii',0,4)!=='ampf'||header.toString('ascii',24,28)!=='ptch')throw Error('Unexpected AMXD header');
const content=Buffer.from(json+'\0'),size=Buffer.alloc(4);size.writeUInt32LE(content.length);
fs.writeFileSync(path.join(dir,'QUINTA MIDI.amxd'),Buffer.concat([header,size,content]));
console.log('Built QUINTA MIDI.amxd ('+content.length+' bytes). Keep the three JS files beside it.');
