const panelNames=["playlist","channelRack","pianoRoll","mixer","browser"];
const panels=new Map(panelNames.map(name=>[name,document.querySelector(`[data-panel-window="${name}"]`)]));
const buttons=[...document.querySelectorAll("[data-panel]")];
const status=document.querySelector("#status");
const desktop=document.querySelector("#desktop");
const channelRows=[...document.querySelectorAll(".steps")];
const defaults={playlist:true,channelRack:true,pianoRoll:false,mixer:false,browser:true};
let state={...defaults};
let workspace=null;
const panelIds={playlist:0,channelRack:1,pianoRoll:2,mixer:3,browser:4};
function announce(message){status.textContent=message;}
function render(){
  for(const [name,panel] of panels){panel.hidden=!state[name];}
  if(workspace){
    for(const [name,panel] of panels){
      const id=panelIds[name];
      panel.hidden=workspace.lynx_web_workspace_visible(id)!==1;
      state[name]=!panel.hidden;
      panel.style.left=`${workspace.lynx_web_workspace_x(id)}px`;
      panel.style.top=`${workspace.lynx_web_workspace_y(id)}px`;
      panel.style.width=`${workspace.lynx_web_workspace_w(id)}px`;
      panel.style.height=`${workspace.lynx_web_workspace_h(id)}px`;
      panel.classList.toggle("maximised",workspace.lynx_web_workspace_maximised(id)===1);
      panel.style.right="auto";panel.style.bottom="auto";
    }
    const count=workspace.lynx_web_workspace_stack_size();
    for(let i=0;i<count;i++){
      const id=workspace.lynx_web_workspace_stack_panel(i);
      const name=Object.keys(panelIds).find(key=>panelIds[key]===id);
      if(name)panels.get(name).style.zIndex=String(i+1);
    }
  }
  for(const button of buttons)button.setAttribute("aria-pressed",String(Boolean(state[button.dataset.panel])));
  const any=panelNames.some(name=>state[name]);
  document.querySelector("#empty-hint").style.display=any?"none":"grid";
}
function togglePanel(name){
  if(!panels.has(name))return;
  if(workspace) workspace.lynx_web_workspace_toggle(panelIds[name]);
  else state[name]=!state[name];
  render();
  announce(`${name==="channelRack"?"Channel rack":name[0].toUpperCase()+name.slice(1)} ${state[name]?"shown":"hidden"}`);
}
buttons.forEach(button=>button.addEventListener("click",()=>togglePanel(button.dataset.panel)));
document.querySelectorAll("[data-hide]").forEach(button=>button.addEventListener("click",()=>{const name=button.dataset.hide;if(workspace)workspace.lynx_web_workspace_hide(panelIds[name]);else state[name]=false;render();}));
document.querySelectorAll("[data-max]").forEach(button=>button.addEventListener("click",()=>{
 const name=button.dataset.max;
 const panel=panels.get(name);
 if(workspace) workspace.lynx_web_workspace_toggle_maximised(panelIds[name]);
 else panel.classList.toggle("maximised");
 render();
 announce(panel.classList.contains("maximised")||workspace?.lynx_web_workspace_maximised(panelIds[name])===1?"Panel maximised":"Panel restored");
}));
for(const [channel,row] of channelRows.entries()){
 row.dataset.channelIndex=String(channel);
 for(let i=0;i<16;i++){
  const step=document.createElement("button");
  step.className="step";
  step.type="button";
  step.dataset.step=String(i);
  step.setAttribute("aria-label",`${row.dataset.channel} step ${i+1}`);
  step.setAttribute("aria-pressed","false");
  step.addEventListener("click",()=>{
   if(songModel){
    songModel.lynx_web_song_toggle_step(channel,i);
    renderRack();
    syncAudioSong();
    announce(`${row.dataset.channel} · step ${i+1} updated in the LYNX Song model`);
   }else{
    const on=step.classList.toggle("on");
    step.setAttribute("aria-pressed",String(on));
    announce(`${row.dataset.channel} step ${i+1} · local preview`);
   }
  });
  row.append(step);
 }
}
document.querySelectorAll(".mode-switch button").forEach(button=>button.addEventListener("click",()=>{
 const mode=button.dataset.mode==="song"?"song":"pattern";
 if(songModel && songModel.lynx_web_song_set_mode(mode==="song"?1:0)!==1){
  announce("Could not change LYNX playback mode");return;
 }
 document.querySelectorAll(".mode-switch button").forEach(b=>b.classList.toggle("active",b===button));
 pianoAudioNode?.port.postMessage({type:"play-mode",mode});
 announce(mode==="song"?"Song mode selected · Playlist clips use the production Song scheduler":"Pattern mode selected · production Pattern scheduler");
}));
document.querySelector("#tempo").addEventListener("change",event=>{
 const value=Number(event.target.value);
 if(!Number.isFinite(value)||value<20||value>300){event.target.value=songModel?songModel.lynx_web_song_bpm():120;announce("Tempo must be between 20 and 300 BPM");}
 else if(songModel && songModel.lynx_web_song_set_bpm(value)===1){pianoAudioNode?.port.postMessage({type:"tempo",bpm:value});announce(`Song tempo set to ${value} BPM`);}
 else announce(`Tempo display set to ${value} BPM · connect Song model to store it`);
});
document.querySelector("#play").addEventListener("click",async()=>{
 if(!songModel){announce("Load the production Song model before starting playback");return;}
 try{
  const node=await ensurePianoAudio();
  syncAudioSong();
  node.port.postMessage({type:"tempo",bpm:songModel.lynx_web_song_bpm()});
  node.port.postMessage({type:"transport-start"});
  announce("Pattern playback started · production LYNX scheduler and 3x Osc");
 }catch(_error){}
});
document.querySelector("#stop").addEventListener("click",()=>{
 pianoAudioNode?.port.postMessage({type:"transport-stop"});
 pianoAudioNode?.port.postMessage({type:"all-notes-off"});
 announce("Pattern playback stopped");
});
document.querySelector("#record").addEventListener("click",()=>announce("Recording UI preview · recording is not connected"));
document.querySelectorAll(".menus button").forEach(button=>button.addEventListener("click",()=>announce(`${button.textContent} menu is not implemented in the web port yet`)));
const shortcuts={F5:"playlist",F6:"channelRack",F7:"pianoRoll",F9:"mixer"};
window.addEventListener("keydown",event=>{
 if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)return;
 const panel=shortcuts[event.key];
 if(panel){event.preventDefault();togglePanel(panel);}
 if(event.altKey&&event.key.toLowerCase()==="b"){event.preventDefault();togglePanel("browser");}
});
let drag=null;
document.querySelectorAll(".drag-handle").forEach(handle=>{
 handle.addEventListener("pointerdown",event=>{
  if(event.target.closest("button"))return;
  const panel=handle.closest(".panel");
  if(panel.classList.contains("maximised"))return;
  const rect=panel.getBoundingClientRect();
  drag={panel,name:panel.dataset.panelWindow,x:event.clientX,y:event.clientY,left:panel.offsetLeft,top:panel.offsetTop};
  handle.setPointerCapture(event.pointerId);
 });
 handle.addEventListener("pointermove",event=>{
  if(!drag||drag.panel!==handle.closest(".panel"))return;
  const nextX=Math.max(0,drag.left+event.clientX-drag.x);
  const nextY=Math.max(0,drag.top+event.clientY-drag.y);
  if(workspace){
   workspace.lynx_web_workspace_move(panelIds[drag.name],Math.round(nextX),Math.round(nextY));
   render();
  }else{
   const maxLeft=Math.max(0,desktop.clientWidth-drag.panel.offsetWidth);
   const maxTop=Math.max(0,desktop.clientHeight-42);
   drag.panel.style.left=`${Math.min(maxLeft,nextX)}px`;
   drag.panel.style.top=`${Math.min(maxTop,nextY)}px`;
   drag.panel.style.right="auto";drag.panel.style.bottom="auto";
  }
 });
 const stop=()=>{drag=null;};
 handle.addEventListener("pointerup",stop);handle.addEventListener("pointercancel",stop);
});
render();

// The Channel Rack and Piano Roll edit the real production Song/Pattern model when WASM is available.
let songModel=null;
function renderMixer(){
 const strips=document.querySelector("#mixer-strips");
 if(!strips)return;
 strips.replaceChildren();
 if(!songModel)return;
 const count=songModel.lynx_web_song_mixer_count();
 for(let index=0;index<count;index++){
  const strip=document.createElement("div");
  strip.className="mixer-strip";
  if(index===0)strip.classList.add("selected");
  const title=document.createElement("b");
  title.textContent=index===0?"Master":"Insert "+index;
  strip.append(title);
  const meter=document.createElement("div");
  meter.className="meter";
  meter.innerHTML="<i></i>";
  strip.append(meter);
  const volumeLabel=document.createElement("label");
  volumeLabel.className="mixer-control";
  volumeLabel.textContent="Level";
  const volume=document.createElement("input");
  volume.type="range";volume.min="0";volume.max="2";volume.step="0.01";
  volume.value=String(songModel.lynx_web_song_mixer_value(index,0));
  volume.setAttribute("aria-label",title.textContent+" level");
  const levelValue=document.createElement("small");
  levelValue.textContent=Math.round(Number(volume.value)*100)+"%";
  volume.addEventListener("input",()=>{
   songModel.lynx_web_song_set_mixer_value(index,0,Number(volume.value));
   levelValue.textContent=Math.round(Number(volume.value)*100)+"%";
   syncAudioSong();
  });
  volumeLabel.append(volume,levelValue);strip.append(volumeLabel);
  const panLabel=document.createElement("label");
  panLabel.className="mixer-control";
  panLabel.textContent="Pan";
  const pan=document.createElement("input");
  pan.type="range";pan.min="-1";pan.max="1";pan.step="0.01";
  pan.value=String(songModel.lynx_web_song_mixer_value(index,1));
  pan.setAttribute("aria-label",title.textContent+" pan");
  const panValue=document.createElement("small");
  const updatePanLabel=()=>{const value=Number(pan.value);panValue.textContent=value===0?"Center":value<0?"L "+Math.round(-value*100):"R "+Math.round(value*100);};
  updatePanLabel();
  pan.addEventListener("input",()=>{songModel.lynx_web_song_set_mixer_value(index,1,Number(pan.value));updatePanLabel();syncAudioSong();});
  panLabel.append(pan,panValue);strip.append(panLabel);
  const toggles=document.createElement("div");
  toggles.className="mixer-toggles";
  const mute=document.createElement("button");
  mute.type="button";mute.textContent="M";mute.className="mixer-toggle";
  mute.setAttribute("aria-label",title.textContent+" mute");
  mute.setAttribute("aria-pressed",String(songModel.lynx_web_song_mixer_value(index,2)===1));
  mute.disabled=index===0;
  mute.addEventListener("click",()=>{const next=songModel.lynx_web_song_mixer_value(index,2)===1?0:1;songModel.lynx_web_song_set_mixer_value(index,2,next);renderMixer();syncAudioSong();});
  const solo=document.createElement("button");
  solo.type="button";solo.textContent="S";solo.className="mixer-toggle";
  solo.setAttribute("aria-label",title.textContent+" solo");
  solo.setAttribute("aria-pressed",String(songModel.lynx_web_song_mixer_value(index,3)===1));
  solo.disabled=index===0;
  solo.addEventListener("click",()=>{const next=songModel.lynx_web_song_mixer_value(index,3)===1?0:1;songModel.lynx_web_song_set_mixer_value(index,3,next);renderMixer();syncAudioSong();});
  toggles.append(mute,solo);strip.append(toggles);
  strips.append(strip);
 }
}
function renderRack(){
 for(const row of channelRows){
  const channel=Number(row.dataset.channelIndex);
  for(const step of row.children){
   const index=Number(step.dataset.step);
   const on=songModel? songModel.lynx_web_song_has_step(channel,index)===1 : step.classList.contains("on");
   step.classList.toggle("on",on);
   step.setAttribute("aria-pressed",String(on));
  }
 }
}
function renderPianoNotes(){
 const grid=document.querySelector(".note-grid");
 if(!grid)return;
 grid.replaceChildren();
 const notes=new Map();
 if(songModel){
  const count=songModel.lynx_web_song_note_count();
  for(let i=0;i<count;i++){
   const start=songModel.lynx_web_song_note_value(i,0);
   const key=songModel.lynx_web_song_note_value(i,2);
   const channel=songModel.lynx_web_song_note_value(i,4);
   notes.set(`${channel}:${key}:${start}`,true);
  }
 }
 const pitches=[72,71,69,67,65,64,62,60];
 for(let row=0;row<8;row++){
  for(let col=0;col<16;col++){
   const cell=document.createElement("button");
   cell.type="button";
   cell.className="note-cell";
   cell.setAttribute("aria-label",`Toggle note ${pitches[row]} at step ${col+1}`);
   const on=notes.has(`0:${pitches[row]}:${col*240}`);
   cell.classList.toggle("on",on);
   cell.setAttribute("aria-pressed",String(on));
   cell.addEventListener("click",()=>{
    if(!songModel){announce("Connect the production Song model to edit notes");return;}
    const wasOn=songModel.lynx_web_song_note_count()>=0 && [...Array(songModel.lynx_web_song_note_count()).keys()].some(i=>songModel.lynx_web_song_note_value(i,4)===0 && songModel.lynx_web_song_note_value(i,2)===pitches[row] && songModel.lynx_web_song_note_value(i,0)===col*240);
    if(songModel.lynx_web_song_toggle_note(0,pitches[row],col*240,240)!==1){announce("Could not edit this note");return;}
    renderPianoNotes();
    syncAudioSong();
    announce(`Pattern 1 · ${wasOn?"note removed":"note added"}`);
   });
   grid.append(cell);
  }
 }
}

// Playlist clips are stored and edited in the same production Song model as patterns and notes.
function renderPlaylist(){
 const grid=document.querySelector("#arrangement-grid");
 if(!grid)return;
 grid.querySelectorAll(".clip").forEach(clip=>clip.remove());
 if(!songModel)return;
 const count=songModel.lynx_web_song_clip_count();
 for(let i=0;i<count;i++){
  const pattern=songModel.lynx_web_song_clip_value(i,0);
  const track=songModel.lynx_web_song_clip_value(i,1);
  const start=songModel.lynx_web_song_clip_value(i,2);
  const length=songModel.lynx_web_song_clip_value(i,3);
  const clip=document.createElement("button");
  clip.type="button";
  clip.className="clip clip-red";
  clip.style.setProperty("--row",String(track));
  clip.style.setProperty("--start",String(start/3840));
  clip.style.setProperty("--span",String(length/3840));
  clip.textContent=`Pattern ${pattern+1}`;
  clip.title="Double-click to remove this pattern clip";
  clip.setAttribute("aria-label",`Pattern ${pattern+1}, track ${track+1}, bar ${start/3840+1}. Double-click to remove.`);
  let clipDrag=null;
  clip.addEventListener("pointerdown",event=>{
   if(event.button!==0)return;
   event.preventDefault();
   clip.setPointerCapture(event.pointerId);
   clipDrag={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,moved:false};
   clip.classList.add("dragging");
  });
  clip.addEventListener("pointermove",event=>{
   if(!clipDrag||clipDrag.pointerId!==event.pointerId)return;
   const dx=event.clientX-clipDrag.startX,dy=event.clientY-clipDrag.startY;
   if(Math.abs(dx)+Math.abs(dy)>4)clipDrag.moved=true;
   if(!clipDrag.moved)return;
   const bounds=grid.getBoundingClientRect();
   const barsPerPixel=16/Math.max(1,grid.scrollWidth);
   const previewBar=Math.max(0,Math.min(15.75,start/3840+dx*barsPerPixel));
   const previewTrack=Math.max(0,Math.min(5,Math.round(track+dy/47)));
   clip.style.setProperty("--start",String(previewBar));
   clip.style.setProperty("--row",String(previewTrack));
  });
  const finishClipDrag=event=>{
   if(!clipDrag||clipDrag.pointerId!==event.pointerId)return;
   const moved=clipDrag.moved;
   clipDrag=null;
   clip.classList.remove("dragging");
   if(!moved){clip.style.setProperty("--row",String(track));clip.style.setProperty("--start",String(start/3840));return;}
   const bounds=grid.getBoundingClientRect();
   const x=Math.max(0,event.clientX-bounds.left+grid.scrollLeft);
   const y=Math.max(0,event.clientY-bounds.top+grid.scrollTop);
   const targetBar=Math.max(0,Math.min(15,Math.floor(x/Math.max(1,grid.scrollWidth)*16)));
   const targetTrack=Math.max(0,Math.min(5,Math.floor(y/47)));
   const targetTick=targetBar*3840;
   if(songModel.lynx_web_song_move_clip(i,targetTrack,targetTick)===1){
    renderPlaylist();
    syncAudioSong();
    announce(`Pattern ${pattern+1} moved to track ${targetTrack+1}, bar ${targetBar+1}`);
   }else{renderPlaylist();announce("Could not move this Playlist clip");}
  };
  clip.addEventListener("pointerup",finishClipDrag);
  clip.addEventListener("pointercancel",()=>{clipDrag=null;renderPlaylist();});
  clip.addEventListener("dblclick",()=>{
   if(songModel.lynx_web_song_remove_clip(i)===1){renderPlaylist();syncAudioSong();announce("Playlist clip removed from the production Song");}
  });
  grid.append(clip);
 }
}
document.querySelector("#add-pattern-clip")?.addEventListener("click",()=>{
 if(!songModel){announce("Load the WebAssembly Song model before editing Playlist clips");return;}
 let nextTick=0;
 for(let i=0;i<songModel.lynx_web_song_clip_count();i++){
  const end=songModel.lynx_web_song_clip_value(i,2)+songModel.lynx_web_song_clip_value(i,3);
  nextTick=Math.max(nextTick,Math.ceil(end/3840)*3840);
 }
 const result=songModel.lynx_web_song_add_pattern_clip(0,0,nextTick);
 if(result>0){renderPlaylist();syncAudioSong();announce(`Pattern 1 clip added to Playlist at bar ${nextTick/3840+1}`);}
 else announce("Could not add a pattern clip");
});

// Play notes on the original production 3x Osc instrument through the AudioWorklet runtime.
let pianoAudioContext=null;
let pianoAudioNode=null;
let pianoAudioPromise=null;
const heldPianoNotes=new Map();

function syncAudioSong(){
 if(!songModel||!pianoAudioNode)return;
 const notes=[];
 const count=songModel.lynx_web_song_note_count();
 for(let i=0;i<count;i++){
  if(songModel.lynx_web_song_note_value(i,5)===1)continue;
  notes.push({
   start:songModel.lynx_web_song_note_value(i,0),
   length:songModel.lynx_web_song_note_value(i,1),
   key:songModel.lynx_web_song_note_value(i,2),
   velocity:songModel.lynx_web_song_note_value(i,3),
   channel:songModel.lynx_web_song_note_value(i,4)
  });
 }
 pianoAudioNode.port.postMessage({type:"song-notes",notes});
 const clips=[];
 const clipCount=songModel.lynx_web_song_clip_count();
 for(let i=0;i<clipCount;i++){
  clips.push({
   pattern:songModel.lynx_web_song_clip_value(i,0),
   track:songModel.lynx_web_song_clip_value(i,1),
   start:songModel.lynx_web_song_clip_value(i,2),
   length:songModel.lynx_web_song_clip_value(i,3),
   muted:songModel.lynx_web_song_clip_value(i,4)===1
  });
 }
 pianoAudioNode.port.postMessage({type:"song-clips",clips});
 const mixer=[];
 const mixerCount=songModel.lynx_web_song_mixer_count();
 for(let i=0;i<mixerCount;i++){
  mixer.push({
   index:i,
   volume:songModel.lynx_web_song_mixer_value(i,0),
   pan:songModel.lynx_web_song_mixer_value(i,1),
   muted:songModel.lynx_web_song_mixer_value(i,2)===1,
   solo:songModel.lynx_web_song_mixer_value(i,3)===1
  });
 }
 pianoAudioNode.port.postMessage({type:"mixer-state",mixer});
 pianoAudioNode.port.postMessage({type:"play-mode",mode:document.querySelector(".mode-switch button.active")?.dataset.mode==="song"?"song":"pattern"});
}

function ensurePianoAudio(){
 if(pianoAudioPromise)return pianoAudioPromise;
 pianoAudioPromise=(async()=>{
  pianoAudioContext??=new AudioContext();
  await pianoAudioContext.resume();
  await pianoAudioContext.audioWorklet.addModule(new URL("./wasm/three-osc-live-worklet.js",import.meta.url));
  pianoAudioNode=new AudioWorkletNode(pianoAudioContext,"lynx-three-osc-live",{
   numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],
   processorOptions:{wasmUrl:new URL("./wasm/lynx-core-probe.wasm",import.meta.url).href}
  });
  pianoAudioNode.port.onmessage=({data})=>{
   if(data.type==="ready"){syncAudioSong();announce("Audio ready · production LYNX Pattern scheduler and 3x Osc");}
   else if(data.type==="error")announce("Instrument audio error: "+data.message);
  };
  pianoAudioNode.connect(pianoAudioContext.destination);
  return pianoAudioNode;
 })().catch(error=>{
  pianoAudioPromise=null;
  pianoAudioNode=null;
  announce("Could not start LYNX instrument: "+error.message);
  throw error;
 });
 return pianoAudioPromise;
}

document.querySelectorAll(".keys button[data-note]").forEach(key=>{
 key.addEventListener("pointerdown",async event=>{
  event.preventDefault();
  const pointerId=event.pointerId;
  const midiNote=Number(key.dataset.note);
  heldPianoNotes.set(pointerId,midiNote);
  key.setPointerCapture(pointerId);
  try{
   const node=await ensurePianoAudio();
   if(heldPianoNotes.get(pointerId)===midiNote)
    node.port.postMessage({type:"note-on",key:midiNote,velocity:0.85});
  }catch(_error){}
 });
 const release=event=>{
  const midiNote=heldPianoNotes.get(event.pointerId);
  if(midiNote===undefined)return;
  heldPianoNotes.delete(event.pointerId);
  pianoAudioNode?.port.postMessage({type:"note-off",key:midiNote});
 };
 key.addEventListener("pointerup",release);
 key.addEventListener("pointercancel",release);
 key.addEventListener("lostpointercapture",release);
});
window.addEventListener("blur",()=>{
 heldPianoNotes.clear();
 pianoAudioNode?.port.postMessage({type:"all-notes-off"});
});

async function loadProductionWorkspace(){
 try{
  const response=await fetch("./wasm/lynx-core-probe.wasm");
  if(!response.ok)throw new Error("WebAssembly test module not found");
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer(),{wasi_snapshot_preview1:{fd_close:()=>0}});
  const candidate=instance.exports;
  if(typeof candidate.lynx_web_workspace_init!=="function"||typeof candidate.lynx_web_workspace_toggle!=="function")throw new Error("The WebAssembly artifact is older than the browser workspace API");
  workspace=candidate;
  const requiredSong=["lynx_web_song_init","lynx_web_song_mixer_count","lynx_web_song_mixer_value","lynx_web_song_set_mixer_value","lynx_web_song_toggle_step","lynx_web_song_has_step","lynx_web_song_note_count","lynx_web_song_note_value","lynx_web_song_toggle_note","lynx_web_song_set_bpm","lynx_web_song_clip_count","lynx_web_song_clip_value","lynx_web_song_add_pattern_clip","lynx_web_song_move_clip","lynx_web_song_remove_clip","lynx_web_transport_clear_notes","lynx_web_transport_clear_clips","lynx_web_transport_add_clip","lynx_web_song_set_mode","lynx_web_transport_add_note","lynx_web_transport_prepare","lynx_web_transport_start","lynx_web_transport_stop","lynx_web_transport_playing","lynx_web_transport_render"];
  if(requiredSong.some(name=>typeof candidate[name]!=="function"))throw new Error("The WebAssembly artifact does not include the production Song editing API");
  if(candidate.lynx_web_song_init()!==1)throw new Error("Could not initialise production Song model");
  songModel=candidate;
  renderRack();
  renderMixer();
  renderPianoNotes();
  renderPlaylist();
  if(workspace.lynx_web_workspace_init(desktop.clientWidth,desktop.clientHeight)!==1)throw new Error("Workspace dimensions are not supported");
  render();
  announce("Production LYNX workspace layout loaded from WebAssembly");
 }catch(error){
  workspace=null;
  songModel=null;
  renderRack();
  renderMixer();
  renderPianoNotes();
  renderPlaylist();
  render();
  announce("Using fallback layout · build and place the latest WebAssembly test artifact to load the production layout model");
 }
}
window.addEventListener("resize",()=>{
 if(workspace){
  workspace.lynx_web_workspace_resize(desktop.clientWidth,desktop.clientHeight);
  render();
 }
});
loadProductionWorkspace();
