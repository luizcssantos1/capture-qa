let overlayError='';
async function showOverlay(tabId:number){
 try{await chrome.scripting.executeScript({target:{tabId},files:['overlay.js']});overlayError='';}
 catch(e){overlayError=String(e);console.warn('CaptureQA overlay injection:',e);}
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
 if(m.action==='show-overlay'){
  if(s.tab)throw Error('Only the popup can restore controls');
  const tabId=await getRecordingTab();const status=await chrome.runtime.sendMessage({target:'recorder',action:'status'});
  if(tabId===undefined||!['recording','paused'].includes(status.state))throw Error('No active recording');
  await showOverlay(tabId);return {...status,overlayError};
 }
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
 if(!result.error){await chrome.storage.session.set({recordingTab:tab.id});await showOverlay(tab.id);}
 return {...result,overlayError};
 }
 const status=await chrome.runtime.sendMessage({target:'recorder',action:m.action});return {...status,overlayError:status.state==='idle'?'':overlayError};
 })().then(reply,e=>reply({error:String(e)}));
 return true;
});
chrome.commands.onCommand.addListener(command=>{if(command==='pause-recording'||command==='stop-recording')void chrome.runtime.sendMessage({target:'recorder',action:command==='pause-recording'?'pause':'stop'}).catch(()=>{});});
chrome.tabs.onUpdated.addListener((tabId,change)=>{if(change.status==='complete')void getRecordingTab().then(id=>id===tabId?chrome.runtime.sendMessage({target:'recorder',action:'status'}):null).then(r=>{if(r&&['recording','paused'].includes(r.state))return showOverlay(tabId);}).catch(()=>{});});
