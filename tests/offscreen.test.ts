import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';

let listener:any, api:any, track:any, instance:FakeRecorder;
class FakeRecorder{
 static isTypeSupported=vi.fn(()=>true);
 state='inactive';mimeType:string;ondataavailable:any;onstop:any;onerror:any;
 constructor(_stream:unknown,options:{mimeType:string}){this.mimeType=options.mimeType;instance=this;}
 start(){this.state='recording';}
 pause(){this.state='paused';}
 resume(){this.state='recording';}
 stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['video'])});void this.onstop?.();}
}
const send=(action:string,extra:Record<string,unknown>={})=>new Promise<any>(resolve=>{listener({target:'recorder',action,...extra},{id:'test-id'},resolve);});
const start=(format='webm',ticket='')=>send('start',{streamId:'test-stream',format,ticket});
beforeEach(async()=>{
 vi.resetModules();vi.useFakeTimers();vi.setSystemTime(new Date(2026,11,18,14,30,0));
 track={stop:vi.fn(),onended:undefined};
 api={runtime:{id:'test-id',onMessage:{addListener:(fn:any)=>listener=fn},sendMessage:vi.fn(async(m:any)=>m.action==='download'?{downloadId:1}:{ok:true})}};
 FakeRecorder.isTypeSupported.mockReturnValue(true);
 vi.stubGlobal('chrome',api);vi.stubGlobal('MediaRecorder',FakeRecorder);
 vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn().mockResolvedValue({getTracks:()=>[track],getVideoTracks:()=>[track]})}});
 vi.stubGlobal('window',globalThis);
 const ctx={drawImage:vi.fn(),getImageData:()=>({data:new Uint8ClampedArray([255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255])})};
 vi.stubGlobal('document',{createElement:(tag:string)=>tag==='video'?{muted:false,srcObject:null,videoWidth:2,videoHeight:2,play:vi.fn().mockResolvedValue(undefined),pause:vi.fn()}:{width:2,height:2,getContext:()=>ctx}});
 await import('../src/offscreen');
});
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();});
describe('Offscreen recorder',()=>{
 it('starts idle',async()=>expect((await send('status')).state).toBe('idle'));
 it('records video without audio',async()=>{expect((await start()).state).toBe('recording');expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({audio:false,video:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:'test-stream'}}});});
 it('rejects unsupported formats',async()=>expect((await start('avi')).error).toContain('Invalid format'));
 it('rejects unsupported MP4 before capture',async()=>{FakeRecorder.isTypeSupported.mockReturnValue(false);expect((await start('mp4')).error).toContain('unsupported');expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();});
 it('rejects a second recording',async()=>{await start();expect((await start()).error).toContain('Already recording');});
 it('excludes pause time from elapsed duration',async()=>{await start();vi.advanceTimersByTime(2000);expect((await send('pause')).elapsedMs).toBe(2000);vi.advanceTimersByTime(4000);expect((await send('status')).elapsedMs).toBe(2000);await send('pause');vi.advanceTimersByTime(1000);expect((await send('status')).elapsedMs).toBe(3000);});
 it('reports accumulated video bytes',async()=>{await start();instance.ondataavailable({data:new Blob(['12345'])});expect((await send('status')).bytes).toBe(5);});
 it.each(['webm','mp4'])('saves %s with sanitized ticket and cleans up',async format=>{await start(format,'BUG-42 / sample');await send('stop');await vi.advanceTimersByTimeAsync(0);const s=await send('status');expect(s.state).toBe('idle');expect(s.downloadName).toBe('BUG-42-sample_2026-12-18_14-30-00.'+format);expect(track.stop).toHaveBeenCalled();expect(api.runtime.sendMessage).toHaveBeenCalledWith(expect.objectContaining({action:'state-changed'}));});
 it('does not claim success if download fails',async()=>{api.runtime.sendMessage.mockImplementation(async(m:any)=>m.action==='download'?{error:'disk full'}:{ok:true});await start();await send('stop');await vi.advanceTimersByTimeAsync(0);const s=await send('status');expect(s.state).toBe('idle');expect(s.downloadName).toBe('');expect(s.errorMessage).toContain('disk full');});
 it('saves automatically when capture ends',async()=>{await start();track.onended();await vi.advanceTimersByTimeAsync(0);expect((await send('status')).downloadName).toMatch(/\.webm$/);});
 it('recovers after media permission denial',async()=>{(navigator.mediaDevices.getUserMedia as any).mockRejectedValueOnce(new Error('Denied'));expect((await start()).error).toContain('Denied');expect((await send('status')).state).toBe('idle');expect((await start()).state).toBe('recording');});
 it('captures GIF frames, pauses and saves a GIF',async()=>{expect((await start('gif')).state).toBe('recording');vi.advanceTimersByTime(400);expect((await send('status')).frames).toBe(3);await send('pause');vi.advanceTimersByTime(400);expect((await send('status')).frames).toBe(3);await send('pause');vi.advanceTimersByTime(200);expect((await send('status')).frames).toBe(4);await send('stop');await vi.advanceTimersByTimeAsync(0);expect((await send('status')).downloadName).toMatch(/\.gif$/);});
 it('automatically saves at 150 GIF frames',async()=>{await start('gif');await vi.advanceTimersByTimeAsync(30000);expect((await send('status')).state).toBe('idle');expect((await send('status')).downloadName).toMatch(/\.gif$/);});
});
