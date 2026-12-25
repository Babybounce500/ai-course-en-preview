/* studio-overlay.js - additives Zusatzmodul. Veraendert keinen Original-Quelltext; nutzt nur globale Funktionen/Variablen des Originals
   (chatHistory, isLoading, isIncomplete, updateChatDisplay, updateButtonStates, looksIncomplete, lcToast, extractHtml, LANG_ALIAS, LANG_EXT). */
(function(){
'use strict';
var $=function(i){return document.getElementById(i)};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}

/* --- 1. alert() -> nicht blockierendes Fehlerbanner (role=alert), AbortError still --- */
var errBox=document.createElement('div');errBox.id='sxErr';errBox.setAttribute('role','alert');
errBox.innerHTML='<span></span><button type="button" aria-label="Close">&times;</button>';document.body.appendChild(errBox);
errBox.lastChild.onclick=function(){errBox.classList.remove('on')};
var errT;function showErr(m){errBox.firstChild.textContent=m;errBox.classList.add('on');clearTimeout(errT);errT=setTimeout(function(){errBox.classList.remove('on')},9000)}
var nativeAlert=window.alert.bind(window);
window.alert=function(m){m=String(m);if(/AbortError|aborted/i.test(m))return;if(/^Fehler|Error/i.test(m)){showErr(m);return}
  if(typeof lcToast==='function')lcToast(m);else nativeAlert(m)};
/* confirm() (Clear) bleibt absichtlich nativ: Schutz vor Datenverlust. */

/* --- 2. Stop-Knopf (AbortController ueber fetch-Wrapper nur fuer die Proxy-Endpunkte) --- */
var ctl=null,origFetch=window.fetch.bind(window);
window.fetch=function(u,o){o=o||{};if(typeof u==='string'&&/glow-up-gemini\.replit\.app\/(mistral\/chat|gemini\/interactions)$/.test(u)&&o.method==='POST'){ctl=new AbortController();o.signal=ctl.signal;
   var to=setTimeout(function(){if(ctl)ctl.abort()},120000);var p=origFetch(u,o);p.then(function(){clearTimeout(to)},function(){clearTimeout(to)});return p}
  return origFetch(u,o)};
function stop(){if(ctl)ctl.abort()}

/* --- 3. Leiste: Stop, Undo, Tools --- */
var bar=document.createElement('div');bar.id='sxBar';
bar.innerHTML='<button type="button" id="sxStop">&#9632; Stop</button><button type="button" id="sxUndo" title="Remove the last question and answer">&#8630; Undo</button><button type="button" id="sxToolsBtn" aria-expanded="false">&#9776; Tools</button>';
var ig=document.querySelector('.input-group');ig.parentNode.insertBefore(bar,ig);
$('sxStop').onclick=stop;
$('sxUndo').onclick=function(){if(isLoading)return;var n=chatHistory.length;if(n>=2&&chatHistory[n-1].role==='assistant'&&chatHistory[n-2].role==='user'){var u=chatHistory[n-2].content;chatHistory.splice(n-2,2);$('userPrompt').value=u;isIncomplete=false;updateChatDisplay();updateButtonStates();lcToast('Undone - prompt restored')}else lcToast('Nothing to undo')};
$('sxToolsBtn').onclick=function(){var on=document.body.classList.toggle('sx-tools');this.setAttribute('aria-expanded',on)};

/* --- 4. Abbruch: Teilantwort behalten, "Continue" anbieten; Busy-Status; Autosave --- */
var origUBS=window.updateButtonStates;
window.updateButtonStates=function(){origUBS.apply(this,arguments);document.body.classList.toggle('sx-busy',!!isLoading);
  var h=$('chatHistory');h.setAttribute('aria-busy',isLoading?'true':'false');h.setAttribute('aria-live',isLoading?'off':'polite');
  if(!isLoading){try{var last=chatHistory[chatHistory.length-1];if(last&&last.role==='assistant'&&last.content&&typeof looksIncomplete==='function'){isIncomplete=looksIncomplete(last.content);origUBS.apply(this,arguments)}}catch(e){}
    autosave()}};
function autosave(){try{var c=chatHistory.filter(function(m){return m.content||m.role==='user'}).map(function(m){return {role:m.role,content:m.content,model:m.model}});localStorage.setItem('chatHistory',JSON.stringify(c.slice(-40)))}catch(e){/* Quota: still ignorieren */}}

/* --- 5. Sichere Vorschau: sandbox-iframe (ohne allow-same-origin), Fehlerkonsole, Vollbild, Breiten --- */
var CAP='<script>(function(){function s(t,m){try{parent.postMessage({sx:1,t:t,m:String(m)},"*")}catch(e){}}window.onerror=function(m,u,l,c){s("error",m+" (line "+l+")")};window.addEventListener("unhandledrejection",function(e){s("error","Promise: "+e.reason)});["error","warn"].forEach(function(k){var o=console[k];console[k]=function(){s(k,[].slice.call(arguments).join(" "));o.apply(console,arguments)}})})();<\/script>';
var pv=document.createElement('div');pv.id='sxPrev';pv.setAttribute('role','dialog');pv.setAttribute('aria-modal','true');pv.setAttribute('aria-label','Preview');
pv.innerHTML='<div id="sxPrevBar"><button type="button" id="sxPrevClose" aria-label="Close preview">&times; Close</button><button type="button" data-w="360">Phone</button><button type="button" data-w="768">Tablet</button><button type="button" data-w="100%">Full</button><button type="button" id="sxPrevReload">&#8635;</button><span class="sx-sp"></span><span id="sxPrevInfo" style="font:12px sans-serif;color:#a3bbd9">sandboxed</span></div><div id="sxPrevFrameWrap"><iframe id="sxPrevFrame" title="Generated page" sandbox="allow-scripts allow-forms allow-modals allow-popups"></iframe></div><div id="sxCons" aria-live="polite"></div>';
document.body.appendChild(pv);
var cons=$('sxCons'),frame=$('sxPrevFrame'),cnt=0;
window.addEventListener('message',function(e){if(e.source!==frame.contentWindow||!e.data||!e.data.sx)return;if(cnt++>200)return;cons.classList.add('has');cons.textContent+=(e.data.t==='error'?'ERROR ':'WARN  ')+e.data.m+'\n'});
function openPrev(){var h=(typeof extractHtml==='function')?extractHtml((function(){for(var i=chatHistory.length-1;i>=0;i--)if(chatHistory[i].role==='assistant'&&chatHistory[i].content)return chatHistory[i].content;return ''})()):'';
  if(!h){lcToast('No HTML to run');return}
  cons.textContent='';cons.classList.remove('has');cnt=0;
  frame.srcdoc=/<head[^>]*>/i.test(h)?h.replace(/<head[^>]*>/i,function(m){return m+CAP}):CAP+h;
  pv.classList.add('on');$('sxPrevClose').focus()}
window.runGeneratedHtml=openPrev;  /* ersetzt window.open()+document.write (gleiche Herkunft!) */
$('sxPrevClose').onclick=function(){pv.classList.remove('on');frame.srcdoc=''};
$('sxPrevReload').onclick=openPrev;
pv.querySelectorAll('[data-w]').forEach(function(b){b.onclick=function(){var w=b.getAttribute('data-w');frame.style.width=w==='100%'?'100%':w+'px';frame.style.maxWidth='100%'}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&pv.classList.contains('on'))$('sxPrevClose').click()});

/* --- 6. Prompt-Vorlagen (Chips) --- */
var T=[['Calculator','Build a calculator with keyboard support and a history of the last 5 results.'],['To-do app','Build a to-do app that saves tasks in localStorage (add, check off, delete, filter).'],['Landing page','Create a modern, responsive landing page for a small business with hero, services and contact form.'],['Snake','Make a Snake game with arrow keys and touch swipe controls, score and high score.'],['Form check','Build a sign-up form with live validation and accessible error messages.'],['Timer','Build a Pomodoro timer with start/pause/reset and a progress ring.'],['Fix bug','Find and fix the bug in the current code. Explain it in one sentence.'],['Dark mode','Add a dark/light mode switch to the current code and remember the choice.']];
var chips=document.createElement('div');chips.id='sxChips';chips.setAttribute('role','group');chips.setAttribute('aria-label','Prompt templates');
T.forEach(function(t){var b=document.createElement('button');b.type='button';b.className='sx-chip';b.textContent=t[0];b.onclick=function(){var i=$('userPrompt');i.value=t[1];i.focus()};chips.appendChild(b)});
/* Vorlagen-Chips entfernt (Daniel 25.12.): Vorlagen stehen auf templates.html */

/* --- 7. Zugaenglichkeit --- */
$('userPrompt').setAttribute('aria-label','Your message');$('userPrompt').setAttribute('enterkeyhint','send');$('userPrompt').setAttribute('autocomplete','off');
var ch=$('chatHistory');ch.setAttribute('role','log');ch.setAttribute('aria-label','Chat');ch.setAttribute('tabindex','0');
var cb=$('autoContinueCheckbox');if(cb)cb.setAttribute('aria-label','Auto-continue truncated answers');
$('modelSelect').setAttribute('aria-label','Model');

/* --- 8. Mobile Tastatur: Eingabe bleibt sichtbar (visualViewport) --- */
if(window.visualViewport){var vv=window.visualViewport,upd=function(){document.documentElement.style.setProperty('--sx-vvh',vv.height+'px');if(innerWidth<=600){document.body.style.height=vv.height+'px'}};
  vv.addEventListener('resize',upd);vv.addEventListener('scroll',function(){window.scrollTo(0,0)});upd()}
$('userPrompt').addEventListener('focus',function(){var i=this;setTimeout(function(){i.scrollIntoView({block:'nearest'})},300)});

/* --- 9. Prism: Alias/Endungen fuer zusaetzlich geladene Sprachen + Dateiname escapen --- */
if(typeof LANG_ALIAS==='object'){Object.assign(LANG_ALIAS,{'c++':'cpp',cc:'cpp',h:'c',cs:'csharp','c#':'csharp',rs:'rust',golang:'go',patch:'diff',kt:'kotlin',rb:'ruby'})}
if(typeof LANG_EXT==='object'){Object.assign(LANG_EXT,{cpp:'cpp',c:'c',java:'java',go:'go',rust:'rs',php:'php',diff:'diff'})}
window.updateFilePreview=function(){var fp=$('filePreview');
  if(!uploadedFiles.length){fp.innerHTML='';fp.style.display='none';return}
  fp.style.display='block';
  fp.innerHTML=uploadedFiles.map(function(f,i){return '<div class="file-preview-item"><i class="fas fa-'+(f.type==='image'?'image':'file-pdf')+'"></i> '+esc(f.name)+' <button type="button" aria-label="Remove file" onclick="removeFile('+i+')">&times;</button></div>'}).join('')};

/* --- 10. Akku: Navbar-Animation bei reduzierter Bewegung / Hintergrund-Tab stoppen --- */
if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches&&typeof animate==='function'){window.animate=function(){}}
})();
