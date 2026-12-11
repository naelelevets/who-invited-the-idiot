import {bank} from './bank.js?v=aliases12';
const $=id=>document.getElementById(id),SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let selectedDifficulty='mixed',teamName='';
let running=false,choiceMode=false,score=0,round=1,number=0,remaining=60,last=0,question=null,turn=0,locked=true,rec=null,utterance=null,voiceDone=false,recognitionGeneration=0,readyTimer=0,recognitionRetries=0,used=new Set(),speechTimer=0,feedbackTimer=0,shownAt=0,countdownTimer=0,starting=false;
const quizmaster=()=>localStorage.getItem('witi-quizmaster-enabled')!=='false';
const norm=x=>String(x||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const correct=(heard,q)=>{let h=norm(heard).replace(/^(the answer is|i think it is|it is|it's|its|a|an|the) /,'');return [q.answer,...(q.aliases||[])].some(a=>{let v=norm(a);return h===v||h==='the '+v||h==='a '+v||h==='an '+v})};
function status(t,on=false){$('micStatus').textContent=t;$('micStatus').classList.toggle('on',on)}
function stopRec(){recognitionGeneration++;clearTimeout(readyTimer);if(rec){const r=rec;rec=null;r.onstart=r.onresult=r.onerror=r.onend=null;try{r.abort()}catch{}}}
function stopVoice(){clearTimeout(speechTimer);if(utterance){utterance.onend=utterance.onerror=null;utterance=null}try{speechSynthesis.cancel()}catch{}}
function stopAll(){stopRec();stopVoice();clearTimeout(feedbackTimer)}
function listen(id){
 if(!running||locked||choiceMode||!voiceDone||id!==turn||rec)return;
 if(!SR){status('MICROPHONE UNAVAILABLE — USE MULTIPLE CHOICE');return}
 const generation=recognitionGeneration;
 try{
  const r=new SR();rec=r;r.lang='en-GB';r.continuous=false;r.interimResults=true;r.maxAlternatives=3;
  r.onstart=()=>{if(rec!==r||generation!==recognitionGeneration)return;status('🎙 LISTENING — SHOUT YOUR ANSWER!',true)};
  r.onresult=e=>{
   if(rec!==r||id!==turn||locked)return;
   const result=e.results[e.resultIndex];if(!result)return;
   const alternatives=Array.from(result).map(a=>a.transcript).filter(Boolean);
   $('heard').textContent=alternatives[0]?'Heard: '+alternatives[0]:'';
   if(alternatives.some(a=>correct(a,question))){answer(true,'voice');return}
   if(!result.isFinal)return;
   if(alternatives.some(a=>/^(pass|skip|next|don't know|i don't know)$/i.test(a.trim()))){answer(false,'pass');return}
   status('TRY AGAIN — LISTENING',true);
  };
  r.onerror=e=>{if(rec!==r)return;rec=null;if(['not-allowed','service-not-allowed'].includes(e.error)){status('MICROPHONE BLOCKED — ENABLE IN BROWSER');return}if(!choiceMode&&running&&!locked&&id===turn&&recognitionRetries++<8){readyTimer=setTimeout(()=>listen(id),300)}else status('MICROPHONE UNAVAILABLE — USE MULTIPLE CHOICE')};
  r.onend=()=>{if(rec!==r)return;rec=null;if(!choiceMode&&running&&!locked&&id===turn){readyTimer=setTimeout(()=>listen(id),180)}};
  r.start();
 }catch(e){rec=null;status('MICROPHONE FAILED — USE MULTIPLE CHOICE')}
}
function speak(id){
 stopVoice();voiceDone=false;
 const done=()=>{if(id!==turn||!running||locked)return;clearTimeout(speechTimer);voiceDone=true;utterance=null;if(choiceMode){readyTimer=setTimeout(()=>{if(choiceMode&&turn===id&&!locked){$('choices').classList.remove('hidden');status('MULTIPLE CHOICE — TAP AN ANSWER')}},quizmaster()?500:0)}else listen(id)};
 if(!quizmaster()||!window.speechSynthesis||!window.SpeechSynthesisUtterance){done();return}
 status('🔊 QUIZMASTER SPEAKING');
 try{const u=new SpeechSynthesisUtterance(question.q);utterance=u;u.lang='en-GB';u.rate=1.12;const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()==='en-gb');if(voice)u.voice=voice;u.onend=done;u.onerror=done;speechTimer=setTimeout(()=>{if(utterance===u){try{speechSynthesis.cancel()}catch{}done()}},Math.max(3500,Math.min(10500,question.q.length*95)));speechSynthesis.speak(u)}catch{done()}
}
function pick(){
 const slot=(number-1)%6,r=round;
 const plans={
 easy:r<=2?['easy','easy','easy','easy','easy','easy']:r<=6?['easy','easy','easy','easy','easy','medium']:['easy','easy','easy','easy','medium','easy'],
 medium:r<=2?['easy','easy','easy','easy','easy','medium']:r<=6?['easy','medium','easy','medium','easy','medium']:['medium','easy','medium','medium','easy','hard'],
 hard:r<=2?['easy','medium','easy','medium','easy','medium']:r<=6?['medium','easy','medium','hard','medium','easy']:['hard','medium','easy','hard','medium','easy'],
 mixed:r<=2?['easy','easy','easy','easy','easy','easy']:r<=4?['easy','easy','medium','easy','easy','medium']:r<=6?['easy','medium','easy','medium','easy','medium']:r<=10?['easy','medium','hard','easy','medium','medium']:['medium','hard','easy','medium','hard','easy']
 };
 const desired=plans[selectedDifficulty][slot];
 let ids=bank.map((_,i)=>i).filter(i=>!used.has(i));
 if(!ids.length){used.clear();ids=bank.map((_,i)=>i)}
 const weights=ids.map(i=>{const level=bank[i].difficulty||'medium';return level===desired?10:(desired==='hard'&&level==='medium'||desired==='medium'&&level==='easy')?0.12:0.025});
 let total=weights.reduce((a,b)=>a+b,0),draw=Math.random()*total;
 for(let j=0;j<ids.length;j++){draw-=weights[j];if(draw<=0){used.add(ids[j]);return bank[ids[j]]}}
 used.add(ids[ids.length-1]);return bank[ids[ids.length-1]];
}
function renderClock(){
 const seconds=Math.max(0,Math.ceil(remaining)),hue=seconds>40?'#39ff14':seconds>20?'#ffb000':'#ff2020';
 document.documentElement.style.setProperty('--led',hue);document.documentElement.style.setProperty('--led-dim',seconds>40?'#061409':seconds>20?'#251905':'#270606');
 const digit={0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg'};
 const paths={a:'M12 6 H48 L42 12 H18 Z',b:'M51 8 L57 14 V47 L51 53 L45 47 V18 Z',c:'M51 58 L57 64 V97 L51 103 L45 97 V64 Z',d:'M12 99 H48 L42 105 H18 Z',e:'M9 58 L15 64 V97 L9 103 L3 97 V64 Z',f:'M9 8 L15 14 V47 L9 53 L3 47 V14 Z',g:'M12 52 H48 L42 58 H18 Z'};
 const old=$('ledClock').dataset.value;if(old!==String(seconds)){ $('ledClock').dataset.value=String(seconds);$('ledClock').innerHTML=String(seconds).padStart(2,'0').split('').map(n=>'<svg class="led-digit" viewBox="0 0 60 112" aria-hidden="true">'+Object.entries(paths).map(([k,p])=>'<path d="'+p+'" class="'+(digit[n].includes(k)?'led-on':'led-off')+'"/>').join('')+'</svg>').join('')}
 $('fill').style.width=Math.min(100,remaining/60*100)+'%';
 WitiFX.tick(seconds,running&&seconds>0,'classic');
}
function next(){
 if(!running)return;
 turn++;locked=false;recognitionRetries=0;stopAll();number++;round=Math.ceil(number/6);question=pick();
 $('ownScore').textContent=score;$('ownRound').textContent=round;$('ownCount').textContent=((number-1)%6+1)+' / 6';
 $('bonus').classList.toggle('hidden',number%6!==0);
 $('question').textContent=question.q;$('heard').textContent='';$('feedback').textContent='';
 $('choices').replaceChildren(...question.options.map(o=>{let b=document.createElement('button');b.textContent=o;b.onclick=()=>answer(correct(o,question),'choice');return b}));
 $('choices').classList.add('hidden');$('modeToggle').textContent=choiceMode?'VOICE MODE':'MULTIPLE CHOICE';
 shownAt=performance.now();speak(turn);
}
function answer(ok,method){
 if(!running||locked)return;
 locked=true;stopAll();
 if(ok){score++;remaining+=number%6===0?(method==='choice'?10:20):(method==='choice'?5:10);$('feedback').textContent='CORRECT! +'+(number%6===0?(method==='choice'?10:20):(method==='choice'?5:10))+' SECONDS'}
 else $('feedback').textContent=method==='pass'?'PASSED':'INCORRECT — '+question.answer;
 $('ownScore').textContent=score;renderClock();
 feedbackTimer=setTimeout(next,550);
}
function frame(t){if(running){if(last)remaining-=Math.max(0,Math.min(1,(t-last)/1000));last=t;if(remaining<=0){remaining=0;finish()}renderClock()}requestAnimationFrame(frame)}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function finish(){
 running=false;starting=false;locked=true;clearInterval(countdownTimer);stopAll();WitiFX.tick(0,false);
 $('game').classList.add('hidden');$('end').classList.remove('hidden');$('finalScore').textContent=score+' CORRECT ANSWERS';
 let scores=[];try{scores=JSON.parse(localStorage.getItem('witi-classic-rebuilt-scores-v2')||'[]')}catch{}
 scores.push({score,team:teamName,difficulty:selectedDifficulty,date:new Date().toLocaleDateString('en-GB')});scores.sort((a,b)=>b.score-a.score);scores=scores.slice(0,10);
 try{localStorage.setItem('witi-classic-rebuilt-scores-v2',JSON.stringify(scores))}catch{}
 $('bestScore').textContent='PERSONAL BEST: '+(scores[0]?.score||0)+' CORRECT';
 $('classicLeaderboard').innerHTML='<h3>CLASSIC LEADERBOARD</h3>'+scores.map((entry,i)=>'<div style="display:flex;justify-content:space-between;border-bottom:1px solid #333;padding:9px 12px"><span>'+(i+1)+'. '+escapeHtml(entry.team||'TEST ENTRY')+' <small style="color:#888">'+escapeHtml((entry.difficulty||'').toUpperCase())+'</small></span><strong>'+entry.score+' CORRECT</strong></div>').join('');
}
function start(){
 selectedDifficulty=$('classicDifficulty').value;
 teamName=$('classicTeam').value.trim()||'TEAM';
 $('gameDifficulty').textContent=teamName.toUpperCase()+' · '+selectedDifficulty.toUpperCase();
 $('classicSetup').classList.add('hidden');
 clearInterval(countdownTimer);stopAll();score=0;round=1;number=0;remaining=60;last=0;turn=0;used.clear();running=false;locked=true;starting=true;
 document.documentElement.style.setProperty('--led','#39ff14');document.documentElement.style.setProperty('--led-dim','#061409');document.documentElement.style.setProperty('--panel-glow','#39ff1466');$('gameMenu').open=false;
 $('end').classList.add('hidden');$('game').classList.remove('hidden');$('classicCountdown').classList.remove('hidden');
 const segments={0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg'};
 const paths={a:'M12 6 H48 L42 12 H18 Z',b:'M51 8 L57 14 V47 L51 53 L45 47 V18 Z',c:'M51 58 L57 64 V97 L51 103 L45 97 V64 Z',d:'M12 99 H48 L42 105 H18 Z',e:'M9 58 L15 64 V97 L9 103 L3 97 V64 Z',f:'M9 8 L15 14 V47 L9 53 L3 47 V14 Z',g:'M12 52 H48 L42 58 H18 Z'};
 const ledDigit=n=>'<svg class="led-digit" viewBox="0 0 60 112" aria-hidden="true">'+Object.entries(paths).map(([k,p])=>'<path d="'+p+'" class="'+(segments[n].includes(k)?'led-on':'led-off')+'"/>').join('')+'</svg>';
 const deadline=performance.now()+5000;
 const tick=()=>{
  if(!starting)return;
  const count=Math.max(0,Math.ceil((deadline-performance.now())/1000));
  if(count===0){clearInterval(countdownTimer);starting=false;$('classicCountdown').classList.add('hidden');running=true;last=0;next();renderClock();return}
  const display=String(count).padStart(2,'0');
  if($('classicCountdown').dataset.number!==display){$('classicCountdown').dataset.number=display;$('classicCountdown').innerHTML='<div class="start-label">GET READY</div><div class="start-led">'+display.split('').map(ledDigit).join('')+'</div>'}
 };
 tick();countdownTimer=setInterval(tick,80);
}
$('modeToggle').onclick=()=>{choiceMode=!choiceMode;$('modeToggle').textContent=choiceMode?'VOICE MODE':'MULTIPLE CHOICE';if(choiceMode){stopRec();if(voiceDone){$('choices').classList.remove('hidden');status('MULTIPLE CHOICE — TAP AN ANSWER')}else status('QUIZMASTER SPEAKING — ANSWERS FOLLOW')}else{$('choices').classList.add('hidden');if(voiceDone)listen(turn);else status('QUIZMASTER SPEAKING — VOICE READY AFTER QUESTION')}};
$('pass').onclick=()=>answer(false,'pass');$('leaveGame').onclick=()=>{if(confirm('End this game?'))finish()};$('micRetry').onclick=()=>{stopRec();recognitionRetries=0;listen(turn)};$('again').onclick=()=>{$('end').classList.add('hidden');$('classicSetup').classList.remove('hidden')};$('home').onclick=()=>location.href='./index.html';
$('repeat').onclick=()=>{if(running&&!locked){stopRec();speak(turn)}};
$('choicesToggle').onclick=()=>{$('modeToggle').click()};
$('classicStart').onclick=start;requestAnimationFrame(frame);
