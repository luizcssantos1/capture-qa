function installOverlay(){
 const id='captureqa-controls';if(document.getElementById(id))return;
 const host=document.createElement('div');host.id=id;host.style.cssText='all:initial;position:fixed;bottom:20px;right:20px;z-index:2147483647;';const root=host.attachShadow({mode:'closed'});
 const style=document.createElement('style');style.textContent='section{display:flex;align-items:center;gap:8px;background:#101827;color:white;padding:10px;border-radius:12px;font:14px system-ui;box-shadow:0 4px 20px #0006}button{background:#24334c;color:white;border:1px solid #64748b;border-radius:6px;padding:7px;cursor:pointer}button:disabled{opacity:.5}span{cursor:move;touch-action:none;user-select:none}';root.append(style);
 const bar=document.createElement('section'), grip=document.createElement('span'), clock=document.createElement('strong'), pause=document.createElement('button'), stop=document.createElement('button'), hide=document.createElement('button');
 const pt=navigator.language.startsWith('pt');grip.textContent='⠿ CaptureQA';pause.textContent=pt?'Pausar':'Pause';stop.textContent=pt?'Salvar':'Save';hide.textContent='×';hide.title=pt?'Ocultar controles':'Hide controls';bar.append(grip,clock,pause,stop,hide);root.append(bar);document.documentElement.append(host);
 let pending=false,interval=0;
 const remove=()=>{clearInterval(interval);host.remove();};
 const send=async(action:string)=>{if(pending)return;pending=true;pause.disabled=stop.disabled=true;try{const r=await chrome.runtime.sendMessage({target:'background',action,overlay:true});if(r.error)throw Error(r.error);if(r.state==='idle'||r.state==='saving'){remove();return;}const seconds=Math.floor((r.elapsedMs||0)/1000);clock.textContent=(r.state==='paused'?'Ⅱ ':'● ')+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');pause.textContent=r.state==='paused'?(pt?'Retomar':'Resume'):(pt?'Pausar':'Pause');}catch{remove();}finally{pending=false;pause.disabled=stop.disabled=false;}};
 pause.onclick=()=>void send('pause');stop.onclick=()=>void send('stop');hide.onclick=remove;
 grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);const rect=host.getBoundingClientRect(),dx=e.clientX-rect.left,dy=e.clientY-rect.top;grip.onpointermove=m=>{host.style.right='auto';host.style.bottom='auto';host.style.left=Math.max(0,Math.min(innerWidth-host.offsetWidth,m.clientX-dx))+'px';host.style.top=Math.max(0,Math.min(innerHeight-host.offsetHeight,m.clientY-dy))+'px';};grip.onpointerup=grip.onpointercancel=()=>{grip.onpointermove=null;};};
 interval=window.setInterval(()=>void send('status'),500);void send('status');
}
let recordingTab:number|undefined;
let creating: Promise<void> | undefined;
async function ensureOffscreen() {
 const contexts = await chrome.runtime.getContexts({contextTypes:[chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],documentUrls:[chrome.runtime.getURL('offscreen.html')]});
 if(contexts.length) return;
 if(!creating) creating=chrome.offscreen.createDocument({url:'offscreen.html',reasons:[chrome.offscreen.Reason.USER_MEDIA],justification:'Record a user-selected browser tab locally'}).finally(()=>{creating=undefined});
 await creating;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.target!=='background'||s.id!==chrome.runtime.id)return;
 (async()=>{
 if(m.overlay&&(s.tab?.id!==recordingTab||!['status','pause','stop'].includes(m.action)))throw Error('Invalid overlay session');
 await ensureOffscreen();
 if(m.action==='start'){
 const state=await chrome.runtime.sendMessage({target:'recorder',action:'status'});
 if(state.state!=='idle')throw new Error('Recording already active');
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(tab?.id===undefined)throw new Error('No active tab');
 const streamId=await new Promise<string>((resolve,reject)=>{
  chrome.tabCapture.getMediaStreamId({targetTabId:tab.id},id=>{
   const error=chrome.runtime.lastError;
   if(error||!id){reject(new Error(error?.message||'No media stream ID'));return;}
   resolve(id);
  });
 });
 const result=await chrome.runtime.sendMessage({target:'recorder',action:'start',streamId,format:m.format});
 if(!result.error){recordingTab=tab.id;await chrome.scripting.executeScript({target:{tabId:tab.id},func:installOverlay}).catch(()=>{});}
 return result;
 }
 return chrome.runtime.sendMessage({target:'recorder',action:m.action});
 })().then(reply,e=>reply({error:String(e)}));
 return true;
});
chrome.commands.onCommand.addListener(command=>{if(command==='pause-recording'||command==='stop-recording')void chrome.runtime.sendMessage({target:'recorder',action:command==='pause-recording'?'pause':'stop'}).catch(()=>{});});
chrome.tabs.onUpdated.addListener((tabId,change)=>{if(tabId===recordingTab&&change.status==='complete')void chrome.runtime.sendMessage({target:'recorder',action:'status'}).then(r=>{if(['recording','paused'].includes(r.state))return chrome.scripting.executeScript({target:{tabId},func:installOverlay});}).catch(()=>{});});
