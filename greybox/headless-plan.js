// Headless check of the 11 Dec plan: tipping, research, and the run to 2100. Plays many seeds with no action and with a
// strong plan; reports warming in 2050 and 2100, emissions, which elements tip and when, positive tipping points.
// Usage: node headless-plan.js ../half-a-degree/prototype/greybox.html [seeds]
const fs=require('fs');const html=fs.readFileSync(process.argv[2],'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
global.window={};eval(scripts[0]);const S=window.SIM;
scripts.slice(1).forEach((sc,i)=>{try{new Function(sc)}catch(e){console.log('syntax error in script',i+1,e.message)}});
const N=+(process.argv[3]||24);
function play(seed,plan){const st=S.newState(seed);let n=0,T50=null,E50=null;
 while(!st.over&&n<200){plan(st);if(st.pending)S.resolve(st,st.pending.opts[st.pending.opts.length-1][1]);while(st.tip.ask.length)S.tipRespond(st,st.tip.ask[0],'none');S.endYear(st);n++;if(st.year===2051){T50=st.T;E50=st.E}}
 return{st,T50,E50}}
const none=st=>{};
const good=st=>{if(st.year===2027){S.setRule(st,'meth',1);S.setRule(st,'price',1);['storage','steel','monitor'].forEach(t=>S.toggleFund(st,t))}
 if(st.year===2029)S.setRule(st,'eff',1);if(st.year===2031&&st.mandate>30)S.setRule(st,'price',2);
 // keep three labs busy on whatever is open
 const busy=S.TECHS.filter(T=>st.tech[T.id].funded).length;if(busy<st.labs){for(const T of S.TECHS){if(!st.tech[T.id].funded&&st.tech[T.id].stage<3&&!S.toggleFund(st,T.id))break}}
 const order=['methcap','protect','solar','wind','owind','grid','retire','heat','refor','mini','walls','steelp','geo','nuclear','fusionp','weathp','dacp'];
 for(let k=0;k<6*(st.year>2050?5:1);k++)for(const p of order){let best=null,sc=-1;S.HEX.forEach(h=>{if(S.canBuild(st,p,null,h.i))return;const f=S.fitOf(p,h.i,st)[0];if(f>sc){sc=f;best=h.i}});if(best!=null){S.build(st,p,null,best);break}}};
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length,f=x=>x==null?'—':x.toFixed(2);
for(const[name,plan]of[['no action',none],['strong plan',good]]){const R=[],tips={},pos={};
 for(let s=1;s<=N;s++){const r=play(s*7919,plan);R.push(r);Object.entries(r.st.tip.at).forEach(([k,y])=>{(tips[k]=tips[k]||[]).push(y)});Object.entries(r.st.pos).forEach(([k,y])=>{(pos[k]=pos[k]||[]).push(y)})}
 console.log(`== ${name} (${N} worlds): 2050 ${f(avg(R.map(r=>r.T50)))} °C, ${f(avg(R.map(r=>r.E50)))} Gt · 2100 ${f(avg(R.map(r=>r.st.T)))} °C (min ${f(Math.min(...R.map(r=>r.st.T)))} max ${f(Math.max(...R.map(r=>r.st.T)))}), ${f(avg(R.map(r=>r.st.E)))} Gt, sea level +${f(avg(R.map(r=>r.st.tip.sl)))} cm, food ${f(avg(R.map(r=>r.st.soc.food)))} income ${f(avg(R.map(r=>r.st.soc.income)))}, labs ${avg(R.map(r=>r.st.labs)).toFixed(1)}`);
 S.TIPEL.forEach(e=>{const y=(tips[e.id]||[]).sort((a,b)=>a-b);console.log(`  ${e.name.padEnd(26)} tipped in ${String(y.length).padStart(2)}/${N}${y.length?` · median ${y[Math.floor(y.length/2)]} · first ${y[0]}`:''}`)});
 console.log('  positive:',S.POSTIP.map(p=>`${p.id} ${(pos[p.id]||[]).length}/${N}${(pos[p.id]||[]).length?' ~'+(pos[p.id].sort()[Math.floor(pos[p.id].length/2)]):''}`).join(' · '));
 if(name==='strong plan'){const st=R[0].st;console.log('  techs (seed 1):',S.TECHS.map(T=>T.id+':'+st.tech[T.id].stage).join(' '),'| built',JSON.stringify(st.built))}}
