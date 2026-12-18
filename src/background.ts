export {};
let creating:Promise<void>|undefined;
let starting=false;
async function ensureOffscreen(){
 const contexts=await chrome.runtime.getContexts({contextTypes:[chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],documentUrls:[chrome.runtime.getURL('offscreen.html')]});
 if(contexts.length)return;
 if(!creating)creating=chrome.offscreen.createDocument({url:'offscreen.html',reasons:[chrome.offscreen.Reason.USER_MEDIA,chrome.offscreen.Reason.DISPLAY_MEDIA],justification:'Record the user-selected browser tab or window locally'}).finally(()=>{creating=undefined});
 await creating;
}
async function recorder(action:string,extra:Record<string,unknown>={}){
 return chrome.runtime.sendMessage({target:'recorder',action,...extra});
}
async function syncState(status:{state?:string}){
 if(!status?.state)return;
 if(status.state==='idle'&&!starting)await chrome.storage.session.remove('recordingTab');
 const text=status.state==='recording'?'REC':status.state==='paused'?'PAU':status.state==='saving'?'…':'';
 await chrome.action.setBadgeText({text});
 if(text)await chrome.action.setBadgeBackgroundColor({color:status.state==='paused'?'#B45309':status.state==='saving'?'#4F46E5':'#DC2626'});
}
async function status(){
 if(starting)return {state:'starting'};
 await ensureOffscreen();
 const result=await recorder('status');
 if(result?.state==='idle'){const stored=await chrome.storage.session.get('startError');if(stored.startError&&!result.errorMessage)result.errorMessage=stored.startError;}
 await syncState(result);
 return result;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.target!=='background'||s.id!==chrome.runtime.id)return;
 (async()=>{
  if(m.action==='download'){if(s.url!==chrome.runtime.getURL('offscreen.html')||typeof m.url!=='string'||!m.url.startsWith('blob:'+chrome.runtime.getURL(''))||typeof m.filename!=='string'||! /^[\p{L}\p{N}_-]+\.(webm|mp4)$/u.test(m.filename))throw Error('Invalid download request');const downloadId=await chrome.downloads.download({url:m.url,filename:m.filename,conflictAction:'uniquify',saveAs:false});return {downloadId};}
 if(m.action==='state-changed'){
  if(s.url!==chrome.runtime.getURL('offscreen.html'))throw Error('Invalid state notification');
  if(!starting)await status();
  return {ok:true};
 }
 if(s.tab||![chrome.runtime.getURL('popup.html'),chrome.runtime.getURL('sidepanel.html')].includes(s.url||''))throw Error('Invalid control source');
 if(m.action==='status')return status();
 if(m.action==='start'){
  if(starting)throw Error('Already starting');
  starting=true;
  try{
   await chrome.storage.session.remove('startError');
   await ensureOffscreen();
   const current=await recorder('status');if(current.state!=='idle')throw Error('Recording already active');
   const source=m.source||'tab';
   if(!['tab','window'].includes(source))throw Error('Invalid capture source');
   if(m.format&&!['webm','mp4'].includes(m.format))throw Error('Invalid format');
   let streamId:string|undefined;
   if(source==='tab'){
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(tab?.id===undefined)throw Error('No active tab');
    if(typeof m.tabId==='number'&&m.tabId!==tab.id)throw Error('Active tab changed; reopen CaptureQA');
    streamId=await new Promise<string>((resolve,reject)=>{
     chrome.tabCapture.getMediaStreamId({targetTabId:tab.id},id=>{const error=chrome.runtime.lastError;if(error||!id){reject(new Error(error?.message||'No media stream ID'));return;}resolve(id);});
    });
    await chrome.storage.session.set({recordingTab:tab.id});
   }else await chrome.storage.session.remove('recordingTab');
   const result=await recorder('start',{streamId,format:m.format,ticket:m.ticket,source});
   if(result.error)throw Error(result.error);
   await syncState(result);return result;
  }catch(e){await chrome.storage.session.set({startError:String(e)});const current=await recorder('status').catch(()=>null);if(!current||current.state==='idle'){await chrome.storage.session.remove('recordingTab');await chrome.action.setBadgeText({text:''});}throw e;}
  finally{starting=false;}
 }
 if(!['pause','stop'].includes(m.action))throw Error('Unknown command');
 if(starting)throw Error('Recording is starting');
 await ensureOffscreen();const result=await recorder(m.action);await syncState(result);return result;
 })().then(reply,e=>reply({error:String(e)}));return true;
});
chrome.commands.onCommand.addListener(command=>{
 if(command!=='pause-recording'&&command!=='stop-recording')return;
 if(starting)return;
 void recorder(command==='pause-recording'?'pause':'stop').then(syncState).catch(()=>{});
});
