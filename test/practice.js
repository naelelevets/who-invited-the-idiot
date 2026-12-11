// Local-only simulated opponent. Never sends requests or writes leaderboard records.
let d, nextBot=0, bankIds=[], unused=[], round=1, answeredThisRound=0;
const normalize=x=>String(x??'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
function eligible(bank){
 const level=round<=2?'easy':round<=4?'medium':null;
 const all=Object.keys(bank).filter(k=>d.difficulty==='mixed'||bank[k].difficulty===d.difficulty).map(Number);
 if(d.difficulty!=='mixed'||!level)return all;
 const filtered=all.filter(k=>bank[k].difficulty===level);
 return filtered.length?filtered:all;
}
export function practiceRPC(kind,action,fields,bank){
 const now=Date.now();
 const player=(key,name,you)=>({key,name,you,host:you,connected:true,timeMs:60000,score:0,asked:0,out:false});
 if(kind==='witi_room'){d={code:'LOCAL0',host:true,phase:'lobby',difficulty:'mixed',turn:0,players:[player('local',fields.player_name,true),player('bot','Practice Bot',false)]};return structuredClone(d)}
 const pick=()=>{
   const eligibleIds=eligible(bank);
   const available=eligibleIds.filter(id=>!d.usedQuestions.includes(id));
   if(!available.length){d.usedQuestions=[];unused=eligibleIds.slice()}else unused=available;
   const id=unused[Math.floor(Math.random()*unused.length)]??eligibleIds[0]??0;
   d.questionId=id;d.usedQuestions.push(id);
 };
 const begin=(key)=>{
   d.activeKey=key;d.turn++;d.startedMs=null;
   d.players.find(p=>p.key===key).asked++;
   pick();nextBot=0;
 };
 const finish=(correct,method='voice')=>{const p=d.players.find(p=>p.key===d.activeKey);p.timeMs=Math.max(0,p.timeMs-(now-(d.startedMs??now)));if(correct&&p.timeMs>0){p.score++;p.timeMs+=(p.asked%6===0?20000:10000)*(method==='choice'?0.5:1)}if(p.timeMs<=0){p.out=true;d.phase='ended';d.winnerKey=d.players.find(x=>!x.out).key;return}answeredThisRound++;
  const alive=d.players.filter(x=>!x.out).length;
  if(answeredThisRound>=alive){round++;answeredThisRound=0}
  begin(p.you?'bot':'local')};
 if(action==='settings')d.difficulty=fields.difficulty_choice;
 if(action==='lobby')d.phase='lobby';
 if(action==='start'||action==='replay'){bankIds=Object.keys(bank).filter(k=>d.difficulty==='mixed'||bank[k].difficulty===d.difficulty).map(Number);if(!bankIds.length)bankIds=Object.keys(bank).map(Number);d.players=d.players.map(p=>player(p.key,p.name,p.you));d.phase='playing';d.gameStartsMs=now+5000;d.usedQuestions=[];round=1;answeredThisRound=0;begin('local')}
 if(d.phase==='playing'&&now>=d.gameStartsMs){if(d.startedMs!=null&&now-d.startedMs>=d.players.find(p=>p.key===d.activeKey).timeMs)finish(false);else if(d.activeKey==='bot'){
   if(d.startedMs==null){d.startedMs=now;nextBot=now+2500}
   if(now>=nextBot)finish(false)
  }else if(fields.turn===d.turn){if(action==='ready')d.startedMs??=now;if(action==='answer'||action==='pass'){const q=bank[d.questionId];finish(action==='answer'&&[q.answer,...(q.aliases||[])].some(x=>normalize(x)===normalize(fields.answer)),fields.method)}}}
 d.serverMs=now;return structuredClone(d);
}
