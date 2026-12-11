import {config} from '../config.js';
import {practiceRPC} from './practice.js';
import {bank} from './bank.js?v=aliases12';
import {devBank} from './dev-bank.js?v=4';
const activeBank=()=>practice?devBank:bank;

const $=id=>document.getElementById(id);
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let diagnosticStarts=0;
function micDiag(field,value){const node=document.getElementById('diag'+field);if(node)node.textContent=String(value)}

const teamKey='qf_party_team_scores_v23', chessKey='witi-chess-top-five-v02', store='witi-chess-dev-v01';
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
let practice=false;
let session=read(store,{}),state=null,clockOffset=0,viewId='home';
let busy=false, queue=Promise.resolve(), roomGeneration=0, pending=0;
let currentTurn=null, utterance=null, rec=null, voiceGeneration=0, retryTimer, micTimer, speechTimer;
let micAttempts=0, readyPending=false, submitting=false;
let recognitionBlocked=false;
let choiceMode=false,playersExpanded=false;
let practiceStartDeadline=null,practiceStartKey=null;
let quizmasterFinished=false,choiceRevealTimer=null,choiceRevealTurn=null;
function clearChoiceReveal(){clearTimeout(choiceRevealTimer);choiceRevealTimer=null;choiceRevealTurn=null}
function revealChoicesWhenReady(){
  if(!choiceMode||!mine(state?.turn))return;
  if(!quizmasterFinished){$('choices').classList.add('hidden');micStatus('QUIZMASTER SPEAKING — ANSWERS FOLLOW');return}
  const turn=state.turn;
  if(choiceRevealTurn===turn)return;
  clearChoiceReveal();choiceRevealTurn=turn;
  choiceRevealTimer=setTimeout(()=>{
    if(choiceMode&&mine(turn)&&quizmasterFinished){
      $('choices').classList.remove('hidden');micStatus('MULTIPLE CHOICE — TAP AN ANSWER');
    }
  },quizmasterEnabled()?500:0);
}

const quizmasterEnabled=()=>localStorage.getItem('witi-quizmaster-enabled')!=='false';
function closeOverflows(e){if(e.target.closest('details.quiet-menu,details.classic-overflow'))return;document.querySelectorAll('details.quiet-menu[open]').forEach(d=>d.open=false)}
document.addEventListener('pointerdown',closeOverflows);
const save=()=>{if(!practice)write(store,session)};
const status=t=>$('status').textContent=t;
const serverNow=()=>performance.now()+clockOffset;
const seconds=ms=>Math.max(0,Math.ceil(ms/1000));
const self=d=>d.players.find(p=>p.you);
const active=d=>d.players.find(p=>p.key===d.activeKey);
const mine=(turn)=>state?.phase==='playing'&&state.turn===turn&&active(state)?.you;
const remaining=(p,d=state)=>Math.max(0,p.timeMs-(p.key===d.activeKey&&d.startedMs!=null?Math.max(0,serverNow()-d.startedMs):0));
const starting=d=>d.gameStartsMs!=null&&(practice&&practiceStartDeadline!=null?performance.now()<practiceStartDeadline:d.gameStartsMs>serverNow());
function screen(id){
  if(id!=='game'){document.body.classList.remove('spectator-mode','spectator-safe','spectator-amber','spectator-red','spectator-out','your-turn-glow');WitiFX.tick(0,false);document.body.classList.remove('critical-screen');for(const [k,v] of Object.entries({'--led':'#39ff14','--led-dim':'#061409','--panel-glow':'#39ff1466'}))document.documentElement.style.setProperty(k,v);}
  viewId=id;
  if(id!=='game')playersExpanded=false;
  $('homeSettings').classList.toggle('hidden',id==='game');
  for(const x of ['home','entry','lobby','game','end'])$(x).classList.toggle('hidden',x!==id);
  // Local leaderboards remain inside the home settings menu.
  if(id==='home')renderScores();
}
function sorted(players){return [...players].sort((a,b)=>b.score-a.score||b.timeMs-a.timeMs||a.name.localeCompare(b.name))}
function drawRows(container,players,activeKey,ranked=false){
  const ordered=ranked?sorted(players):players;
  let rank=0;
  $(container).replaceChildren(...ordered.map((p,i)=>{
    const last=ordered[i-1];
    if(!last||p.score!==last.score||p.timeMs!==last.timeMs)rank=i+1;
    const line=document.createElement('div');
    line.className='player-row'+(p.out?' out':'')+(p.key===activeKey?' active':'')+(p.connected===false?' offline':'');
    const name=document.createElement('span'), points=document.createElement('span');
    name.textContent=(ranked?rank+'. ':'')+(p.host?'♛ ':'')+p.name+(p.you?' (you)':'')+(p.out?' — OUT':'')+(p.connected===false?' — OFFLINE':'');
    points.textContent=seconds(remaining(p))+'s · '+p.score+' ✓';
    points.dataset.player=p.key;
    line.append(name,points);
    return line;
  }));
}
function localRows(target,entries,suffix){
  const rows=entries.slice(0,5).map((entry,i)=>{
    const row=document.createElement('div');
    row.className='player-row';
    const name=document.createElement('span'),points=document.createElement('span');
    name.textContent=(i+1)+'. '+entry.name;
    points.textContent=entry.score+suffix;
    row.append(name,points);
    return row;
  });
  $(target).replaceChildren(...rows);
  if(!rows.length)$(target).textContent='No scores yet';
}
function renderScores(){
  const team=read(teamKey,[]).filter(e=>typeof e.team==='string'&&Number.isFinite(e.score));
  localRows('teamScores',team.sort((a,b)=>b.score-a.score||(a.when??0)-(b.when??0)).map(e=>({name:e.team,score:e.score})),' pts');
  localRows('chessScores',read(chessKey,[]),' correct');
}
function saveChess(d){
  const scores=read(chessKey,[]);
  for(const p of d.players){
    const entry={name:p.name,score:p.score};
    const old=scores.findIndex(s=>s.name.toLowerCase()===entry.name.toLowerCase());
    if(old<0)scores.push(entry);
    else if(scores[old].score<entry.score)scores[old]=entry;
  }
  write(chessKey,scores.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,5));
}
async function rpc(kind,action,fields={}){
  const start=performance.now();
  if(practice){const data=practiceRPC(kind,action,fields,devBank);if(kind==='witi_chess')clockOffset=data.serverMs-performance.now();return data;}
  const r=await fetch(config.url.replace(/\/$/,'')+'/rest/v1/rpc/'+kind,{
    method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},
    body:JSON.stringify({action,token:session.token,room_code:session.code||null,...fields}),
    signal:AbortSignal.timeout(9000)
  });
  const data=await r.json();
  if(!r.ok)throw Error(data.message||'Room request failed');
  if(kind==='witi_chess')clockOffset=data.serverMs-(start+performance.now())/2;
  return data;
}
function act(action,extras={}){
  if(action==='sync'&&pending)return Promise.resolve(null);
  const generation=roomGeneration;
  pending++;
  const task=queue.then(async()=>{
    if(generation!==roomGeneration||!session.code)return null;
    if(extras.turn!=null&&!mine(extras.turn))return null;
    if(['start','replay'].includes(action)&&state?.phase==='playing')return null;
    try{
      const data=await rpc('witi_chess',action,extras);
      if(generation!==roomGeneration)return null;
      render(data);status('Connected');
      return data;
    }catch(e){if(generation===roomGeneration)status(e.message);return null}
  });
  queue=task.finally(()=>pending--);
  return task;
}
function micStatus(text,on=false){
  $('micStatus').textContent=text;
  $('micStatus').classList.toggle('on',on);
}
function closeRecognition(){
  WitiFX.stop();
  clearTimeout(micTimer);clearTimeout(retryTimer);
  if(!rec)return;
  const old=rec;rec=null;
  old.onstart=old.onresult=old.onerror=old.onend=null;
  try{old.abort()}catch{}
}
function stopVoice(){
  voiceGeneration++;
  closeRecognition();
  clearTimeout(speechTimer);
  if(utterance){utterance.onend=utterance.onerror=null;utterance=null}
  try{window.speechSynthesis?.cancel()}catch{}
}
async function beginAnswerClock(turn){
  if(!mine(turn)||starting(state)||state.startedMs!=null||readyPending)return;
  readyPending=true;
  const data=await act('ready',{turn});
  if(mine(turn)){
    readyPending=false;
    if(!data&&state.startedMs==null){
      micStatus('Clock could not start. Tap microphone or use multiple choice.');
      $('micRetry').classList.remove('hidden');
    }
  }
}
function fallback(turn,message){
  micDiag('State','Fallback: '+message);
  if(!mine(turn))return;
  closeRecognition();
  micStatus(message);
  $('micRetry').classList.toggle('hidden',!SR);
}
function listen(turn){
  if(choiceMode||!mine(turn)||starting(state)||submitting||rec)return;
  if(!SR){fallback(turn,'Voice unavailable. Use multiple choice.');return}
  if(recognitionBlocked)return;
  micAttempts++;
  const generation=voiceGeneration;
  const valid=()=>mine(turn)&&generation===voiceGeneration&&!submitting;
  try{
    const r=new SR();rec=r;
    r.lang='en-GB';r.continuous=false;r.interimResults=true;r.maxAlternatives=3;
    r.onstart=()=>{
      micDiag('State','Listening (session '+diagnosticStarts+')');
      if(!valid())return;
      clearTimeout(micTimer);
      $('micRetry').classList.add('hidden');
      micStatus('🟢 SPEAK NOW — MICROPHONE ACTIVE',true);
      // Keep microphone capture exclusive to SpeechRecognition. No secondary meter stream.
      micDiag('State','Listening (speech recognition only)');
    };
    r.onresult=event=>{
      if(!valid()||rec!==r)return;
      const result=event.results[event.resultIndex];
      if(!result||!result.length)return;
      const alternatives=Array.from(result).map(item=>item.transcript).filter(Boolean);
      const text=alternatives[0]||'';
      micDiag('Heard',(result.isFinal?'FINAL: ':'PARTIAL: ')+(alternatives.join(' | ')||'(empty)'));
      $('heard').textContent='Heard: '+text;
      if(!result)return;
      const pass=alternatives.some(t=>/^(pass|skip|don.?t know|i don.?t know|no idea|dunno|next question|give up)[.!]?$/i.test(t.trim()));
      const repeat=alternatives.some(t=>/^(repeat|repeat the question|say that again|again please|pardon|what was the question|one more time)$/i.test(t.trim()));
      const q=activeBank()[state.questionId];
      const normalize=t=>String(t??'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\b(a|an|the)\b/g,' ').replace(/\s+/g,' ').trim().replace(/ /g,'');
      const accepted=[q?.answer,...(q?.aliases||[])].filter(Boolean);
      const correct=alternatives.find(t=>accepted.some(a=>normalize(t)===normalize(a)));
      if(repeat){announce(turn,'',q.q);return}
      if(pass){void submit('','pass');return}
      if(correct){void submit(q.answer,'voice');return}
      // As in the original quiz, do not treat an uncertain interim transcript as a wrong answer.
      if(result.isFinal){
        // Ignore incorrect guesses, conversation and background noise.
        // Only a correct answer or explicit pass advances the question.
        micStatus('Listening — say the answer or pass');
      }
    };
    r.onerror=event=>{
      micDiag('Error',event.error||'Unknown');
      micDiag('State','Error');
      if(!valid())return;
      if(['no-speech','aborted'].includes(event.error))return;
      if(['not-allowed','service-not-allowed','audio-capture'].includes(event.error)){
        recognitionBlocked=true;
        fallback(turn,'Microphone: '+event.error+'. Check microphone permission or use multiple choice.');
        return;
      }
      // Temporary browser recognition errors may recover on the next session.
      micStatus('Recognition interrupted ('+event.error+'). Retrying…');
    };
    r.onend=()=>{
      micDiag('State','Ended — '+(rec===r&&valid()?'restarting':'inactive'));
      if(rec!==r||!valid())return;
      closeRecognition();
      micStatus('Listening paused — reconnecting…');
      // No arbitrary three-session limit: browsers routinely end recognition sessions.
      retryTimer=setTimeout(()=>{if(valid())listen(turn)},650);
    };
    diagnosticStarts++;
    micDiag('Count',diagnosticStarts);
    micDiag('State','Starting recognition session '+diagnosticStarts);
    micStatus('Getting microphone ready…');
    micTimer=setTimeout(()=>{if(valid()&&rec===r)fallback(turn,'Microphone did not start. Tap Enable Microphone or use multiple choice.')},4000);
    r.start();
  }catch{fallback(turn,'Microphone unavailable. Tap Enable Microphone or use multiple choice.')}
}
function announce(turn,name,question){
  stopVoice();
  micAttempts=0;
  recognitionBlocked=false;
  const generation=voiceGeneration;
  const done=()=>{
    if(generation!==voiceGeneration||!mine(turn))return;
    clearTimeout(speechTimer);
    if(utterance){utterance.onend=utterance.onerror=null;utterance=null}
    quizmasterFinished=true;
    if(choiceMode)revealChoicesWhenReady();
    else retryTimer=setTimeout(()=>{if(generation===voiceGeneration&&!choiceMode)listen(turn)},120);
  };
  if(!quizmasterEnabled()||!window.speechSynthesis||!window.SpeechSynthesisUtterance){done();return}
  micStatus('🔊 QUIZMASTER SPEAKING');
  try{
    const u=new SpeechSynthesisUtterance(name?name+'. '+question:question);
    utterance=u;u.lang='en-GB';u.rate=1.12;
    const british=window.speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()==='en-gb');
    if(british)u.voice=british;
    u.onend=done;u.onerror=done;
    speechTimer=setTimeout(()=>{
      if(utterance!==u)return;
      u.onend=u.onerror=null;window.speechSynthesis.cancel();done();
    },Math.max(3500,Math.min(10500,(name.length+question.length)*95)));
    window.speechSynthesis.speak(u);
  }catch{done()}
}
function render(d){
  if(practice&&d.phase==='playing'&&d.gameStartsMs!=null){
    const key=String(d.gameStartsMs);
    if(practiceStartKey!==key){practiceStartKey=key;practiceStartDeadline=performance.now()+Math.max(0,d.gameStartsMs-d.serverMs)}
  }else if(d.phase!=='playing'){practiceStartKey=null;practiceStartDeadline=null}
  state=d;
  if(d.phase==='lobby'){
    if(viewId!=='lobby')stopVoice();
    currentTurn=null;screen('lobby');
    $('roomCode').textContent=practice?'LOCAL PRACTICE':d.code;
    $('copy').classList.toggle('hidden',practice);
    $('hostConnection').textContent=d.players.some(p=>p.host&&p.connected===false)?'Host offline — you can leave this room at any time.':'';
    $('difficultyLabel').textContent='Difficulty: '+d.difficulty.toUpperCase();
    drawRows('lobbyPlayers',d.players,null);
    $('hostSettings').classList.toggle('hidden',!d.host);
    $('shareRoom').classList.toggle('hidden',!d.host||practice);
    if(document.activeElement!==$('difficulty'))$('difficulty').value=d.difficulty;
    return;
  }
  if(d.phase==='ended'){
    if(viewId!=='end'){stopVoice();if(!practice)saveChess(d)}
    currentTurn=null;screen('end');
    const winner=d.players.find(p=>p.key===d.winnerKey);
    $('endTitle').textContent=winner?'🏆 '+winner.name+' WINS!':'GAME OVER';
    drawRows('finalPlayers',d.players,null,true);
    $('endHost').classList.toggle('hidden',!d.host);
    return;
  }
  if(d.phase!=='playing')return;
  screen('game');
  $('gameDifficulty').textContent=d.difficulty.toUpperCase()+' · ROOM '+d.code;
  drawRows('playerBar',d.players,d.activeKey,true);
  paintTurn();
}
function paintTurn(){
  const d=state;
  if(viewId!=='game'||d?.phase!=='playing')return;
  const waiting=starting(d);
  document.body.classList.toggle('your-turn-glow',!waiting&&!!active(d)?.you);
  const player=active(d);
  const spectator=!waiting&&!player?.you;
  const localPlayer=self(d);
  const ownSeconds=localPlayer?seconds(remaining(localPlayer,d)):0;
  const ownTone=localPlayer?.out||ownSeconds===0?'out':ownSeconds>40?'safe':ownSeconds>20?'amber':'red';
  document.body.classList.toggle('spectator-mode',spectator);
  for(const tone of ['safe','amber','red','out'])document.body.classList.toggle('spectator-'+tone,spectator&&ownTone===tone);
  $('turnBody').classList.toggle('hidden',waiting||spectator);
  $('waitingBoard').classList.toggle('hidden',!spectator);
  $('playerBar').classList.toggle('hidden',spectator||!playersExpanded);
  $('countdown').classList.toggle('hidden',!waiting);
  if(spectator){
    stopVoice();
    currentTurn=d.turn;
    WitiFX.tick(0,false);
    document.body.classList.remove('critical-screen');
    $('activeName').textContent='WAITING FOR '+player.name.toUpperCase();
    $('waitingTitle').textContent=localPlayer?.out?'YOU ARE OUT':player.name+' is answering';
    const ordered=sorted(d.players);
    $('waitingScores').replaceChildren(...ordered.map((p,i)=>{
      const line=document.createElement('div');line.className='player-row'+(p.key===d.activeKey?' active':'');
      const name=document.createElement('span'),score=document.createElement('span');
      name.textContent=(i+1)+'. '+p.name+(p.you?' (YOU)':'')+(p.out?' — OUT':'');
      score.textContent=p.score+' ✓';line.append(name,score);return line;
    }));
    $('gameStatus').textContent='';
    return;
  }
  if(waiting){
    WitiFX.tick(0,false);
    const count=seconds(practice&&practiceStartDeadline!=null?practiceStartDeadline-performance.now():d.gameStartsMs-serverNow());
    const display=String(Math.min(99,count)).padStart(2,'0');
    if($('countdown').dataset.number!==display){$('countdown').dataset.number=display;$('countdown').innerHTML='<div class="start-label">GET READY</div><div class="start-led">'+display.split('').map(ledDigit).join('')+'</div>';}
    $('activeName').textContent='GAME STARTING';
    return;
  }
  const local=self(d),q=activeBank()[d.questionId];
  if(!player)return;
  $('activeName').textContent=player.name.toUpperCase()+' — '+(player.you?'YOUR TURN':'ANSWERING');
  $('ownTime').textContent=local?seconds(remaining(local,d)):'—';
  $('ownScore').textContent=local?.score??0;
  $('ownCount').textContent=local?.asked??0;
  if($('question').textContent!==(q?.q||'Loading question…'))$('question').textContent=q?.q||'Loading question…';
  // The sixth-question bonus must not appear before a player has answered anything.
  $('bonus').classList.toggle('hidden',player.asked===0||player.asked%6!==0);
  for(const id of ['repeat','pass','choicesToggle','modeToggle'])$(id).disabled=!player.you||!q||submitting;
  if(currentTurn!==d.turn){
    currentTurn=d.turn;readyPending=false;
    clearChoiceReveal();quizmasterFinished=false;
    stopVoice();
    $('choices').classList.add('hidden');$('heard').textContent='';$('feedback').textContent='';
    $('micRetry').classList.toggle('hidden',!player.you||!SR);
    if(player.you&&q){
      if(choiceMode){showChoicesForTurn();}
      // Start the server-authoritative chess clock when the question is shown,
      // not after the quizmaster finishes speaking or the microphone opens.
      void beginAnswerClock(d.turn);
      announce(d.turn,player.name,q.q);
    }
    else micStatus('WAITING FOR '+player.name);
  }
  const secs=seconds(remaining(player,d));
  WitiFX.tick(secs,player.you&&d.startedMs!=null&&secs>0,d.turn);
  const hue=secs>40?'#39ff14':secs>20?'#ffb000':'#ff2020';
  for(const [k,v] of Object.entries({'--led':hue,'--led-dim':secs>40?'#061409':secs>20?'#251905':'#270606','--panel-glow':hue+'66'}))document.documentElement.style.setProperty(k,v);
  $('fill').style.background=hue;
  $('gameStatus').textContent=player.connected===false?'Active player offline — leave room if needed.':'';
  const display=String(Math.min(99,secs)).padStart(2,'0');
  if($('ledClock').dataset.number!==display){
    $('ledClock').dataset.number=display;
    $('ledClock').innerHTML=display.split('').map(ledDigit).join('');
  }
  $('clock').setAttribute('aria-label',secs+' seconds remaining');
  $('clock').classList.toggle('danger',secs<=20);
  $('clock').classList.toggle('amber',secs>20&&secs<=40);
  $('fill').style.width=Math.min(100,secs/60*100)+'%';
  const bar=$('playerBar').querySelector('[data-player="'+player.key+'"]');
  if(bar)bar.textContent=secs+'s · '+player.score+' ✓';
}
async function submit(text,method){
  const turn=state?.turn;
  if(!mine(turn)||starting(state)||submitting)return;
  const before=self(state).score, generation=roomGeneration;
  submitting=true;
  stopVoice();
  micStatus('SENDING ANSWER…');
  try{
    // A final transcript can arrive before the ready response. Actions run in order.
    if(state.startedMs==null&&!readyPending)await beginAnswerClock(turn);
    const data=await act(method==='pass'?'pass':'answer',method==='pass'?{turn}:{turn,answer:text,method});
    if(data&&generation===roomGeneration)$('feedback').textContent=method==='pass'?'PASS':self(data)?.score>before?'CORRECT!':'INCORRECT';
    else if(mine(turn))fallback(turn,'Answer did not go through. Try again.');
  }finally{if(generation===roomGeneration)submitting=false}
}
const segments={0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg'};
function ledDigit(num){const path={a:'M12 6 H48 L42 12 H18 Z',b:'M51 8 L57 14 V47 L51 53 L45 47 V18 Z',c:'M51 58 L57 64 V97 L51 103 L45 97 V64 Z',d:'M12 99 H48 L42 105 H18 Z',e:'M9 58 L15 64 V97 L9 103 L3 97 V64 Z',f:'M9 8 L15 14 V47 L9 53 L3 47 V14 Z',g:'M12 52 H48 L42 58 H18 Z'};return `<svg class="led-digit" viewBox="0 0 60 112" aria-hidden="true">${Object.entries(path).map(([k,p])=>`<path d="${p}" class="${segments[num]?.includes(k)?'led-on':'led-off'}"/>`).join('')}</svg>`}
$('multi').onclick=()=>screen('entry');
$('back').onclick=()=>screen('home');
$('joinChoice').onclick=()=>$('joinForm').classList.toggle('hidden');
$('original').onclick=()=>location.href='./classic-rebuilt.html?v=13';
async function enter(action){
  if(busy)return;
  const name=$('name').value.trim();
  if(!name){status('Enter your player name');return}
  const code=$('code').value.trim().toUpperCase();
  if(action==='join'&&!/^[A-F0-9]{6}$/.test(code)){status('Enter the six-character room code');return}
  const generation=roomGeneration;session.name=name;session.token||=crypto.randomUUID();save();
  busy=true;
  try{
    const data=await rpc('witi_room',action,{player_name:name,room_code:action==='join'?code:null});
    if(generation!==roomGeneration)return;session.code=data.code;save();await act('sync');
  }catch(e){status(e.message)}finally{busy=false}
}
$('create').onclick=()=>enter('create');$('join').onclick=()=>enter('join');$('name').value=session.name||'';
$('shareRoom').onclick=async()=>{const url=new URL('./index.html',location.href).href;const message='Join my Who Invited the Idiot? multiplayer game! Room code: '+session.code;try{if(navigator.share){await navigator.share({title:'Who Invited the Idiot? — Game Invite',text:message,url});return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(message+' '+url);status('Invite copied — send it to your players')}catch{prompt('Copy your invitation:',message+' '+url)}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(session.code);status('Code copied')}catch{status('Room code: '+session.code)}};
function leave(){roomGeneration++;stopVoice();practice=false;session={name:session.name};try{localStorage.removeItem(store)}catch{}save();state=null;currentTurn=null;readyPending=false;submitting=false;status('Left room');screen('home')}
$('leaveGame').onclick=leave;$('leaveLobby').onclick=leave;
$('practice').onclick=async()=>{if(busy)return;leave();practice=true;session={name:session.name||'You',token:crypto.randomUUID(),code:'LOCAL0'};await rpc('witi_room','create',{player_name:session.name});await act('sync');};$('endLeave').onclick=leave;
$('settingsToggle').onclick=()=>$('settingsBody').classList.toggle('hidden');
$('saveSettings').onclick=()=>act('settings',{difficulty_choice:$('difficulty').value});
$('start').onclick=()=>act('start');$('again').onclick=()=>act('replay');$('endSettings').onclick=()=>act('lobby');
$('pass').onclick=()=>submit('','pass');
$('repeat').onclick=()=>{if(mine(state?.turn))announce(state.turn,'',activeBank()[state.questionId].q)};
$('micRetry').onclick=()=>{if(mine(state?.turn)){stopVoice();micAttempts=0;recognitionBlocked=false;listen(state.turn)}};
function showChoicesForTurn(){
  if(!state||!mine(state.turn))return;
  const q=activeBank()[state.questionId];
  if(!q)return;
  const box=$('choices');
  box.classList.add('hidden');
  box.replaceChildren(...(Array.isArray(q.options)?q.options:[]).map(o=>{
    const button=document.createElement('button');button.textContent=o;
    button.onclick=()=>submit(o,'choice');return button;
  }));
  $('modeToggle').textContent='VOICE MODE';
  $('choicesToggle').textContent='VOICE MODE';
  $('micRetry').classList.add('hidden');
  revealChoicesWhenReady();
}
function setChoiceMode(enabled){
  choiceMode=enabled;
  $('modeToggle').textContent=enabled?'VOICE MODE':'MULTIPLE CHOICE';
  $('choicesToggle').textContent=enabled?'VOICE MODE':'MULTIPLE CHOICE';
  if(!mine(state?.turn))return;
  if(enabled){
    closeRecognition(); // Keep quizmaster speech playing; only the microphone stops.
    showChoicesForTurn();
  }else{
    clearChoiceReveal();
    $('choices').classList.add('hidden');
    // Do not replay the question. Start listening immediately when speech has finished.
    if(quizmasterFinished){recognitionBlocked=false;closeRecognition();listen(state.turn)}
    else micStatus('QUIZMASTER SPEAKING — VOICE READY AFTER QUESTION');
  }
}
$('modeToggle').onclick=()=>setChoiceMode(!choiceMode);
$('choicesToggle').onclick=()=>setChoiceMode(!choiceMode);
$('showPlayers').onclick=()=>{playersExpanded=!playersExpanded;$('showPlayers').textContent=playersExpanded?'HIDE PLAYERS':'SHOW PLAYERS';$('playerBar').classList.toggle('hidden',!playersExpanded);$('gameMenu').open=false};
setInterval(()=>{if(session.code&&!document.hidden)act('sync')},1200);
setInterval(paintTurn,100);
// Ensure the practice countdown advances even if the browser throttles sync polling.
setInterval(()=>{if(practice&&state?.phase==='playing'&&practiceStartDeadline!=null&&performance.now()>=practiceStartDeadline&&!pending)void act('sync')},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session.code)act('sync')});
window.addEventListener('online',()=>{if(session.code)act('sync')});
WitiFX.init();screen('home');if(session.code)act('sync');
