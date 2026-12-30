// Headless check of CO₂ stores that fall short (30 Dec 2026): the spread of real storage shares, that forecasts don't
// know a plant's result before it opens, the worldwide limit on storage, and what a capture-only plan reaches.
// Usage: node greybox/headless-store.js prototype/greybox.html [worlds]
const fs=require('fs'),assert=require('assert');const html=fs.readFileSync(process.argv[2],'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
global.window={};eval(scripts[0]);const S=window.SIM,N=+(process.argv[3]||60);
scripts.slice(1).forEach((sc,i)=>new Function(sc));
function world(seed,mon){const st=S.newState(seed);st.tech.dac.stage=2;st.tech.ccsmon.stage=mon;st.money=1e5;st.year=2040;let n=0;
 for(const h of S.HEX){if(n>=8)break;if(!S.canBuild(st,'dacp',null,h.i)&&S.build(st,'dacp',null,h.i))n++}
 const plants=st.proj.filter(p=>p.id==='dacp');assert(plants.length===8&&plants.every(p=>p.st==null));
 const before=JSON.stringify(plants);S.forecast(st);assert.equal(JSON.stringify(plants),before,'a forecast changed the real plants');
 const evs=[];for(let k=0;k<6;k++){if(st.pending)S.resolve(st,st.pending.opts[0][1]);while(st.tip.ask.length)S.tipRespond(st,st.tip.ask[0],'none');evs.push(...(S.endYear(st)||[]))}
 assert(plants.every(p=>p.st>=0&&p.st<=1),'a plant opened without a result');
 assert.equal(evs.filter(e=>/CO₂ store for/.test(e)).length,8,'each plant reports once');return{st,plants,evs}}
for(const mon of[2,3]){const all=[];for(let s=1;s<=N;s++){const w=world(s*7919,mon);w.plants.forEach(p=>all.push([p.st]))}
 const c=f=>(100*all.filter(f).length/all.length).toFixed(0)+'%',avg=all.reduce((a,x)=>a+x[0],0)/all.length,f0=S.newState(1);f0.tech.ccsmon.stage=2;const exp=S.storeExp(f0);
 console.log(`monitoring stage ${mon}: ${all.length} plants · works ${c(x=>x[0]>=0.9)} · short ${c(x=>x[0]>0.2&&x[0]<0.9)} · fails ${c(x=>x[0]<=0.2)} · average share before monitoring ${avg.toFixed(3)} (plan counts on ${exp.toFixed(3)})`);
 assert(Math.abs(avg-exp)<0.05,'the plan is not honest on average')}
console.log(world(7919,2).evs.filter(e=>/CO₂ store for/.test(e)).join('\n'));let cum=0;for(let y=2027;y<=2100;y++)cum+=S.storeCap(y);console.log(`world storage limit: ${[2030,2050,2100].map(y=>y+' '+S.storeCap(y).toFixed(2)).join(', ')} Gt a year, ${Math.round(cum)} Gt in all to 2100`);
assert(cum<100&&S.storeCap(2030)<0.37,'storage outruns one new store a month');
// capture as the only plan: $400bn a year extra, four plants a turn wherever they are allowed, no cuts
let T=0,E=0,M=6;for(let q=1;q<=M;q++){const st=S.newState(q*7919);let n=0;while(!st.over&&n++<200){st.money+=400;['ccsmon','dac'].forEach(t=>{if(!st.tech[t].funded)S.toggleFund(st,t)});
 for(let j=0;j<4;j++)for(const h of S.HEX)if(!S.canBuild(st,'dacp',null,h.i)){S.build(st,'dacp',null,h.i);break}
 if(st.pending)S.resolve(st,st.pending.opts[0][1]);while(st.tip.ask.length)S.tipRespond(st,st.tip.ask[0],'none');S.endYear(st)}T+=st.T/M;E+=st.E/M}
console.log(`capture-only plan, 2100: ${T.toFixed(2)} °C, net ${E.toFixed(1)} Gt a year`);console.log('ok');
