// co-op check: for each region the player could take, run the world with the player doing nothing and with a greedy
// player who builds only on its own land; report 2050 warming, AI builds and how long a forecast takes.
const fs=require('fs'),f=process.argv[2]||'prototype/greybox.html';
const sim=fs.readFileSync(f,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];const window={};eval(sim);const S=window.SIM;const TA=s=>{while(s.tip&&s.tip.ask.length)S.tipRespond(s,s.tip.ask[0],'none')};  // 11 Dec plan: tips ask for a response

const seed=+(process.argv[3]||7);
console.log('world',seed,JSON.stringify(Object.fromEntries(Object.entries(S.rollWorld(seed)).map(([k,a])=>[k,{budget:a.budget,commit:a.commit,arch:a.arch,fossil:+a.fossil.toFixed(2),expo:a.expo,share:+a.share.toFixed(2)}]))));
const solo=S.newState(seed);while(!solo.over&&solo.year<=2050)(TA(solo),S.endYear(solo))||(solo.pending&&S.resolve(solo,solo.pending.opts[0][1]));
console.log('solo no action',solo.T.toFixed(2));
for(const me of ['north','petro','rising']){
 for(const greedy of [false,true]){const st=S.setupCoop(S.newState(seed),me,seed);let t0=Date.now();const fc=S.forecast(st,null,8);const ms=Date.now()-t0;
  while(!st.over&&st.year<=2050){if(greedy){for(let k=0;k<6;k++){let best=null;S.HEX.forEach(h=>{if(h.reg!==me)return;S.PROJ.forEach(P=>{if(!P.cut&&!P.landCut&&!P.sink)return;if(S.canBuild(st,P.id,null,h.i))return;const{cost}=S.costOf(st,P,h.i),v=((P.cut||0)+(P.landCut||0)*S.hexMult(P.id,h.i)+(P.sink||0))/cost;if(!best||v>best.v)best={v,pid:P.id,i:h.i}})});if(!best)break;S.build(st,best.pid,null,best.i)}if(st.year===2027){S.setRule(st,'price',1);S.setRule(st,'coal',1)}}
   (TA(st),S.endYear(st));if(st.pending)S.resolve(st,st.pending.opts[0][1])}
  const ai=st.proj.filter(p=>p.ai),mine=st.proj.filter(p=>!p.ai);
  console.log(me.padEnd(7),greedy?'greedy   ':'no action','2050',st.T.toFixed(2),'| forecast',fc.T.toFixed(2),ms+'ms | AI builds',JSON.stringify(Object.fromEntries(['north','petro','rising'].map(r=>[r,ai.filter(p=>p.r===r).length]))),'| mine',mine.length,'| commit',JSON.stringify(Object.fromEntries(Object.entries(st.coop.reg).map(([k,a])=>[k,a.commit]))))}}
