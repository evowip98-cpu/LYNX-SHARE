const panelNames=["playlist","channelRack","pianoRoll","mixer","browser"];
const panels=new Map(panelNames.map(name=>[name,document.querySelector(`[data-panel-window="${name}"]`)]));
const buttons=[...document.querySelectorAll("[data-panel]")];
const status=document.querySelector("#status");
const desktop=document.querySelector("#desktop");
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
for(const row of document.querySelectorAll(".steps")){
 const pattern=row.dataset.channel==="kick"?[0,4,8,12]:row.dataset.channel==="clap"?[4,12]:row.dataset.channel==="hat"?[2,6,10,14]:[4,12];
 for(let i=0;i<16;i++){
  const step=document.createElement("button");
  step.className="step"+(pattern.includes(i)?" on":"");
  step.type="button";step.setAttribute("aria-label",`${row.dataset.channel} step ${i+1}`);
  step.setAttribute("aria-pressed",String(pattern.includes(i)));
  step.addEventListener("click",()=>{const on=step.classList.toggle("on");step.setAttribute("aria-pressed",String(on));announce(`${row.dataset.channel} step ${i+1} ${on?"enabled":"disabled"} · visual preview only`);});
  row.append(step);
 }
}
document.querySelectorAll(".mode-switch button").forEach(button=>button.addEventListener("click",()=>{
 document.querySelectorAll(".mode-switch button").forEach(b=>b.classList.toggle("active",b===button));
 announce(`${button.dataset.mode==="pattern"?"Pattern":"Song"} mode selected · transport engine not connected`);
}));
document.querySelector("#tempo").addEventListener("change",event=>{
 const value=Number(event.target.value);
 if(!Number.isFinite(value)||value<20||value>300){event.target.value=120;announce("Tempo must be between 20 and 300 BPM");}
 else announce(`Tempo display set to ${value} BPM · playback engine not connected`);
});
document.querySelector("#play").addEventListener("click",()=>announce("Transport UI preview · full song playback is not connected"));
document.querySelector("#stop").addEventListener("click",()=>announce("Stop requested · full song playback is not connected"));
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

async function loadProductionWorkspace(){
 try{
  const response=await fetch("./wasm/lynx-core-probe.wasm");
  if(!response.ok)throw new Error("WebAssembly test module not found");
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer(),{wasi_snapshot_preview1:{fd_close:()=>0}});
  const candidate=instance.exports;
  if(typeof candidate.lynx_web_workspace_init!=="function"||typeof candidate.lynx_web_workspace_toggle!=="function")throw new Error("The WebAssembly artifact is older than the browser workspace API");
  workspace=candidate;
  if(workspace.lynx_web_workspace_init(desktop.clientWidth,desktop.clientHeight)!==1)throw new Error("Workspace dimensions are not supported");
  render();
  announce("Production LYNX workspace layout loaded from WebAssembly");
 }catch(error){
  workspace=null;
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
