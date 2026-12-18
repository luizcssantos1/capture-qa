export {};
const el=(id:string)=>document.getElementById(id)!;
const button=(id:string)=>el(id) as HTMLButtonElement;
const ticket=el('ticket') as HTMLInputElement;
const progress=el('progress') as HTMLProgressElement;
const formats=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-format]'));
let lang=localStorage.getItem('lang')||(navigator.language.startsWith('pt')?'pt':'en'), format=localStorage.getItem('format')||'webm';
if(!['webm','mp4'].includes(format)){format='webm';localStorage.setItem('format',format);}
let source=localStorage.getItem('source')==='window'?'window':'tab',activeSource='tab';
const sources=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-source]'));
const isPanel=document.body.dataset.panel==='true';
let targetTab:chrome.tabs.Tab|undefined,panelNote='',opening=false;
async function refreshTarget(){try{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});targetTab=tab;}catch{targetTab=undefined;}render();}
let state='idle',pending=false,elapsed=0,bytes=0,activeFormat='webm',error='',download='',downloadAt=0;
const labels={pt:{desc:'Grave evidências da aba atual, localmente.',start:'● Iniciar gravação',pause:'Pausar',resume:'Retomar',stop:'Parar e salvar',idle:'Pronto',recording:'Gravando',paused:'Pausado',saving:'Salvando',starting:'Iniciando',format:'Formato',source:'Área da gravação',tab:'Aba atual',window:'Janela',tabNote:'Grava somente a aba inicial.',windowNote:'Selecione a janela do navegador para gravar várias abas. O painel e a barra do navegador podem aparecer.',ticket:'Ticket ou nome da evidência',placeholder:'Ex.: BUG-412 (opcional)',mp4:'ⓘ MP4 depende do suporte do navegador.',elapsed:'Tempo de gravação',usage:'Tamanho estimado',footer:'Apenas vídeo · Limite aprox. 200 MB',shortcuts:'Alt + Shift + P: pausar · Alt + Shift + S: salvar',saved:'Download iniciado: '},en:{desc:'Record evidence from the current tab locally.',start:'● Start recording',pause:'Pause',resume:'Resume',stop:'Stop & save',idle:'Ready',recording:'Recording',paused:'Paused',saving:'Saving',starting:'Starting',format:'Format',source:'Capture area',tab:'Current tab',window:'Window',tabNote:'Records only the original tab.',windowNote:'Choose the browser window to record multiple tabs. The side panel and browser toolbar may appear.',ticket:'Ticket or evidence name',placeholder:'e.g. BUG-412 (optional)',mp4:'ⓘ MP4 depends on browser support.',elapsed:'Recording time',usage:'Estimated size',footer:'Video only · Approx. 200 MB limit',shortcuts:'Alt + Shift + P: pause · Alt + Shift + S: save',saved:'Download started: '}};
function render(){
 const l=labels[lang==='pt'?'pt':'en'];document.documentElement.lang=lang;document.body.dataset.state=state;button('lang').textContent=lang==='pt'?'PT | EN':'EN | PT';el('status-text').textContent=l[state as keyof typeof l]||state;el('desc').textContent=l.desc;el('format-label').textContent=l.format;el('ticket-label').textContent=l.ticket;ticket.placeholder=l.placeholder;
 el('setup').hidden=state!=='idle';el('active').hidden=state==='idle';for(const b of formats){b.setAttribute('aria-pressed',String(b.dataset.format===format));b.disabled=pending;}
 el('source-label').textContent=l.source;for(const b of sources){b.textContent=b.dataset.source==='window'?l.window:l.tab;b.setAttribute('aria-pressed',String(b.dataset.source===source));b.disabled=pending;}el('source-note').textContent=source==='window'?l.windowNote:l.tabNote;el('active-source').textContent=activeSource==='window'?l.window:l.tab;el('format-note').textContent=format==='mp4'?l.mp4:'';el('format-note').hidden=format==='webm';button('start').textContent=isPanel&&download?(lang==='pt'?'● Nova gravação':'● New recording'):l.start;button('start').disabled=pending||opening||(!isPanel&&!targetTab);ticket.disabled=pending;
 button('pause').textContent=state==='paused'?l.resume:l.pause;button('stop').textContent=l.stop;for(const b of sources)b.onclick=()=>{source=b.dataset.source==='window'?'window':'tab';localStorage.setItem('source',source);render();};
for(const id of ['pause','stop'])button(id).disabled=pending||!['recording','paused'].includes(state);
 const secs=Math.floor(elapsed/1000);el('clock').textContent=String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');el('elapsed-label').textContent=l.elapsed;el('active-format').textContent=activeFormat.toUpperCase();el('usage-label').textContent=l.usage;el('usage').textContent=(bytes/1048576).toFixed(1)+' MB / 200 MB';progress.value=Math.min(100,bytes/(200*1048576)*100);progress.setAttribute('aria-label',l.usage);el('shortcuts').textContent=l.shortcuts;el('footer').textContent=l.footer;
 button('open-panel').hidden=isPanel||state==='idle';button('open-panel').disabled=opening||!targetTab;button('open-panel').textContent=lang==='pt'?'Abrir painel lateral':'Open side panel';el('panel-note').textContent=panelNote;el('panel-note').hidden=!panelNote;el('error').textContent=error;el('error').hidden=!error;el('feedback').textContent=l.saved+download;el('feedback').hidden=!download||Date.now()-downloadAt>30000;
}
async function send(action:string){if(pending)return;pending=true;if(action!=='status'){error='';if(action==='start'){download='';state='starting';}}render();try{const r=await chrome.runtime.sendMessage({target:'background',action,format:format,source,ticket:ticket.value,tabId:action==='start'?targetTab?.id:undefined});if(r.error)throw Error(r.error);state=r.state;elapsed=r.elapsedMs||0;bytes=r.bytes||0;activeSource=r.source||source;activeFormat=r.format||format;error=r.errorMessage||'';download=r.downloadName||'';downloadAt=r.downloadAt||0;}catch(e){error=String(e);if(action==='start'){state='idle';if(isPanel)panelNote=lang==='pt'?'Se a captura não iniciar, clique no ícone da extensão na aba desejada.':'If capture fails, click the extension icon on the desired tab.';}}finally{pending=false;render();}}
button('lang').onclick=()=>{lang=lang==='pt'?'en':'pt';localStorage.setItem('lang',lang);void chrome.storage.local.set({lang});render();};
for(const b of formats)b.onclick=()=>{format=b.dataset.format!;localStorage.setItem('format',format);render();};
for(const id of ['pause','stop'])button(id).onclick=()=>void send(id);
// The call to open() stays in the synchronous user-click stack. No await before it.
function openPanel(){
 if(isPanel||opening)return;
 const windowId=targetTab?.windowId;
 if(windowId===undefined||!chrome.sidePanel?.open){panelNote=lang==='pt'?'Painel indisponível. Use o popup ou os atalhos.':'Panel unavailable. Use the popup or shortcuts.';render();return;}
 opening=true;panelNote='';
 try{const opened=chrome.sidePanel.open({windowId});void opened.then(()=>window.close(),()=>{opening=false;panelNote=lang==='pt'?'Não foi possível abrir o painel. Use o popup ou os atalhos.':'Could not open the panel. Use the popup or shortcuts.';render();});}catch{opening=false;panelNote=lang==='pt'?'Painel indisponível. Use o popup ou os atalhos.':'Panel unavailable. Use the popup or shortcuts.';render();}
}
button('start').onclick=()=>{if(pending||state!=='idle')return;void send('start');if(!isPanel)openPanel();};
button('open-panel').onclick=openPanel;
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.lang&&(changes.lang.newValue==='pt'||changes.lang.newValue==='en')){lang=changes.lang.newValue;render();}});
void refreshTarget();chrome.tabs.onActivated.addListener(()=>void refreshTarget());
void chrome.storage.local.get('lang').then(x=>{if(x.lang==='pt'||x.lang==='en')lang=x.lang;else return chrome.storage.local.set({lang});render();});render();void send('status');setInterval(()=>{if(!pending)void send('status');},1000);