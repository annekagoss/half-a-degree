// Plays the grey-box sim with hex builds only: a greedy player that puts each project on the best free hex it can afford.
// Usage: node headless-hex.js ../half-a-degree/prototype/greybox.html
const fs=require('fs');const html=fs.readFileSync(process.argv[2],'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
global.window={};eval(scripts[0]);const S=window.SIM;const TA=s=>{while(s.tip&&s.tip.ask.length)S.tipRespond(s,s.tip.ask[0],'none')};  // 11 Dec plan: tips ask for a response

scripts.slice(1).forEach((sc,i)=>{try{new Function(sc)}catch(e){console.log('syntax error in script',i+1,e.message)}});
const order=['methcap','protect','solar','wind','owind','grid','retire','heat','refor','mini','walls','steelp','geo','nuclear','boreal','hydro','dacp'];
function bestHex(st,pid){let best=null,score=-1;
 S.HEX.forEach(h=>{if(S.canBuild(st,pid,null,h.i))return;const f=S.fitOf(pid,h.i)[0],mods=S.nbMods(st,pid,h.i),s=f*10+mods.filter(m=>!m.bad).length-mods.filter(m=>m.bad).length*2;if(s>score){score=s;best=h.i}});return best}
function play(seed,years,hex){const st=S.newState(seed);let n=0;
 while(!st.over&&n<years){
  if(st.year===2027){S.setRule(st,'meth',1);S.setRule(st,'price',1);['storage','steel','dac'].forEach(t=>S.toggleFund(st,t))}
  if(st.year===2029)S.setRule(st,'eff',1);
  if(hex)for(let k=0;k<6;k++)for(const p of order){const i=bestHex(st,p);if(i!=null){S.build(st,p,null,i);break}}
  if(st.pending)S.resolve(st,st.pending.opts[0][1]);(TA(st),S.endYear(st));n++}
 return st}
for(const seed of [1,2,3,42,999]){const a=play(seed,99,true),t=play(seed,10,true);
 const best=a.proj.filter(p=>p.m>1).length,byR={};a.proj.forEach(p=>byR[p.r]=(byR[p.r]||0)+1);
 const ev=a.log.filter(l=>l.e).map(l=>l.t),fires=ev.filter(t=>/Wildfire|spreads/.test(t)).length,floods=ev.filter(t=>/floods/.test(t)).length,held=ev.filter(t=>/hold back/.test(t)).length;
 console.log(seed,'2050 T',a.T.toFixed(2),'E',a.E.toFixed(1),'| hexes built',a.proj.length,'on best ground',best,JSON.stringify(byR),'| fires',fires,'floods',floods,'held',held,'| 2037 T',t.T.toFixed(2),'built',t.proj.length,'money',Math.round(a.money))}
const a=play(42,99,true);
const kinds={};a.proj.forEach(p=>{const k=p.id+'@'+S.HEX[p.h].g;kinds[k]=(kinds[k]||0)+1});console.log(JSON.stringify(kinds));
console.log(a.log.filter(l=>/Started/.test(l.t)).slice(0,12).map(l=>l.y+' '+l.t).join('\n'));
console.log(a.log.filter(l=>l.e).slice(0,30).map(l=>l.y+' '+l.t).join('\n'));
