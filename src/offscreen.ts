import { GIFEncoder, quantize, applyPalette } from 'gifenc';
let recorder:MediaRecorder|undefined, stream:MediaStream|undefined, chunks:Blob[]=[];
let busy=false, gif:ReturnType<typeof GIFEncoder>|undefined, video:HTMLVideoElement|undefined, timer:number|undefined, gifPaused=false, frames=0, errorMessage='';
let format='webm', ticket='', downloadName='', downloadAt=0, saving=false;
let elapsed=0, runningSince=0;
function resumeClock(){runningSince=Date.now();}
function pauseClock(){if(runningSince){elapsed+=Date.now()-runningSince;runningSince=0;}}

const MAX_BYTES=200*1024*1024;
let bytes=0;
function notifyState(){void chrome.runtime.sendMessage({target:'background',action:'state-changed'}).catch(()=>{});}
function cleanup(){pauseClock();if(timer!==undefined)clearInterval(timer);timer=undefined;video?.pause();if(video)video.srcObject=null;video=undefined;stream?.getTracks().forEach(t=>t.stop());stream=undefined;recorder=undefined;gif=undefined;chunks=[];bytes=0;frames=0;gifPaused=false;busy=false;queueMicrotask(notifyState);}
async function save(blob:Blob,ext:string){const url=URL.createObjectURL(blob);const d=new Date();const stamp=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+'_'+[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join('-');const filename=(ticket||'captureqa')+'_'+stamp+'.'+ext;try{const result=await chrome.runtime.sendMessage({target:'background',action:'download',url,filename});if(result.error)throw Error(result.error);downloadName=filename;downloadAt=Date.now();}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}}
async function stopGif(){if(!gif||saving)return;saving=true;pauseClock();if(timer!==undefined)clearInterval(timer);try{if(frames){gif.finish();await save(new Blob([new Uint8Array(gif.bytes())],{type:'image/gif'}),'gif');}else errorMessage='No GIF frames captured';}catch(e){errorMessage=String(e);}finally{cleanup();saving=false;}}
async function start(id:string,selected:string,name:string){
 if(busy||recorder||gif||saving)throw new Error('Already recording');
 if(!['webm','mp4','gif'].includes(selected))throw new Error('Invalid format');
 busy=true;errorMessage='';downloadName='';downloadAt=0;ticket=String(name||'').replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,80);format=selected;elapsed=0;runningSince=0;
 try{
 const mimeType=(format==='mp4'?['video/mp4;codecs=avc1.42001f','video/mp4']:['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']).find(t=>MediaRecorder.isTypeSupported(t));
 if(format!=='gif'&&!mimeType)throw new Error('Selected video format unsupported by this browser. Choose WebM.');
 stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:id}} as MediaTrackConstraints});
 if(format==='gif'){
 video=document.createElement('video');video.muted=true;video.srcObject=stream;await video.play();
 const canvas=document.createElement('canvas');const scale=Math.min(1,640/video.videoWidth,640/video.videoHeight);canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas unavailable');
 gif=GIFEncoder();const frame=()=>{if(!gif||!video||gifPaused||saving)return;try{ctx.drawImage(video,0,0,canvas.width,canvas.height);const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;const palette=quantize(rgba,256);gif.writeFrame(applyPalette(rgba,palette),canvas.width,canvas.height,{palette,delay:200});frames++;if(frames>=150)stopGif();}catch(e){errorMessage=String(e);cleanup();}};
 stream.getVideoTracks()[0].onended=stopGif;timer=window.setInterval(frame,200);busy=false;resumeClock();frame();return;
 }
 recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2500000});const r=recorder;
 r.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>=MAX_BYTES&&r.state!=='inactive')r.stop();}};
 r.onstop=async()=>{saving=true;pauseClock();try{const type=r.mimeType||mimeType||'video/webm';await save(new Blob(chunks,{type}),type.startsWith('video/mp4')?'mp4':'webm');}catch(e){errorMessage=String(e);}finally{cleanup();saving=false;}};
 r.onerror=()=>{errorMessage='Recording failed';cleanup();};stream.getVideoTracks()[0].onended=()=>{if(r.state!=='inactive')r.stop();};r.start(1000);resumeClock();busy=false;
 }catch(e){cleanup();throw e;}
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.target!=='recorder'||s.id!==chrome.runtime.id)return;
 (async()=>{switch(m.action){case 'start':await start(m.streamId,m.format||'webm',m.ticket||'');break;case 'pause':if(gif){gifPaused=!gifPaused;if(gifPaused)pauseClock();else resumeClock();}else if(recorder?.state==='recording'){recorder.pause();pauseClock();}else if(recorder?.state==='paused'){recorder.resume();resumeClock();}break;case 'stop':if(gif)void stopGif();else if(recorder&&recorder.state!=='inactive')recorder.stop();break;}
 return {state:saving?'saving':busy?'starting':gif?(gifPaused?'paused':'recording'):recorder?(recorder.state==='inactive'?'saving':recorder.state):'idle',format,errorMessage,bytes,frames,downloadName,downloadAt,elapsedMs:elapsed+(runningSince?Date.now()-runningSince:0)};
 })().then(reply,e=>reply({error:String(e)}));return true;
});