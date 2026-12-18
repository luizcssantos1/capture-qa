function installOverlay(){
 const id='captureqa-controls';if(document.getElementById(id))return;
 const host=document.createElement('div');host.id=id;host.style.cssText='all:initial;position:fixed;bottom:20px;right:20px;z-index:2147483647;';const root=host.attachShadow({mode:'closed'});
 const style=document.createElement('style');style.textContent=':host{--bg:#0F172A;--surface:#1E293B;--primary:#6366F1;--text:#F8FAFC;--muted:#94A3B8}section{display:flex;align-items:center;gap:8px;background:var(--bg);color:var(--text);padding:8px;border:1px solid rgba(255,255,255,.08);border-radius:12px;font:13px system-ui;box-shadow:0 4px 20px #0006}button{font:inherit;background:var(--surface);color:var(--text);border:1px solid rgba(255,255,255,.08);border-radius:7px;padding:8px;cursor:pointer}button:disabled{opacity:.5}button:focus-visible{outline:2px solid #a5b4fc}button.primary{background:var(--primary);color:white}button.primary:hover{background:#4F46E5}button.hide{color:var(--muted);background:transparent}span.grip{cursor:move;touch-action:none;user-select:none;color:var(--muted)}strong{font-variant-numeric:tabular-nums;min-width:5ch}.dot{width:8px;height:8px;border-radius:50%;background:#EF4444;animation:pulse 1.4s infinite}.paused .dot{background:#F59E0B;animation:none}@keyframes pulse{50%{opacity:.35}}@media(prefers-reduced-motion:reduce){.dot{animation:none}}.message{max-width:220px;overflow-wrap:anywhere;color:#6ee7b7}';root.append(style);
 const bar=document.createElement('section'),grip=document.createElement('span'),dot=document.createElement('i'),clock=document.createElement('strong'),pause=document.createElement('button'),stop=document.createElement('button'),hide=document.createElement('button'),notice=document.createElement('span');
 grip.className='grip';grip.textContent='⠿';dot.className='dot';clock.textContent='00:00';stop.className='primary';hide.className='hide';hide.textContent='−';notice.className='message';notice.hidden=true;notice.setAttribute('role','status');bar.append(grip,dot,clock,pause,stop,hide,notice);root.append(bar);document.documentElement.append(host);
 let pt=navigator.language.startsWith('pt'),state='recording',pending=false,interval=0,removed=false,finished=false;
 const translate=()=>{grip.title=pt?'Arrastar controles':'Drag controls';pause.textContent=state==='paused'?(pt?'Retomar':'Resume'):(pt?'Pausar':'Pause');stop.textContent=pt?'Salvar':'Save';hide.title=pt?'Ocultar controles':'Hide controls';hide.setAttribute('aria-label',hide.title);dot.title=state==='paused'?(pt?'Pausado':'Paused'):(pt?'Gravando':'Recording');};
 const langChanged=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area==='local'&&changes.lang){pt=changes.lang.newValue==='pt';translate();}};
 chrome.storage.onChanged.addListener(langChanged);void chrome.storage.local.get('lang').then(x=>{if(x.lang==='pt'||x.lang==='en')pt=x.lang==='pt';translate();}).catch(()=>{});translate();
 const remove=()=>{if(removed)return;removed=true;clearInterval(interval);chrome.storage.onChanged.removeListener(langChanged);host.remove();};
 const send=async(action:string)=>{if(pending||removed||finished)return;pending=true;if(action!=='status')pause.disabled=stop.disabled=true;try{const r=await chrome.runtime.sendMessage({target:'background',action,overlay:true});if(r.error)throw Error(r.error);state=r.state;if(state==='idle'){if(r.downloadName&&Date.now()-r.downloadAt<10000){finished=true;clearInterval(interval);for(const node of [grip,dot,clock,pause,stop])node.hidden=true;notice.hidden=false;notice.textContent=pt?'Download iniciado':'Download started';window.setTimeout(remove,2500);}else remove();return;}if(state==='saving'){pause.disabled=stop.disabled=true;notice.hidden=false;notice.textContent=pt?'Salvando…':'Saving…';return;}const seconds=Math.floor((r.elapsedMs||0)/1000);clock.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');bar.classList.toggle('paused',state==='paused');translate();}catch{remove();}finally{pending=false;if(state!=='saving'&&!finished)pause.disabled=stop.disabled=false;}};
 pause.onclick=()=>void send('pause');stop.onclick=()=>void send('stop');hide.onclick=remove;
 grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);const rect=host.getBoundingClientRect(),dx=e.clientX-rect.left,dy=e.clientY-rect.top;grip.onpointermove=m=>{host.style.right='auto';host.style.bottom='auto';host.style.left=Math.max(0,Math.min(innerWidth-host.offsetWidth,m.clientX-dx))+'px';host.style.top=Math.max(0,Math.min(innerHeight-host.offsetHeight,m.clientY-dy))+'px';};grip.onpointerup=grip.onpointercancel=()=>{grip.onpointermove=null;};};
 interval=window.setInterval(()=>void send('status'),750);void send('status');
}
async function getRecordingTab():Promise<number|undefined>{const x=await chrome.storage.session.get('recordingTab');return x.recordingTab;}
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
 if(m.action==='download'){if(s.url!==chrome.runtime.getURL('offscreen.html')||typeof m.url!=='string'||!m.url.startsWith('blob:'+chrome.runtime.getURL(''))||typeof m.filename!=='string'||! /^[\p{L}\p{N}_-]+\.(webm|mp4|gif)$/u.test(m.filename))throw Error('Invalid download request');const downloadId=await chrome.downloads.download({url:m.url,filename:m.filename,conflictAction:'uniquify',saveAs:false});return {downloadId};}
 if(m.overlay&&(s.tab?.id!==await getRecordingTab()||!['status','pause','stop'].includes(m.action)))throw Error('Invalid overlay session');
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
 const result=await chrome.runtime.sendMessage({target:'recorder',action:'start',streamId,format:m.format,ticket:m.ticket});
 if(!result.error){await chrome.storage.session.set({recordingTab:tab.id});await chrome.scripting.executeScript({target:{tabId:tab.id},func:installOverlay}).catch(()=>{});}
 return result;
 }
 return chrome.runtime.sendMessage({target:'recorder',action:m.action});
 })().then(reply,e=>reply({error:String(e)}));
 return true;
});
chrome.commands.onCommand.addListener(command=>{if(command==='pause-recording'||command==='stop-recording')void chrome.runtime.sendMessage({target:'recorder',action:command==='pause-recording'?'pause':'stop'}).catch(()=>{});});
chrome.tabs.onUpdated.addListener((tabId,change)=>{if(change.status==='complete')void getRecordingTab().then(id=>id===tabId?chrome.runtime.sendMessage({target:'recorder',action:'status'}):null).then(r=>{if(r&&['recording','paused'].includes(r.state))return chrome.scripting.executeScript({target:{tabId},func:installOverlay});}).catch(()=>{});});
