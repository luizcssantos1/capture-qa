export {};
let recorder:MediaRecorder|undefined, stream:MediaStream|undefined, chunks:Blob[]=[];
let busy=false,errorMessage='';
let source='tab';
let format='webm', ticket='', downloadName='', downloadAt=0, saving=false;
let elapsed=0, runningSince=0;
function resumeClock(){runningSince=Date.now();}
function pauseClock(){if(runningSince){elapsed+=Date.now()-runningSince;runningSince=0;}}

const MAX_BYTES=200*1024*1024;
let bytes=0;
function notifyState(){void chrome.runtime.sendMessage({target:'background',action:'state-changed'}).catch(()=>{});}
function cleanup(){pauseClock();stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});stream=undefined;recorder=undefined;chunks=[];bytes=0;busy=false;queueMicrotask(notifyState);}
async function save(blob:Blob,ext:string){const url=URL.createObjectURL(blob);const d=new Date();const stamp=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+'_'+[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join('-');const filename=(ticket||'captureqa')+'_'+stamp+'.'+ext;try{const result=await chrome.runtime.sendMessage({target:'background',action:'download',url,filename});if(result.error)throw Error(result.error);downloadName=filename;downloadAt=Date.now();}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}}
async function start(id:string,selected:string,name:string,mode:string){
 if(busy||recorder||saving)throw new Error('Already recording');
 if(!['webm','mp4'].includes(selected))throw new Error('Invalid format');
 if(!['tab','window'].includes(mode))throw new Error('Invalid capture source');
 busy=true;source=mode;errorMessage='';downloadName='';downloadAt=0;ticket=String(name||'').replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,80);format=selected;elapsed=0;runningSince=0;
 try{
 const mimeType=(format==='mp4'?['video/mp4;codecs=avc1.42001f','video/mp4']:['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']).find(t=>MediaRecorder.isTypeSupported(t));
 if(!mimeType)throw new Error('Selected video format unsupported by this browser. Choose WebM.');
 if(source==='window'){
  // Browser picker grants access only to the surface the user explicitly chooses.
  stream=await navigator.mediaDevices.getDisplayMedia({audio:false,video:{displaySurface:'window'},monitorTypeSurfaces:'exclude'} as DisplayMediaStreamOptions);
  const surface=stream.getVideoTracks()[0]?.getSettings().displaySurface;
  if(surface!=='window')throw new Error('Select a browser window, not a tab or screen.');
 }else{
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:id}} as MediaTrackConstraints});
 }
 if(!stream.getVideoTracks().length)throw new Error('No video track available');
 recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2500000});const r=recorder;
 r.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>=MAX_BYTES&&r.state!=='inactive')r.stop();}};
 r.onstop=async()=>{saving=true;pauseClock();try{const type=r.mimeType||mimeType||'video/webm';await save(new Blob(chunks,{type}),type.startsWith('video/mp4')?'mp4':'webm');}catch(e){errorMessage=String(e);}finally{cleanup();saving=false;}};
 r.onerror=()=>{errorMessage='Recording failed';cleanup();};stream.getVideoTracks()[0].onended=()=>{if(r.state!=='inactive')r.stop();};r.start(1000);resumeClock();busy=false;
 }catch(e){cleanup();throw e;}
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.target!=='recorder'||s.id!==chrome.runtime.id)return;
 (async()=>{switch(m.action){case 'start':await start(m.streamId,m.format||'webm',m.ticket||'',m.source||'tab');break;case 'pause':if(recorder?.state==='recording'){recorder.pause();pauseClock();}else if(recorder?.state==='paused'){recorder.resume();resumeClock();}break;case 'stop':if(recorder&&recorder.state!=='inactive')recorder.stop();break;}
 return {state:saving?'saving':busy?'starting':recorder?(recorder.state==='inactive'?'saving':recorder.state):'idle',format,source,errorMessage,bytes,downloadName,downloadAt,elapsedMs:elapsed+(runningSince?Date.now()-runningSince:0)};
 })().then(reply,e=>reply({error:String(e)}));return true;
});