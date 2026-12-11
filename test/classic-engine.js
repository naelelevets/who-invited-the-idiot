import {config} from '../config.js';
import {bank} from './bank.js?v=aliases12';
const $=id=>document.getElementById(id),SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let selectedDifficulty='mixed',teamName='',mistakeCount=0,nextRoastAt=4,lastRoast=-1;
let running=false,choiceMode=false,score=0,round=1,number=0,remaining=60,last=0,question=null,turn=0,locked=true,rec=null,utterance=null,voiceDone=false,recognitionGeneration=0,readyTimer=0,recognitionRetries=0,used=new Set(),speechTimer=0,feedbackTimer=0,shownAt=0,countdownTimer=0,starting=false,roundBreaking=false,roundCorrect=0,audioCtx=null;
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
const quizRoasts=[
"Are you lot actually trying?","I've seen more intelligence in a packet of crisps.",
"Have you considered appointing someone clever to the team?",
"Would you like easier questions? Perhaps colours and shapes?",
"I'm not angry. Just profoundly disappointed.",
"You're making the wrong answers look like a team sport.",
"Is this a quiz team or a support group for guessing?",
"Well, at least you're consistent. Consistently wrong.",
"Even the clock is embarrassed for you.",
"I've heard better answers from a broken toaster.",
"Have you tried knowing things? Just a thought.",
"The confidence is impressive. The accuracy, less so.",
"Perhaps ask the furniture. It might know.",
"Another triumph for the completely clueless.",
"You're really putting the idiot into Who Invited the Idiot.",
"I'd offer a hint, but I fear we'd be here all evening.",
"Your collective brain cell appears to be on holiday.",
"Well, that's another one for the spectacularly wrong collection.",
"Don't worry. Nobody expected much after the last few.",
"That answer was brave. Not correct, but brave.",
"Jesus Christ, you're absolutely bloody hopeless.",
"Bloody hell, has anyone here ever watched a quiz show?",
"At this point, guessing would be an improvement.",
"Is there a clever person hiding somewhere in the room?",
"You're making a compelling case for going back to school.",
"Good news: there's still plenty of room for improvement.",
"That was impressively rubbish. Carry on.",
"Did you all agree on being this hopeless?",
"Somewhere, a pub quiz is grateful you stayed home.",
"I'd say better luck next time, but let's be realistic."
];

const finalVerdictPools=[["Were you playing, or just shouting at the furniture?","I've seen more points on a blunt pencil.","That score is less a result and more a cry for help.","The scoreboard would like to remain anonymous.","Even a stopped clock gets two things right a day. You didn't.","Congratulations on discovering the bottom of the scoreboard.","Did you answer anything, or just admire the timer?","The only thing you mastered was running out of time.","I've seen potatoes show more promise in a quiz.","Your score has been reported missing. No one's looking.","A goldfish could have beaten that with a lucky guess.","Well, at least you managed to press Start.","I've seen better performances from a disconnected microphone.","That's not a score. That's a rounding error.","The questions were general knowledge, not classified secrets.","You'd have scored more by answering at random. Probably.","If ignorance were an Olympic sport, you'd still miss the podium.","I was going to congratulate you, but I couldn't find a reason."],["I've seen brighter performances from a broken lightbulb.","A few points! Did someone accidentally know something?","You got on the board. The board isn't thrilled.","That was less a quiz and more a series of unfortunate guesses.","The good news is you beat zero. Just.","You're making mediocrity look positively ambitious.","Not your finest hour. More like your finest twelve seconds.","The scoreboard has asked me to lower my expectations.","A small score, but an enormous amount of confidence.","You were within shouting distance of competence. Very loud shouting.","Did the clever one pop out for a cigarette?","I wouldn't put that result on the family Christmas card.","That was a heroic effort to avoid knowing things.","Your score's tiny, but your optimism is magnificent.","Somewhere there's a village missing its quiz champion. Not you.","The timer worked harder than your entire team.","You scraped together a few points like loose change.","A strong start to a career in getting things wrong."],["Not completely hopeless. Just impressively close.","You know a few things. Shame they weren't the questions.","A respectable score, if we're being extremely generous.","You've moved from disaster to mild inconvenience.","That was almost competent. Don't let it go to your head.","The occasional correct answer was a lovely surprise.","You clearly know something. We just can't tell what.","Well done. You've earned a cautious nod of approval.","You're halfway between genius and a confused pigeon.","Not bad for a team apparently sharing one brain cell.","The scoreboard is no longer actively embarrassed.","That performance had moments of actual intelligence.","You made progress! Mostly sideways, but progress.","There were flashes of brilliance. Very brief flashes.","A solid attempt, held together by luck and panic.","I'd say you're improving, but I haven't seen the evidence yet.","Your answers were a fascinating mixture of facts and nonsense.","At least the correct answers weren't all accidents. I hope."],["Not bad. Someone in the room clearly knows something.","A decent score! Who smuggled in the clever person?","That was surprisingly competent. I'm suspicious.","Well played. You may keep your quiz privileges.","You actually listened to some of the questions. Impressive.","Good effort. The scoreboard is cautiously impressed.","You've earned the right to look smug for about ten seconds.","Not shabby at all. Try not to ruin it next time.","I was ready with an insult, but you've made this awkward.","A solid performance from a surprisingly functional team.","You answered enough correctly to make me nervous.","Look at you, knowing things without adult supervision.","The room's average intelligence just went up a notch.","You did well. I may have underestimated you lot.","That score deserves a round of applause. A small one.","You've gone from chaos to credible competition.","Well, somebody clearly paid attention at school.","That was good. Annoyingly good, actually."],["Excellent work. You might actually be invited back.","Bloody hell, someone brought their brain today!","That score is dangerously close to showing off.","Outstanding! Are you sure you didn't swallow an encyclopaedia?","You've absolutely battered the scoreboard. Rude, frankly.","A magnificent performance. I'm running out of insults.","Well, look who thinks they're the cleverest in the room.","That was brilliant. Try to remain insufferable in moderation.","You made those questions look embarrassingly easy.","The scoreboard bows before your enormous brain.","That was a masterclass. I hate how impressed I am.","Your quiz rivals have requested a recount.","Excellent stuff. I'll have to find harder questions.","You've earned bragging rights until your next disaster.","What an absolute belter of a score.","You were on fire. Metaphorically, thankfully.","I was hoping to roast you, but you've ruined my evening.","A cracking result. Don't get too cocky."]];
function roastAfterMistake(){mistakeCount++;if(mistakeCount<nextRoastAt)return '';nextRoastAt+=4+Math.floor(Math.random()*3);let i=Math.floor(Math.random()*quizRoasts.length);if(i===lastRoast)i=(i+1)%quizRoasts.length;lastRoast=i;return quizRoasts[i]}
function verdictFor(score){const tier=score<=1?0:score<=3?1:score<=6?2:score<=10?3:4;const pool=finalVerdictPools[tier];return pool[Math.floor(Math.random()*pool.length)]}
function sayFeedback(text,done){if(!running||!quizmaster()||!window.speechSynthesis||!window.SpeechSynthesisUtterance){done();return}let settled=false;const complete=()=>{if(settled)return;settled=true;clearTimeout(speechTimer);utterance=null;done()};try{const u=new SpeechSynthesisUtterance(text);utterance=u;u.lang='en-GB';u.rate=1.12;const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()==='en-gb');if(voice)u.voice=voice;u.onend=complete;u.onerror=complete;speechTimer=setTimeout(()=>{if(utterance===u){speechSynthesis.cancel();complete()}},Math.max(2200,Math.min(9500,text.length*90)));speechSynthesis.speak(u)}catch{complete()}}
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
function advance(){if(!running)return;if(number>0&&number%6===0){beginRoundBreak();return}next()}
function answer(ok,method){
 if(!running||locked)return;
 locked=true;stopAll();
 if(ok){score++;roundCorrect++;remaining+=number%6===0?(method==='choice'?10:20):(method==='choice'?5:10);$('feedback').textContent='CORRECT! +'+(number%6===0?(method==='choice'?10:20):(method==='choice'?5:10))+' SECONDS'}
 else $('feedback').textContent=method==='pass'?'PASSED':'INCORRECT — '+question.answer;
 $('ownScore').textContent=score;renderClock();
 if(ok){feedbackTimer=setTimeout(advance,550)}else{const roast=roastAfterMistake();sayFeedback('The answer was '+question.answer+'.',()=>{if(!running)return;if(roast){$('feedback').textContent=roast;sayFeedback(roast,()=>{if(running)feedbackTimer=setTimeout(advance,180)})}else feedbackTimer=setTimeout(next,180)})}
}
function beep(kind){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioCtx=audioCtx||new AC();if(audioCtx.state==='suspended')audioCtx.resume();const now=audioCtx.currentTime;const note=(freq,at,duration)=>{const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(0.0001,now+at);gain.gain.exponentialRampToValueAtTime(0.10,now+at+0.012);gain.gain.exponentialRampToValueAtTime(0.0001,now+at+duration);osc.connect(gain);gain.connect(audioCtx.destination);osc.start(now+at);osc.stop(now+at+duration+0.02)};if(kind==='go'){note(760,0,0.12);note(1040,0.16,0.22)}else note(540,0,0.085)}catch(e){}}
function ledCountdownDigits(n){const seg={0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg'};const paths={a:'M12 6 H48 L42 12 H18 Z',b:'M51 8 L57 14 V47 L51 53 L45 47 V18 Z',c:'M51 58 L57 64 V97 L51 103 L45 97 V64 Z',d:'M12 99 H48 L42 105 H18 Z',e:'M9 58 L15 64 V97 L9 103 L3 97 V64 Z',f:'M9 8 L15 14 V47 L9 53 L3 47 V14 Z',g:'M12 52 H48 L42 58 H18 Z'};return String(n).padStart(2,'0').split('').map(d=>'<svg class="led-digit" viewBox="0 0 60 112" aria-hidden="true">'+Object.entries(paths).map(([k,p])=>'<path d="'+p+'" class="'+(seg[Number(d)].includes(k)?'led-on':'led-off')+'"/>').join('')+'</svg>').join('')}
function beginRoundBreak(){
 if(!running)return;
 roundBreaking=true;running=false;locked=true;stopAll();last=0;
 $('turnBody').classList.add('hidden');$('roundBreak').classList.remove('hidden');
 const completed=round,upcoming=round+1;
 $('roundBreakTitle').textContent='GET READY FOR ROUND '+upcoming;
 $('roundBreakInfo').textContent=roundCorrect+' / 6 correct · '+Math.ceil(remaining)+' seconds left';
 roundCorrect=0;
 runCountdown('roundBreakClock',()=>{roundBreaking=false;$('roundBreak').classList.add('hidden');$('turnBody').classList.remove('hidden');running=true;last=0;next();renderClock()});
}
function runCountdown(id,done){
 clearInterval(countdownTimer);
 const target=$(id),deadline=performance.now()+5000;let previous=-1;
 const tick=()=>{if(!starting&&!roundBreaking)return;const n=Math.max(0,Math.ceil((deadline-performance.now())/1000));if(n!==previous){previous=n;if(n>0){target.innerHTML=ledCountdownDigits(n);beep('tick')}else{clearInterval(countdownTimer);target.innerHTML='<span class="round-go">GO!</span>';beep('go');done()}}};
 tick();countdownTimer=setInterval(tick,75);
}
function frame(t){if(running){if(last)remaining-=Math.max(0,Math.min(1,(t-last)/1000));last=t;if(remaining<=0){remaining=0;finish()}renderClock()}requestAnimationFrame(frame)}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function finish(){
 running=false;starting=false;roundBreaking=false;locked=true;clearInterval(countdownTimer);stopAll();WitiFX.tick(0,false);
 $('game').classList.add('hidden');$('end').classList.remove('hidden');$('finalScore').textContent=score+' CORRECT ANSWERS';$('endVerdict').textContent=verdictFor(score);
 let scores=[];try{scores=JSON.parse(localStorage.getItem('witi-classic-rebuilt-scores-v2')||'[]')}catch{}
 scores.push({score,team:teamName,difficulty:selectedDifficulty,date:new Date().toLocaleDateString('en-GB')});scores.sort((a,b)=>b.score-a.score);scores=scores.slice(0,10);
 try{localStorage.setItem('witi-classic-rebuilt-scores-v2',JSON.stringify(scores))}catch{}
 $('bestScore').textContent='PERSONAL BEST: '+(scores[0]?.score||0)+' CORRECT';
 $('classicLeaderboard').innerHTML='<h3>ONLINE CLASSIC LEADERBOARD</h3><p class="muted">Loading scores…</p>';
 void publishScoreAndLoad();
}

const scoreApi=config.url+'/rest/v1/witi_classic_scores';
const scoreHeaders={'apikey':config.key,'Authorization':'Bearer '+config.key,'Content-Type':'application/json'};
async function loadOnlineScores(){
 const response=await fetch(scoreApi+'?select=team,difficulty,score&order=score.desc,created_at.asc&limit=10',{headers:scoreHeaders});
 if(!response.ok)throw Error('Leaderboard read failed ('+response.status+')');
 const scores=await response.json();
 $('classicLeaderboard').innerHTML='<h3>ONLINE CLASSIC LEADERBOARD</h3>'+(scores.length?scores.map((entry,i)=>'<div style="display:flex;justify-content:space-between;border-bottom:1px solid #333;padding:9px 12px"><span>'+(i+1)+'. '+escapeHtml(entry.team)+' <small style="color:#888">'+escapeHtml(entry.difficulty.toUpperCase())+'</small></span><strong>'+entry.score+' CORRECT</strong></div>').join(''):'<p class="muted">No scores yet — be the first!</p>');
}
async function publishScoreAndLoad(){
 try{
  const response=await fetch(scoreApi,{method:'POST',headers:{...scoreHeaders,'Prefer':'return=minimal'},body:JSON.stringify({team:teamName.slice(0,24),difficulty:selectedDifficulty,score})});
  if(!response.ok)throw Error('Score submission failed ('+response.status+')');
  await loadOnlineScores();
 }catch(error){$('classicLeaderboard').innerHTML='<h3>ONLINE CLASSIC LEADERBOARD</h3><p class="muted">Online leaderboard unavailable: '+escapeHtml(error.message)+'. Your score is saved on this device.</p>'}
}
async function shareGame(){
 const url=new URL('./index.html',location.href).href;
 const data={title:'Who Invited the Idiot?',text:'Fancy a round of Who Invited the Idiot?',url};
 try{if(navigator.share){await navigator.share(data);return}}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);document.querySelectorAll('[data-share-game]').forEach(b=>b.textContent='LINK COPIED!');setTimeout(()=>document.querySelectorAll('[data-share-game]').forEach(b=>b.textContent='SHARE GAME'),1800)}catch{prompt('Copy this link:',url)}
}
function start(){
 selectedDifficulty=$('classicDifficulty').value;
 teamName=$('classicTeam').value.trim()||'TEAM';
 $('gameDifficulty').textContent=teamName.toUpperCase()+' · '+selectedDifficulty.toUpperCase();
 $('classicSetup').classList.add('hidden');
 clearInterval(countdownTimer);stopAll();score=0;round=1;number=0;roundCorrect=0;roundBreaking=false;mistakeCount=0;nextRoastAt=4;lastRoast=-1;remaining=60;last=0;turn=0;used.clear();running=false;locked=true;starting=true;
 document.documentElement.style.setProperty('--led','#39ff14');document.documentElement.style.setProperty('--led-dim','#061409');document.documentElement.style.setProperty('--panel-glow','#39ff1466');$('gameMenu').open=false;
 $('end').classList.add('hidden');$('game').classList.remove('hidden');$('classicCountdown').classList.remove('hidden');$('roundBreak').classList.add('hidden');$('turnBody').classList.remove('hidden');
 const segments={0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg'};
 const paths={a:'M12 6 H48 L42 12 H18 Z',b:'M51 8 L57 14 V47 L51 53 L45 47 V18 Z',c:'M51 58 L57 64 V97 L51 103 L45 97 V64 Z',d:'M12 99 H48 L42 105 H18 Z',e:'M9 58 L15 64 V97 L9 103 L3 97 V64 Z',f:'M9 8 L15 14 V47 L9 53 L3 47 V14 Z',g:'M12 52 H48 L42 58 H18 Z'};
 const ledDigit=n=>'<svg class="led-digit" viewBox="0 0 60 112" aria-hidden="true">'+Object.entries(paths).map(([k,p])=>'<path d="'+p+'" class="'+(segments[n].includes(k)?'led-on':'led-off')+'"/>').join('')+'</svg>';
 const deadline=performance.now()+5000;
 const tick=()=>{
  if(!starting)return;
  const count=Math.max(0,Math.ceil((deadline-performance.now())/1000));
  if(count===0){clearInterval(countdownTimer);beep('go');starting=false;$('classicCountdown').classList.add('hidden');running=true;last=0;next();renderClock();return}
  const display=String(count).padStart(2,'0');
  if($('classicCountdown').dataset.number!==display){beep('tick');$('classicCountdown').dataset.number=display;$('classicCountdown').innerHTML='<div class="start-label">GET READY</div><div class="start-led">'+display.split('').map(ledDigit).join('')+'</div>'}
 };
 tick();countdownTimer=setInterval(tick,80);
}
$('modeToggle').onclick=()=>{choiceMode=!choiceMode;$('modeToggle').textContent=choiceMode?'VOICE MODE':'MULTIPLE CHOICE';if(choiceMode){stopRec();if(voiceDone){$('choices').classList.remove('hidden');status('MULTIPLE CHOICE — TAP AN ANSWER')}else status('QUIZMASTER SPEAKING — ANSWERS FOLLOW')}else{$('choices').classList.add('hidden');if(voiceDone)listen(turn);else status('QUIZMASTER SPEAKING — VOICE READY AFTER QUESTION')}};
$('pass').onclick=()=>answer(false,'pass');$('leaveGame').onclick=()=>{if(confirm('End this game?'))finish()};$('micRetry').onclick=()=>{stopRec();recognitionRetries=0;listen(turn)};$('again').onclick=()=>{$('end').classList.add('hidden');$('classicSetup').classList.remove('hidden')};$('home').onclick=()=>location.href='./index.html';
$('repeat').onclick=()=>{if(running&&!locked){stopRec();speak(turn)}};
$('choicesToggle').onclick=()=>{$('modeToggle').click()};
document.querySelectorAll('[data-share-game]').forEach(button=>button.onclick=shareGame);$('classicStart').onclick=start;requestAnimationFrame(frame);
