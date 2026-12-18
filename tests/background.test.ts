import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const origin='chrome-extension://test-id/';
const ui={id:'test-id',url:origin+'popup.html'};
let listener:any, shortcut:any, api:any, session:Record<string,unknown>, state:string;
const send=(action:string,extra:Record<string,unknown>={},sender=ui)=>new Promise<any>(resolve=>{
 expect(listener({target:'background',action,...extra},sender,resolve)).toBe(true);
});
beforeEach(async()=>{
 vi.resetModules();
 session={};state='idle';
 api={
 runtime:{id:'test-id',getURL:(p:string)=>origin+p, getContexts:vi.fn().mockResolvedValue([{}]),ContextType:{OFFSCREEN_DOCUMENT:'OFFSCREEN_DOCUMENT'},onMessage:{addListener:(fn:any)=>listener=fn},sendMessage:vi.fn(async(m:any)=>{
 if(m.action==='start')state='recording';
 if(m.action==='pause')state=state==='paused'?'recording':'paused';
 if(m.action==='stop')state='idle';
 return {state};
 })},
 offscreen:{Reason:{USER_MEDIA:'USER_MEDIA',DISPLAY_MEDIA:'DISPLAY_MEDIA'},createDocument:vi.fn().mockResolvedValue(undefined)},
 storage:{session:{get:vi.fn(async(k:string)=>({[k]:session[k]})),set:vi.fn(async(v:any)=>Object.assign(session,v)),remove:vi.fn(async(k:string)=>{delete session[k];})}},
 tabs:{query:vi.fn().mockResolvedValue([{id:42,windowId:1}])},
 tabCapture:{getMediaStreamId:vi.fn((_opts:any,cb:any)=>cb('stream-42'))},
 action:{setBadgeText:vi.fn().mockResolvedValue(undefined),setBadgeBackgroundColor:vi.fn().mockResolvedValue(undefined)},
 downloads:{download:vi.fn().mockResolvedValue(12)},
 commands:{onCommand:{addListener:(fn:any)=>shortcut=fn}}
 };
 vi.stubGlobal('chrome',api);await import('../src/background');
});
afterEach(()=>vi.unstubAllGlobals());
describe('Background message routing',()=>{
 it('starts the selected tab and sets REC',async()=>{
  expect(await send('start',{tabId:42,format:'mp4',ticket:'BUG-42'})).toEqual({state:'recording'});
  expect(api.tabCapture.getMediaStreamId).toHaveBeenCalledWith({targetTabId:42},expect.any(Function));
  expect(api.runtime.sendMessage).toHaveBeenCalledWith({target:'recorder',action:'start',streamId:'stream-42',format:'mp4',ticket:'BUG-42',source:'tab'});
  expect(session.recordingTab).toBe(42);expect(api.action.setBadgeText).toHaveBeenLastCalledWith({text:'REC'});
 });
 it('starts window mode without requesting a tab stream',async()=>{expect(await send('start',{source:'window',format:'webm'})).toEqual({state:'recording'});expect(api.tabCapture.getMediaStreamId).not.toHaveBeenCalled();expect(api.runtime.sendMessage).toHaveBeenCalledWith(expect.objectContaining({action:'start',source:'window'}));expect(session.recordingTab).toBeUndefined();});
 it('rejects legacy GIF before requesting capture',async()=>{expect((await send('start',{format:'gif'})).error).toContain('Invalid format');expect(api.tabCapture.getMediaStreamId).not.toHaveBeenCalled();});
 it('accepts controls from the side panel and updates PAU / REC',async()=>{
  state='recording';const panel={id:'test-id',url:origin+'sidepanel.html'};
  expect(await send('pause',{},panel)).toEqual({state:'paused'});expect(api.action.setBadgeText).toHaveBeenLastCalledWith({text:'PAU'});
  expect(await send('pause',{},panel)).toEqual({state:'recording'});expect(api.action.setBadgeText).toHaveBeenLastCalledWith({text:'REC'});
 });
 it('clears session and badge on stop',async()=>{state='recording';session.recordingTab=42;await send('stop');expect(session.recordingTab).toBeUndefined();expect(api.action.setBadgeText).toHaveBeenLastCalledWith({text:''});});
 it('clears session after offscreen automatic completion',async()=>{session.recordingTab=42;await send('state-changed',{}, {id:'test-id',url:origin+'offscreen.html'});expect(session.recordingTab).toBeUndefined();});
 it('rejects starting if the selected tab changed',async()=>{expect((await send('start',{tabId:99})).error).toMatch(/Active tab changed/);expect(api.tabCapture.getMediaStreamId).not.toHaveBeenCalled();});
 it('rejects a second recording',async()=>{state='recording';expect((await send('start')).error).toMatch(/already active/i);expect(api.tabCapture.getMediaStreamId).not.toHaveBeenCalled();});
 it('reports capture API failures',async()=>{api.runtime.lastError={message:'Capture denied'};api.tabCapture.getMediaStreamId.mockImplementation((_o:any,cb:any)=>cb(undefined));expect((await send('start')).error).toContain('Capture denied');expect(session.recordingTab).toBeUndefined();});
 it('creates the offscreen document when absent',async()=>{api.runtime.getContexts.mockResolvedValue([]);await send('status');expect(api.offscreen.createDocument).toHaveBeenCalledOnce();});
 it('rejects a content-script sender',async()=>{expect((await send('stop',{}, {id:'test-id',url:'https://example.org'})).error).toContain('Invalid control source');});
 it('ignores unrelated messages',()=>{const reply=vi.fn();expect(listener({target:'recorder',action:'stop'},ui,reply)).toBeUndefined();expect(reply).not.toHaveBeenCalled();});
 it('rejects unknown commands',async()=>{expect((await send('unknown')).error).toContain('Unknown command');});
 it('accepts only local evidence downloads from offscreen',async()=>{
 const data={url:'blob:'+origin+'uuid',filename:'BUG-42_2026-12-18_14-00-00.mp4'};
 expect(await send('download',data,{id:'test-id',url:origin+'offscreen.html'})).toEqual({downloadId:12});
 expect(api.downloads.download).toHaveBeenCalledWith({...data,conflictAction:'uniquify',saveAs:false});
 });
 it.each([{url:'https://example.org/video',filename:'file.mp4'},{url:'blob:'+origin+'uuid',filename:'../file.mp4'},{url:'blob:'+origin+'uuid',filename:'file.exe'}])('rejects invalid download %j',async data=>{expect((await send('download',data,{id:'test-id',url:origin+'offscreen.html'})).error).toContain('Invalid download request');expect(api.downloads.download).not.toHaveBeenCalled();});
 it('rejects a download requested from the popup',async()=>{expect((await send('download',{url:'blob:'+origin+'uuid',filename:'file.mp4'})).error).toContain('Invalid download request');});
 it('routes pause keyboard shortcuts',async()=>{state='recording';shortcut('pause-recording');await vi.waitFor(()=>expect(api.action.setBadgeText).toHaveBeenLastCalledWith({text:'PAU'}));});
});
