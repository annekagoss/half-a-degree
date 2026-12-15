// support check: four plans on the same seed, tracing support, locked rules and displaced workers
const fs=require('fs'),f=process.argv[2]||'prototype/greybox.html';
const sim=fs.readFileSync(f,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];const window={};eval(sim);const S=window.SIM;const TA=s=>{while(s.tip&&s.tip.ask.length)S.tipRespond(s,s.tip.ask[0],'none')};  // 11 Dec plan: tips ask for a response

const RUL=[['price',2],['coal',1],['eff',1],['meth',1],['air',1]];
function run(name,{build,fund,div,repair}){const st=S.newState(42);const trace=[];let locks=0,lockYears=0;
 while(!st.over&&st.year<=2050){RUL.forEach(([r,l])=>{if(!st.rules[r].lvl&&!(st.locked||{})[r])S.setRule(st,r,l)});if(fund)S.setRule(st,'fund',fund);if(div)S.setRule(st,'div',div);
  if(build)for(let k=0;k<5;k++){let best=null;S.HEX.forEach(h=>{if(!h.reg)return;S.PROJ.forEach(P=>{if(!P.cut&&!P.landCut&&!P.sink)return;if(S.canBuild(st,P.id,null,h.i))return;const{cost}=S.costOf(st,P,h.i),v=((P.cut||0)+(P.landCut||0)*S.hexMult(P.id,h.i)+(P.sink||0))/cost;if(!best||v>best.v)best={v,pid:P.id,i:h.i}})});if(!best)break;S.build(st,best.pid,null,best.i)}
  if(repair)Object.keys(st.dmg||{}).slice(0,3).forEach(i=>{if(!S.canBuild(st,'repair',null,+i))S.build(st,'repair',null,+i)});
  (TA(st),S.endYear(st));if(st.pending)S.resolve(st,st.pending.opts[0][1]);const L=Object.keys(st.locked||{}).length;lockYears+=L?1:0;
  const D=Object.values(st.disp).reduce((a,b)=>a+b,0);if((st.year-1)%3===0)trace.push(`${st.year-1}:${Math.round(st.mandate)}${L?'L'+L:''}/D${D.toFixed(1)}`)}
 console.log(name.padEnd(22),'2050',st.T.toFixed(2),'| years with a locked rule',lockYears,'|',trace.join(' '))}
run('rules only',{});
run('rules + fund $40bn',{fund:2});
run('rules + build',{build:1});
run('rules+build+fund+div',{build:1,fund:1,div:1,repair:1});
