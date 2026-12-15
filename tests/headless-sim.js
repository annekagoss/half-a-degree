// Headless check of the prototype's simulation: plays five seeds with no action and with a strong plan,
// and syntax-checks the page's other scripts. Usage: node tests/headless-sim.js prototype/index.html
const fs=require('fs');const html=fs.readFileSync(process.argv[2],'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
global.window={};eval(scripts[0]);const S=window.SIM;const TA=s=>{while(s.tip&&s.tip.ask.length)S.tipRespond(s,s.tip.ask[0],'none')};  // 11 Dec plan: tips ask for a response

scripts.slice(1).forEach((sc,i)=>{try{new Function(sc)}catch(e){console.log("syntax error in script",i+1,e.message)}})
function play(seed,plan){const st=S.newState(seed);let n=0;
 while(!st.over&&st.year<=2050){plan(st);if(st.pending)S.resolve(st,st.pending.opts[0][1]);(TA(st),S.endYear(st));if(++n>40)break}
 return st}
const none=st=>{};
const good=st=>{if(st.year===2027){S.setRule(st,'meth',1);S.setRule(st,'price',1);['storage','steel','dac'].forEach(t=>S.toggleFund(st,t))}
 if(st.year===2029)S.setRule(st,'eff',1);
 if(st.year===2031&&st.mandate>30)S.setRule(st,'price',2);
 const order=[['methcap','petro'],['protect','rising'],['solar','petro'],['wind','north'],['grid','rising'],['solar','rising'],['wind','rising'],['retire','rising'],['grid','north'],['heat','north'],['refor','rising'],['mini','rising'],['steelp','rising'],['geo','north'],['nuclear','north'],['retire','north'],['grid','petro'],['dacp','petro'],['walls','rising']];
 for(let k=0;k<6;k++)for(const[p,r] of order){if(!S.canBuild(st,p,r)){S.build(st,p,r);break}}};
for(const seed of [1,2,3,42,999]){const g=S.ghostRun(seed),a=play(seed,none),b=play(seed,good);
 console.log(seed,'ghost T',g.T.toFixed(2),'E',g.E.toFixed(1),'| none T',a.T.toFixed(2),'| good T',b.T.toFixed(2),'E',b.E.toFixed(1),'mand',Math.round(b.mandate),'proj',b.proj.length,'money',Math.round(b.money),'cum',Math.round(b.cum))}
const b=play(42,good);console.log(b.log.filter(l=>l.e).slice(0,25).map(l=>l.y+' '+l.t).join('\n'));
console.log('rules',JSON.stringify(b.rules));console.log('tech',JSON.stringify(b.tech));
console.log(JSON.stringify(S.doughnut(b)));
const h=b.hist.map(x=>x.year+':'+x.T.toFixed(2)+'/'+x.E.toFixed(1)).join(' ');console.log(h);
