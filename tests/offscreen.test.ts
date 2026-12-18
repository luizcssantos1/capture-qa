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
const start=(format='webm',ticket='',source='tab')=>send('start',{streamId:'test-stream',format,ticket,source});
beforeEach(async()=>{
 vi.resetModules();vi.useFakeTimers();vi.setSystemTime(new Date(2026,11,18,14,30,0));
 track={stop:vi.fn(),onended:undefined,getSettings:vi.fn(()=>({displaySurface:'window'}))};
 api={runtime:{id:'test-id',onMessage:{addListener:(fn:any)=>listener=fn},sendMessage:vi.fn(async(m:any)=>m.action==='download'?{downloadId:1}:{ok:true})}};
 FakeRecorder.isTypeSupported.mockReturnValue(true);
 vi.stubGlobal('chrome',api);vi.stubGlobal('MediaRecorder',FakeRecorder);
 vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn().mockResolvedValue({getTracks:()=>[track],getVideoTracks:()=>[track]}),getDisplayMedia:vi.fn().mockResolvedValue({getTracks:()=>[track],getVideoTracks:()=>[track]})}});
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
 it('rejects legacy GIF format',async()=>{expect((await start('gif')).error).toContain('Invalid format');});
 it('records a user-selected window without audio',async()=>{const s=await start('webm','','window');expect(s.state).toBe('recording');expect(s.source).toBe('window');expect(navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledWith({audio:false,video:{displaySurface:'window'},monitorTypeSurfaces:'exclude'});expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();});
 it('rejects a screen or tab selected instead of a window',async()=>{track.getSettings.mockReturnValue({displaySurface:'monitor'});expect((await start('webm','','window')).error).toContain('Select a browser window');expect(track.stop).toHaveBeenCalled();expect((await send('status')).state).toBe('idle');});
 it('recovers when the window picker is cancelled',async()=>{(navigator.mediaDevices.getDisplayMedia as any).mockRejectedValueOnce(new Error('Permission dismissed'));expect((await start('webm','','window')).error).toContain('Permission dismissed');expect((await send('status')).state).toBe('idle');expect((await start()).state).toBe('recording');});
 it('saves a window recording when sharing ends',async()=>{await start('mp4','','window');track.onended();await vi.advanceTimersByTimeAsync(0);expect((await send('status')).downloadName).toMatch(/\.mp4$/);});
});
