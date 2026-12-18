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
 return chrome.runtime.sendMessage({target:'recorder',action:'start',streamId,format:m.format});
 }
 return chrome.runtime.sendMessage({target:'recorder',action:m.action});
 })().then(reply,e=>reply({error:String(e)}));
 return true;
});