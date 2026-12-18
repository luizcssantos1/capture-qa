// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
let api:any, recorderState:string, panel:boolean, onLanguage:any;
const el=(id:string)=>document.getElementById(id) as HTMLElement;
async function mount(isPanel=false){
 panel=isPanel;const html=readFileSync(isPanel?'sidepanel.html':'popup.html','utf8');
 document.open();document.write(html);document.close();
 await import('../src/popup');
 await vi.waitFor(()=>{expect(el('status-text').textContent).toBe('Pronto');expect((el('start') as HTMLButtonElement).disabled).toBe(false);});
}
beforeEach(()=>{
 vi.resetModules();vi.spyOn(globalThis,'setInterval').mockImplementation(()=>0 as any);localStorage.clear();localStorage.setItem('lang','pt');recorderState='idle';
 api={runtime:{sendMessage:vi.fn(async(m:any)=>{
 if(m.action==='start')recorderState='recording';
 if(m.action==='pause')recorderState=recorderState==='paused'?'recording':'paused';
 if(m.action==='stop')recorderState='idle';
 return {state:recorderState,format:m.format||'webm',source:m.source||'tab',elapsedMs:2000,bytes:1048576};
 })},tabs:{query:vi.fn().mockResolvedValue([{id:42,windowId:7}]),onActivated:{addListener:vi.fn()}},sidePanel:{open:vi.fn().mockResolvedValue(undefined)},storage:{local:{get:vi.fn().mockResolvedValue({lang:'pt'}),set:vi.fn().mockResolvedValue(undefined)},onChanged:{addListener:(fn:any)=>onLanguage=fn}}};
 vi.stubGlobal('chrome',api);vi.spyOn(window,'close').mockImplementation(()=>{});
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();document.body.innerHTML='';});
describe('Shared popup and side panel UI',()=>{
 it('shows setup and hides inactive controls',async()=>{await mount();expect(el('setup').hidden).toBe(false);expect(el('active').hidden).toBe(true);expect(el('open-panel').hidden).toBe(true);});
 it('switches formats and displays only the matching hint',async()=>{await mount();(document.querySelector('[data-format=mp4]') as HTMLElement).click();expect(el('format-note').textContent).toContain('MP4');expect(localStorage.getItem('format')).toBe('mp4');(document.querySelector('[data-format=webm]') as HTMLElement).click();expect(el('format-note').hidden).toBe(true);});
 it('removes GIF and migrates the saved preference',async()=>{localStorage.setItem('format','gif');await mount();expect(document.querySelector('[data-format=gif]')).toBeNull();expect(localStorage.getItem('format')).toBe('webm');});
 it('selects window capture with explicit warning',async()=>{await mount();(document.querySelector('[data-source=window]') as HTMLElement).click();expect(el('source-note').textContent).toContain('várias abas');el('start').click();expect(api.runtime.sendMessage).toHaveBeenCalledWith(expect.objectContaining({action:'start',source:'window'}));await vi.waitFor(()=>expect(el('active-source').textContent).toBe('Janela'));});
 it('starts recording and opens side panel from the click',async()=>{await mount();(el('ticket') as HTMLInputElement).value='BUG-42';el('start').click();expect(api.sidePanel.open).toHaveBeenCalledWith({windowId:7});expect(api.runtime.sendMessage).toHaveBeenCalledWith(expect.objectContaining({action:'start',ticket:'BUG-42',tabId:42}));await vi.waitFor(()=>expect(window.close).toHaveBeenCalled());});
 it('keeps popup usable if side panel opening fails',async()=>{api.sidePanel.open.mockRejectedValueOnce(new Error('unsupported'));await mount();el('start').click();await vi.waitFor(()=>expect(el('panel-note').textContent).toContain('Não foi possível'));expect(window.close).not.toHaveBeenCalled();expect(el('active').hidden).toBe(false);});
 it('controls recording from the side panel without reopening it',async()=>{await mount(true);el('start').click();await vi.waitFor(()=>expect(el('status-text').textContent).toBe('Gravando'));expect(api.sidePanel.open).not.toHaveBeenCalled();el('pause').click();await vi.waitFor(()=>expect(el('pause').textContent).toBe('Retomar'));el('pause').click();await vi.waitFor(()=>expect(el('status-text').textContent).toBe('Gravando'));el('stop').click();await vi.waitFor(()=>expect(el('status-text').textContent).toBe('Pronto'));});
 it('syncs language from storage',async()=>{await mount(true);onLanguage({lang:{newValue:'en'}},'local');expect(el('status-text').textContent).toBe('Ready');expect(el('start').textContent).toContain('Start recording');});
});
