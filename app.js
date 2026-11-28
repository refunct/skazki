(() => {
'use strict';
const cfg=window.FAIRYTALES, $=id=>document.getElementById(id), audio=$('audio');
const stories=cfg.stories.slice(0,7), weekdays=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const localDate=(s)=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);};
const localSchedule=()=>{const start=localDate(cfg.firstDay);return stories.map((_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i,cfg.unlockHour,0,0));};
let dates=localSchedule();
const key='fairytales-v1:'+cfg.firstDay+':';
const get=(k,fallback)=>{try {const v=localStorage.getItem(key+k);return v===null?fallback:JSON.parse(v);}catch{return fallback;}};
const save=(k,v)=>{try{localStorage.setItem(key+k,JSON.stringify(v));}catch{}};
let selected=-1, loaded=-1, openCount=0, lastSignature='', currentMode='', pendingSeek=null, request=0, lastSavedSecond=-1, playingRequested=false, playIntent=false;
const auto=$('autoplay'); auto.checked=get('auto',true)!==false;
const updateAuto=()=>{$('autoLabel').textContent=auto.checked?'Сказки будут проигрываться подряд':'Каждая сказка запускается отдельно';};updateAuto();
auto.addEventListener('change',()=>{save('auto',auto.checked);updateAuto();});
// A separate Web Audio channel keeps the voice unmodified, including on iOS.
const musicButton=$('musicToggle'), musicLabel=$('musicLabel');
let musicWanted=get('music',cfg.musicEnabled!==false)!==false, musicStarted=false, musicContext=null, musicGain=null, musicSource=null, musicLoading=null, musicFailed=false, musicPending=false, musicRequest=0;
const boundedGain=(v,fallback,max)=>Number.isFinite(Number(v))?Math.max(0,Math.min(max,Number(v))):fallback;
const musicIdle=boundedGain(cfg.musicIdleGain,.065,.15), musicStory=Math.min(musicIdle,boundedGain(cfg.musicStoryGain,.025,.06));
function musicUI(){const on=musicWanted&&musicStarted&&musicContext?.state==='running';musicButton.setAttribute('aria-pressed',String(on||musicWanted&&musicPending));musicLabel.textContent=musicWanted&&musicPending?'Загрузка музыки…':musicFailed?'Музыка недоступна — повторить':on?'Фоновая музыка: вкл.':'Включить фоновую музыку';}
function adjustMusic(){if(!musicContext||!musicGain)return;const voice=playingRequested||(!audio.paused&&!audio.ended&&!audio.error);const level=musicWanted&&musicStarted&&!document.hidden?(voice?musicStory:musicIdle):0;const now=musicContext.currentTime;musicGain.gain.cancelScheduledValues(now);musicGain.gain.setTargetAtTime(level,now,.14);}
async function startMusic(){
 if(!musicWanted||musicPending)return;const token=++musicRequest;musicFailed=false;musicPending=true;musicUI();
 try{
  if(!musicContext){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Web Audio unavailable');musicContext=new C();musicGain=musicContext.createGain();musicGain.gain.value=0;musicGain.connect(musicContext.destination);musicContext.addEventListener('statechange',()=>{adjustMusic();musicUI();});}
  // Resume directly from the user gesture, before awaiting decoding.
  const resumed=musicContext.resume();
  if(!musicSource&&!musicLoading){musicLoading=(async()=>{const bytes=Uint8Array.from(atob(window.FAIRY_MUSIC_BASE64),c=>c.charCodeAt(0));const buffer=await musicContext.decodeAudioData(bytes.buffer);const source=musicContext.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(musicGain);source.start();musicSource=source;})().finally(()=>{musicLoading=null;});}
  await Promise.all([resumed,musicLoading]);if(token!==musicRequest)return;musicStarted=!!musicSource;musicFailed=!musicStarted;
 }catch{if(token!==musicRequest)return;musicStarted=!!musicSource;musicFailed=true;}
 finally{if(token===musicRequest){musicPending=false;adjustMusic();musicUI();}}
}
musicButton.addEventListener('click',()=>{if(musicWanted&&(musicPending||musicStarted&&musicContext?.state==='running')){musicWanted=false;musicRequest++;musicPending=false;musicFailed=false;save('music',false);adjustMusic();musicUI();}else{musicWanted=true;save('music',true);startMusic();}});
// Voice always takes priority. Start optional music on the first intentional play.
$('playBtn').addEventListener('click',()=>{if(musicWanted&&(!musicStarted||musicContext?.state!=='running'))startMusic();});
['play','playing','pause','ended','error','emptied'].forEach(event=>audio.addEventListener(event,adjustMusic));
document.addEventListener('visibilitychange',()=>{adjustMusic();if(!document.hidden&&musicWanted&&musicStarted&&musicContext?.state==='suspended')musicContext.resume().catch(()=>{});});
window.addEventListener('pagehide',()=>{if(musicContext&&musicGain){musicGain.gain.cancelScheduledValues(musicContext.currentTime);musicGain.gain.value=0;}});
window.addEventListener('pageshow',()=>{adjustMusic();musicUI();});musicUI();

const pad=n=>String(n).padStart(2,'0');
const durationParts=ms=>{let s=Math.max(0,Math.ceil(ms/1000));return [Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60];};
const clock=t=>{if(!Number.isFinite(t)||t<0)return '0:00';return `${Math.floor(t/60)}:${pad(Math.floor(t%60))}`;};
const remaining=ms=>{const [d,h,m,s]=durationParts(ms);return (d?`${d} д. `:'')+`${pad(h)}:${pad(m)}:${pad(s)}`;};
const lockSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1zm2 0h6V7a3 3 0 0 0-6 0v3zm3 4a1.5 1.5 0 0 0-1 2.6V19h2v-2.4A1.5 1.5 0 0 0 12 14z"/></svg>';
const starSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 1.5 3.2 6.7 7.3 1-5.3 5.2 1.3 7.3-6.5-3.5-6.5 3.5 1.3-7.3L1.5 9.2l7.3-1z"/></svg>';
const calendar=$('calendarGrid');
const cards=dates.map((date,i)=>{const b=document.createElement('button');b.type='button';b.className='day';b.innerHTML=`<span class="weekday">${weekdays[date.getDay()]}</span><span class="day-num">День ${i+1}</span><span class="day-icon"></span><span class="day-state"></span>`;b.addEventListener('click',()=>select(i));calendar.append(b);return b;});
function isToday(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
function renderCalendar(now){cards.forEach((card,i)=>{const unlocked=i<openCount,today=isToday(dates[i],now);card.disabled=!unlocked;card.className='day'+(!unlocked?' locked':'')+(today?' today':'')+(i===selected?' selected':'');card.setAttribute('aria-pressed',String(i===selected));card.setAttribute('aria-label',`${weekdays[dates[i].getDay()]}, день ${i+1}, ${unlocked?'сказка открыта':`откроется в ${pad(cfg.unlockHour)}:00`}`);card.querySelector('.day-icon').innerHTML=unlocked?starSvg:lockSvg;card.querySelector('.day-state').textContent=today?(unlocked?'Сегодня':`В ${pad(cfg.unlockHour)}:00`):unlocked?(i===selected?'Выбрано':'Открыть'):'Скоро';});}
function setStatus(message=''){$('playerStatus').textContent=message;$('playerStatus').hidden=!message;}
function showPlayer(visible){$('player').hidden=!visible;}
function updateButtons(){adjustMusic();const available=selected>=0&&selected<openCount;const playing=loaded===selected&&(playingRequested||(!audio.paused&&!audio.ended&&!audio.error));$('readBtn').disabled=!available;$('playBtn').disabled=!available;$('playLabel').textContent=playing?'Пауза':'Слушать голосовое';$('playSymbol').textContent=playing?'Ⅱ':'▶';$('prevBtn').disabled=!available||selected===0;$('nextBtn').disabled=!available||selected>=openCount-1;}
function renderStory(){const s=stories[selected],art=$('storyIllustration');art.classList.toggle('has-story-art',Boolean(s&&s.image));if(s){$('storyKicker').textContent=selected===openCount-1?'Сказка дня':'Наша сказка';$('storyTitle').textContent=`День ${selected+1}. ${s.title||'Сказка'}`;$('storyDescription').textContent=s.description||'Маленькая сказка специально для тебя ♡';art.style.backgroundImage=s.image?`url(${JSON.stringify(s.image)})`:'';}else{$('storyKicker').textContent='Сказка дня';$('storyTitle').textContent='Первая сказка скоро откроется';$('storyDescription').textContent='Каждый вечер в 21:00 тебя ждёт новая история. Совсем скоро зажжётся первая звёздочка. ♡';art.style.backgroundImage='';}updateButtons();}
function storePosition(){if(loaded>=0&&Number.isFinite(audio.currentTime)&&audio.currentTime>=0&&!audio.ended&&!audio.error&&pendingSeek===null&&audio.readyState>=1)save('pos'+loaded,audio.currentTime);}
function resetAudio(){request++;playingRequested=false;playIntent=false;storePosition();loaded=-1;pendingSeek=null;audio.pause();audio.removeAttribute('src');audio.load();$('seek').value=0;$('seek').disabled=true;$('currentTime').textContent='0:00';$('duration').textContent='0:00';lastSavedSecond=-1;updateButtons();}
function select(i,{keepPlayer=false,force=false}={}){if(i<0||i>=openCount)return;if(selected===i&&!force){renderCalendar(new Date());return;}if($('storyDialog').open)$('storyDialog').close();resetAudio();selected=i;setStatus();if(!keepPlayer)showPlayer(false);renderStory();renderCalendar(new Date());}
function setSpecial(mode){if(currentMode===mode)return;currentMode=mode;const world=$('world'),special=$('specialArt');world.classList.toggle('morning',mode==='morning');const img=mode==='morning'?cfg.reunionImage:mode==='last-night'?cfg.lastNightImage:'';special.hidden=!img;special.style.backgroundImage=img?`url(${JSON.stringify(img)})`:'';if(mode==='morning'){$('countTitle').textContent='Наше ожидание закончилось';$('countValues').hidden=true;$('countRibbon').textContent='Доброе утро, моя принцесса! ♡';$('footerMessage').textContent=cfg.reunionMessage;$('footerEnding').textContent='Теперь впереди ещё много наших сказок. ♡';}else{$('countTitle').textContent='До встречи осталось';$('countValues').hidden=false;$('countRibbon').textContent=mode==='last-night'?'Осталась всего одна ночь ♡':'Каждый вечер — новая сказка, пока мы в разлуке ♡';if(mode==='last-night'){$('footerMessage').textContent=cfg.lastNightMessage;}else{$('footerMessage').innerHTML='Это наш маленький мостик через расстояние —<br class="desktop-br"> мои сказки для тебя, чтобы каждый вечер мы были чуть ближе,<br class="desktop-br"> даже когда между нами километры.';}$('footerEnding').textContent='Скучаю по тебе и очень жду нашей встречи ♡';}}
function tick(){const now=new Date(),ms=now.getTime(),prevCount=openCount,reunion=new Date(cfg.reunion);dates=localSchedule();openCount=dates.filter(d=>d.getTime()<=ms).length;const mode=ms>=reunion.getTime()?'morning':openCount===dates.length?'last-night':'night';setSpecial(mode);const v=durationParts(reunion-ms);['days','hours','minutes','seconds'].forEach((id,i)=>{$(id).textContent=pad(v[i]);});const next=dates[openCount];$('nextUnlock').textContent=next?`До новой сказки осталось: ${remaining(next-ms)}`:mode==='morning'?'Все семь сказок теперь всегда с тобой ♡':'Все семь сказок открыты. Встреча уже совсем близко ♡';
 if(selected>=0&&selected>=openCount){if($('storyDialog').open)$('storyDialog').close();resetAudio();selected=-1;showPlayer(false);setStatus();}
 if(openCount>0&&(selected===-1||(openCount>prevCount&&selected===prevCount-1&&$('player').hidden&&loaded<0&&!$('storyDialog').open&&!playingRequested))){select(openCount-1);}
 const sig=`${openCount}/${selected}/${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;if(sig!==lastSignature){lastSignature=sig;renderCalendar(now);renderStory();}}
function syncProgress(){
 const d=audio.duration,t=audio.currentTime,valid=loaded>=0&&Number.isFinite(d)&&d>0&&!audio.error;
 $('currentTime').textContent=clock(t);$('duration').textContent=clock(d);
 $('seek').disabled=!valid;$('seek').value=valid?Math.max(0,Math.min(1000,Math.round(t/d*1000))):0;
}
function restorePosition(){
 if(loaded<0||pendingSeek===null||audio.readyState<1||!Number.isFinite(audio.duration)||audio.duration<=0)return;
 const target=pendingSeek<audio.duration-.5?pendingSeek:0;
 try{audio.currentTime=target;pendingSeek=null;}catch{} syncProgress();
}
function pauseStory(){request++;playingRequested=false;playIntent=false;audio.pause();storePosition();updateButtons();}
async function playStory(i,fromStart=false){
 tick();if(i<0||i>=openCount)return;
 const s=stories[i];if(i!==selected)select(i,{keepPlayer:true});
 if(loaded===i&&(playingRequested||(!audio.paused&&!audio.ended&&!audio.error))){pauseStory();return;}
 showPlayer(true);setStatus();
 if(!s.audio){setStatus('Голосовая запись ещё не добавлена. ♡');return;}
 const token=++request;playingRequested=true;playIntent=true;
 if(loaded!==i||audio.error||!audio.getAttribute('src')){
   loaded=i;const saved=Number(get('pos'+i,0));pendingSeek=fromStart?0:Number.isFinite(saved)?Math.max(0,saved):0;lastSavedSecond=-1;
   $('seek').value=0;$('seek').disabled=true;$('currentTime').textContent='0:00';$('duration').textContent='0:00';
   audio.src=s.audio;audio.load();
 }else if(audio.ended||fromStart){try{audio.currentTime=0;}catch{}pendingSeek=null;}
 updateButtons();
 try{await audio.play();if(token===request)setStatus();}
 catch(e){if(token!==request)return;playIntent=false;setStatus(e.name==='NotAllowedError'?'Нажми «Слушать голосовое» ещё раз.':'Голосовая запись пока недоступна. Попробуй позже. ♡');}
 finally{if(token===request){playingRequested=false;updateButtons();}}
}
$('playBtn').addEventListener('click',()=>playStory(selected));
function navigate(step){tick();const i=selected+step;if(i<0||i>=openCount)return;const wasPlaying=playingRequested||(!audio.paused&&!audio.ended&&!audio.error);select(i,{keepPlayer:true});if(wasPlaying)playStory(i);}
$('prevBtn').addEventListener('click',()=>navigate(-1));
$('nextBtn').addEventListener('click',()=>navigate(1));
$('closePlayer').addEventListener('click',()=>{pauseStory();showPlayer(false);setStatus();});
audio.addEventListener('loadedmetadata',()=>{restorePosition();syncProgress();});
audio.addEventListener('durationchange',()=>{restorePosition();syncProgress();});
audio.addEventListener('canplay',restorePosition);
audio.addEventListener('timeupdate',()=>{if(loaded<0||audio.readyState<1)return;syncProgress();let sec=Math.floor(audio.currentTime);if(lastSavedSecond<0||Math.abs(sec-lastSavedSecond)>=3){lastSavedSecond=sec;storePosition();}});
$('seek').addEventListener('input',()=>{if(loaded>=0&&Number.isFinite(audio.duration)&&audio.duration>0&&!audio.error){pendingSeek=null;try{audio.currentTime=Number($('seek').value)/1000*audio.duration;}catch{}syncProgress();storePosition();}});
audio.addEventListener('seeked',storePosition);
audio.addEventListener('play',updateButtons);
audio.addEventListener('pause',()=>{storePosition();updateButtons();});
audio.addEventListener('error',()=>{if(loaded>=0&&audio.error){playIntent=false;playingRequested=false;syncProgress();if(!$('player').hidden)setStatus('Голосовая запись пока недоступна. Попробуй позже. ♡');updateButtons();}});
audio.addEventListener('ended',()=>{if(loaded<0||!audio.ended)return;const i=loaded,advance=playIntent&&auto.checked&&!$('player').hidden;playIntent=false;save('pos'+i,0);updateButtons();tick();if(advance&&i+1<openCount)playStory(i+1,true);else if(!$('player').hidden)setStatus('Сладких снов, моя любимая! ♡');});
window.addEventListener('pagehide',storePosition);document.addEventListener('visibilitychange',()=>{if(document.hidden)storePosition();});
const dialog=$('storyDialog');$('readBtn').addEventListener('click',()=>{tick();if(selected<0||selected>=openCount)return;const s=stories[selected];$('dialogTitle').textContent=s.title;$('dialogText').textContent=s.text||'Текст этой сказки ещё не добавлен. ♡';dialog.showModal();});$('closeDialog').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
tick();setInterval(tick,250);window.addEventListener('pageshow',tick);window.addEventListener('focus',tick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});

// v11: only persist the opt-out when the guide is actually dismissed.
const welcome=$('welcomeDialog'), welcomeNever=$('welcomeNever');
const welcomeKey='welcomeDismissed';
function dismissWelcome(){
 if(!welcome.open)return;
 if(welcomeNever.checked)save(welcomeKey,true);
 welcome.close();
}
welcomeNever.checked=false;
$('welcomeClose').addEventListener('click',dismissWelcome);
welcome.addEventListener('cancel',e=>{e.preventDefault();dismissWelcome();});
welcome.addEventListener('close',()=>document.documentElement.classList.remove('welcome-visible'));
if(get(welcomeKey,false)!==true){
 welcome.showModal();document.documentElement.classList.add('welcome-visible');
 // Focus the heading without scrolling past the introduction on small screens.
 $('welcomeTitle').setAttribute('tabindex','-1');$('welcomeTitle').focus({preventScroll:true});welcome.scrollTop=0;
}
})();
