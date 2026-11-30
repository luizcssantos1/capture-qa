let recorder:MediaRecorder|undefined, stream:MediaStream|undefined, chunks:Blob[]=[];
let busy=false;
const MAX_BYTES=200*1024*1024;
let bytes=0;
function cleanup(){stream?.getTracks().forEach(t=>t.stop());stream=undefined;recorder=undefined;chunks=[];bytes=0;busy=false;}
async function start(id:string){
 if(busy||recorder)throw new Error('Already recording');
 busy=true;
 try{
 stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:id}} as MediaTrackConstraints});
 const mimeType=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
 recorder=new MediaRecorder(stream,mimeType?{mimeType,videoBitsPerSecond:2500000}:undefined);
 const r=recorder;
 r.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>=MAX_BYTES&&r.state!=='inactive')r.stop();}};
 r.onstop=()=>{const blob=new Blob(chunks,{type:r.mimeType||'video/webm'});cleanup();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='captureqa-'+new Date().toISOString().replace(/[:.]/g,'-')+'.webm';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);};
 r.onerror=()=>cleanup();
 stream.getVideoTracks()[0].onended=()=>{if(r.state!=='inactive')r.stop();};
 r.start(1000);busy=false;
 }catch(e){cleanup();throw e;}
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.target!=='recorder'||s.id!==chrome.runtime.id)return;
 (async()=>{switch(m.action){case 'start':await start(m.streamId);break;case 'pause':if(recorder?.state==='recording')recorder.pause();else if(recorder?.state==='paused')recorder.resume();break;case 'stop':if(recorder&&recorder.state!=='inactive')recorder.stop();break;}
 return {state:busy?'starting':recorder?(recorder.state==='inactive'?'saving':recorder.state):'idle'};
 })().then(reply,e=>reply({error:String(e)}));return true;
});