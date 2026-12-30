{
const S=window.SIM,{CFG,REGIONS,RG,RULES,RU,TECHS,TC,STAGES,PROJ,PJ,HEX,GN}=S;
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>x.toFixed(1),f2=x=>x.toFixed(2),sgn=(v,d=2)=>(v>0?'+':v<0?'−':'±')+Math.abs(v).toFixed(d);
__OBST__
const OBST=obsT;
let BEST=[],G=null,TAB='board',SHEET=null,LAYER='anom',LENS='bio',SEL=null,HOV=null,PLACE=null,PSEC=null,TILE=null,TW=0,TECH='storage',FC={sig:'',plan:null,opt:{}},TT=0,NG={mode:'solo',me:'north',seed:0},REGLAB=[];

// ---------------------------------------------------------------- numbers the screens share
const STEP_T=[-0.5,0,0.5,1,1.5,2,2.5,3,4,5,6,8],STEP_C=['#597d90','#a1b9bf','#ebe2d0','#e0c59c','#d1a475','#c1845b','#ae664c','#964f42','#7e3c3b','#652c3a','#4b1f3d','#33173b','#1d1134'];
const stepCol=t=>{let k=0;while(k<STEP_T.length&&t>=STEP_T[k])k++;return STEP_C[k]};
function carbon(st){const B=[['1.5',CFG.cb0],['1.7',CFG.cb17],['2',CFG.cb20]];let k=B.findIndex(([,v])=>st.cum<v);if(k<0)k=2;return{k,lvl:B[k][0],left:B[k][1]-st.cum,all:B.map(([l,v])=>({l,left:v-st.cum}))}}
function supportNext(st){const parts=S.supportBase(st),d=parts.reduce((a,p)=>a+p[1],0),up=RULES.reduce((s,R)=>s+R.upkeep[st.rules[R.id].lvl],0);return{up,parts,d,next:clamp(st.mandate+d,0,100)}}
const lockedRules=st=>Object.keys(st.locked||{}).filter(k=>st.locked[k]);
const partsRows=parts=>parts.filter(p=>p[1]).map(([t,v])=>`<div><span>${esc(t)}</span><span class="${v>0?'green':'coral'}">${v>0?'+':'−'}${Math.abs(v)}</span></div>`).join('');
function nextInc(st){const sp=supportNext(st).next,k=S.coopShare(st);return{sp,contrib:Math.round(S.contrib(sp,st)*k),tax:S.taxRev(st),finance:Math.round(st.finance*k),pen:st.pen,rc:S.researchCost(st),fund:S.fundCost(st)}}
function moneyNext(st){const n=nextInc(st),k=S.turnLen(st);return Math.max(0,Math.min(CFG.bankCap*k,st.money)+k*(n.contrib+n.tax+n.finance-n.rc-n.fund-(st.rules.sai.lvl?20:0))-n.pen)}
const sigOf=st=>[st.year,st.proj.length,st.proj.map(p=>p.id+p.h).join(','),RULES.map(R=>st.rules[R.id].lvl).join(''),TECHS.map(T=>+st.tech[T.id].funded+''+st.tech[T.id].stage).join('')].join('|');
function cache(){const s=sigOf(G.st);if(FC.sig!==s)FC={sig:s,plan:null,opt:{}};return FC}
function plan(){const c=cache();if(!c.plan)c.plan=S.forecast(G.st,null,8,true);return c.plan}
function noAct(){const h=HZ();if(!G.na||G.na.hz!==h){const s0=S.newState(G.seed);if(G.coop)S.setupCoop(s0,G.coop,G.seed);G.na=S.forecast(s0,null,8,true,h)}return G.na}
function ruleFx(id,l){const c=cache(),k=id+':'+l;if(!c.opt[k]){const st=G.st;c.opt[k]=st.rules[id].lvl===l?plan():S.forecast(st,x=>{x.rules[id]={lvl:l,since:x.year}})}return c.opt[k]}
function slots(st){if(!G.coop){const used=st.proj.filter(p=>PJ[p.id].vre).length;return{used,tot:used+Math.max(0,S.slotsFree(st,null))}}let used=0,tot=0;REGIONS.forEach(R=>{const free=S.slotsFree(st,R.id),vre=st.proj.filter(p=>p.r===R.id&&PJ[p.id].vre).length;used+=vre;tot+=vre+Math.max(0,free)});return{used,tot}}
const hexLT=(h,T)=>h.k*T;

// ---------------------------------------------------------------- top bar
function topbar(){const st=G.st,c=carbon(st);$('yr').textContent=st.over?CFG.end:yrLab(st);$('yr').classList.toggle('long',!st.over&&S.turnLen(st)>1);$('endyear').textContent=st.over?'Game over':`End ${yrLab(st)}`;$('endyear').disabled=st.over;$('endyear').classList.toggle('pri',!!G.did.build||G.step==='end');
 const av=avoided(),bud=c.k===0?`<b>${Math.round(c.left)} Gt left</b>`:`<b class="coral">spent</b>`;
 $('stats').innerHTML=`<div class="stat"><div class="lab">Warming</div><b><span class="sw" style="background:${stepCol(st.T)}"></span>${f2(st.T)} °C</b></div>
 <div class="stat s5" title="Compared with the no-action world: warming and CO₂ avoided so far"><div class="lab">Avoided so far</div><b class="${(av&&av.dT>0.004)?'green':(av&&av.dT<-0.004)?'coral':''}">${avTxt(av)}</b></div><div class="stat s2"><div class="lab">1.5 °C budget</div>${bud}</div><div class="stat s3"><div class="lab">To spend</div><b>$${Math.round(st.money)}bn</b></div><div class="stat s4"><div class="lab">Public support</div><b>${Math.round(st.mandate)}${lockedRules(st).length?' <span class="coral" style="font-size:12px;font-weight:600">· rule locked</span>':''}</b></div>`;
 document.querySelectorAll('.views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===(TAB==='tile'?'board':TAB)));
 document.querySelectorAll('.steps button').forEach(b=>{b.classList.toggle('done',!!G.did[b.dataset.step]);b.classList.toggle('cur',G.step===b.dataset.step)});$('step0').hidden=!G.coop;modeChip()}

// ---------------------------------------------------------------- planet
let globe=null,gcan=null,lon0=-20,lastT=0;
function wedgePath(cx,cy,r0,r1,a0,a1){const p=(r,a)=>[cx+r*Math.sin(a),cy-r*Math.cos(a)],[x0,y0]=p(r1,a0),[x1,y1]=p(r1,a1),[x2,y2]=p(r0,a1),[x3,y3]=p(r0,a0),lg=a1-a0>Math.PI?1:0;
 return`M${x0.toFixed(1)} ${y0.toFixed(1)}A${r1} ${r1} 0 ${lg} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}A${r0} ${r0} 0 ${lg} 0 ${x3.toFixed(1)} ${y3.toFixed(1)}Z`}
// why a wedge moved this year, from what drives it in the sim: emissions and warming, the rules in force, the projects
// running. A plain sentence for the caption beside the loupe; "your" only when it was the player's doing.
function whyWedge(w,b,st){const r=whyWedge0(w,b,st),tn=S.TIPEL.filter(e=>e.id!=='coral'&&st.tip.at[e.id]!=null&&st.tip.at[e.id]>=b.year),hit={Biosphere:['amazon','boreal','amoc'],Freshwater:['glaciers','amazon','amoc'],Food:['amoc','glaciers','labrador','barents','sahel'],Health:['labrador','amoc','permafrost'],Climate:['permafrost','amazon','boreal'],Acidification:['permafrost','amazon','boreal']}[w.n]||[],e=tn.find(x=>hit.includes(x.id));
 if(e&&r[1])r[1]+=` And ${e.the} ${e.pl?'have':'has'} tipped.`;return r}
function whyWedge0(w,b,st){const run=id=>st.proj.filter(p=>p.id===id&&p.h!=null&&st.year-1>=p.done),on=id=>st.rules[id]&&st.rules[id].lvl>0,
 at=ps=>ps.length?` on ${S.hexName(HEX[ps[0].h])}${ps.length>1?` and ${ps.length-1} more`:''}`:'',better=w.d<0,dE=st.E-b.E,E=Math.round(st.E);
 const em=dE<-0.05?`, though your cuts took ${f1(-dE)} Gt off this year's emissions`:dE>0.05?` and emissions grew ${f1(dE)} Gt`:'';
 switch(w.n){
  case'Climate':return better?['Climate improved','Removals pulled more CO₂ out of the air than the world put in.']:['CO₂ kept building up',`The world still emits ${E} Gt a year${em}.`];
  case'Acidification':return better?['The oceans recovered a little','Less CO₂ in the air means less dissolving into the sea.']:['The oceans grew more acidic',`They soak up part of the ${E} Gt emitted each year${em}.`];
  case'Land':{const f=[...run('refor'),...run('boreal'),...run('protect')];return better?['Land improved',f.length?`Your ${run('refor').length?'reforestation':run('protect').length?'protected forest':'boreal planting'}${at(f)} took back cleared land.`:'Less land was cleared this year.']:['More land was cleared',`Farms and logging keep taking forest${f.length?', faster than your new forests grow back':'; new or protected forests would push back'}.`]}
  case'Biosphere':return better?['Nature recovered a little','More forest gave wildlife room back.']:['Nature lost more ground',`${st.T-b.T>0?'Warming':'Lost habitat'} pushed more species towards the edge.`];
  case'Freshwater':return better?['Water stress eased','Cooler years let rivers and soils recover.']:['Water stress grew',`Each tenth of a degree dries more rivers and soils; the world is at ${f2(st.T)} °C.`];
  case'N and P':return better?['Farm runoff fell',on('fert')?'Your fertiliser rules cut the nitrogen and phosphorus washing off farms.':'Alternative proteins need less fertilised land.']:['Farm runoff grew','More fertiliser washes into rivers and coasts every year'+(on('fert')?', though your rules slow it.':'; fertiliser rules would cut it.')];
  case'Novel entities':return better?['Fewer new pollutants',on('chem')?'Your chemical safety law is clearing out the worst plastics and chemicals.':'Fewer new chemicals were released.']:['New pollutants piled up','Plastics and untested chemicals keep accumulating'+(on('chem')?', though your safety law slows it.':'; a chemical safety law would cut them.')];
  case'Aerosols':return better?['Cleaner air','Your clean-air standards cut the smoke and haze.']:['More haze','Air standards were relaxed, so smoke and haze rose.'];
  case'Energy access':{const m=run('mini');return better?['More people have power',m.length?`Your mini-grids${at(m)} reached homes that had none.`:'More homes were connected.']:['Fewer people have power','Higher costs pushed some homes off the grid.']}
  case'Food':{const adj=on('fert')&&st.year-1-st.rules.fert.since<3;return better?['Harvests recovered','A kinder year for crops, and less damage from heat and drought.']:['Harvests fell',adj?'Farms are still adjusting to your fertiliser rules, and heat and drought cut yields.':`Heat, drought and damaged soils cut yields at ${f2(st.T)} °C.`]}
  case'Health':{const c=run('retire');return better?['People got healthier',c.length?`Closing coal${at(c)} cleared the air around cities.`:on('air')?'Your clean-air standards cut the smoke people breathe.':'Fewer people fell ill this year.']:['More people fell ill',`Heat waves and polluted water made more people sick${c.length||on('air')?', despite the cleaner air':''}.`]}
  case'Income':return better?['Incomes rose','More energy and steadier harvests let people earn more.']:['Incomes fell',st.crisis?'Hunger and illness are past crisis levels, so people can’t work.':'Climate damage and higher costs ate into earnings.'];
 }return[better?'Improved':'Got worse','']}
// Wedge scales. Each outer wedge has its own scale, from a little past the boundary at the start of its usual range to
// the worst a game reaches (no action in 2100), so small yearly changes show. Lengths compare a wedge with itself over
// time; the ×numbers compare boundaries. Past the scale's end the wedge stops at the edge with an arrow.
const OSC={Climate:[0.15,0.7],Acidification:[0,1.3],Aerosols:[0,0.5],Land:[0,0.65],Biosphere:[0.5,1.7],Freshwater:[0.3,0.85],'N and P':[0.3,1.5],'Novel entities':[1,2.5],Ozone:[0,0.5]},OMAX=170;
function olen(v,n){if(!(v>0))return 0;const[lo,hi]=OSC[n]||[0,1];return v<lo?14*v/lo:14+(OMAX-14)*(v-lo)/(hi-lo)}
// Inner wedges fill a container whose rim (dashed amber) is the crisis level: the share of people short of food,
// health, energy or income at which the game's crisis rules start (sim CFG). Past the rim the wedge turns red.
const IDEP=82,ICRI={'Energy access':S.CFG.energyCrisis,Food:S.CFG.foodCrisis,Health:S.CFG.healthCrisis,Income:S.CFG.incomeCrisis};
function ilen(v,n){return Math.min(IDEP+30,Math.max(0,v)/ICRI[n]*IDEP)}
const arcPath=(cx,cy,r,a0,a1)=>`M${(cx+r*Math.sin(a0)).toFixed(2)} ${(cy-r*Math.cos(a0)).toFixed(2)}A${r} ${r} 0 0 1 ${(cx+r*Math.sin(a1)).toFixed(2)} ${(cy-r*Math.cos(a1)).toFixed(2)}`;
// the change since last turn, as a bright band at the wedge's tip, at least 7 units thick so even a small step shows
function chBand(C,base,sg,l0,l1,a0,a1,worse){let a=Math.min(l0,l1),b=Math.max(l0,l1);if(b-a<7){const m=(a+b)/2;a=Math.max(0,m-3.5);b=a+7}
 const r0=sg>0?base+a:base-b,r1=sg>0?base+b:base-a;return`<path d="${wedgePath(C,C,r0,r1,a0+.012,a1-.012)}" fill="${worse?'#ffd9c2':'#cdf2b5'}"/>`}
function donut(){const st=G.st,Dn=S.doughnut(st),N=noAct().D,Db=REV?REV.before.D:null,C=500,R1=268,R2=330;let s=`<circle cx="${C}" cy="${C}" r="${(R1+R2)/2}" fill="none" stroke="#5f8a4e" stroke-width="${R2-R1}"/>`;
 const lab=(a,r,n,v,cls)=>{const x=C+r*Math.sin(a),y=C-r*Math.cos(a),anc=Math.abs(Math.sin(a))<0.25?'middle':Math.sin(a)>0?'start':'end';return`<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" text-anchor="${anc}">${esc(n.toUpperCase())}</text><text class="${cls}" x="${x.toFixed(0)}" y="${(y+24).toFixed(0)}" text-anchor="${anc}">${v}</text>`};
 const OL=(v,i)=>olen(v,Dn.outer[i][0]),IL=(v,i)=>ilen(v,Dn.inner[i][0]),no=Dn.outer.length,da=2*Math.PI/no,ni=Dn.inner.length,di=2*Math.PI/ni,w=tourAt();
 Dn.outer.forEach(([n,vn],i)=>{const a0=i*da+0.03,a1=(i+1)*da-0.03,am=(a0+a1)/2,vb=Db?Db.outer[i][1]:vn,dd=vn-vb,ch=!!Db&&Math.abs(dd)>0.004,kw=ch?tourK('o',i):1,v=vb+dd*kw,len=OL(v,i),nv=OL(N.outer[i][1],i),ol=ch?OL(vb,i):0;
  if(len>0)s+=`<path d="${wedgePath(C,C,R2+4,R2+4+Math.min(len,OMAX),a0,a1)}" fill="#c05f3f"/>`;
  if(len>OMAX)s+=`<path d="M${(C+(R2+4+OMAX+4)*Math.sin(am-.05)).toFixed(1)} ${(C-(R2+4+OMAX+4)*Math.cos(am-.05)).toFixed(1)}L${(C+(R2+4+OMAX+16)*Math.sin(am)).toFixed(1)} ${(C-(R2+4+OMAX+16)*Math.cos(am)).toFixed(1)}L${(C+(R2+4+OMAX+4)*Math.sin(am+.05)).toFixed(1)} ${(C-(R2+4+OMAX+4)*Math.cos(am+.05)).toFixed(1)}" fill="#c05f3f"/>`;
  if(ch)s+=chBand(C,R2+4,1,ol,len,a0,a1,dd>0);
  if(nv>0)s+=`<path d="${wedgePath(C,C,R2+4,R2+4+nv,a0,a1)}" fill="none" stroke="#efe7da" stroke-opacity=".45" stroke-width="2" stroke-dasharray="3 6"/>`;
  if(ch&&ol>0)s+=`<path d="${wedgePath(C,C,R2+4,R2+4+ol,a0,a1)}" fill="none" stroke="#efe7da" stroke-opacity=".9" stroke-width="2.5"/>`;
  if(w&&w.ring==='o'&&w.i===i)s+=`<path d="${wedgePath(C,C,R2+4,R2+4+Math.max(Math.min(len,OMAX),6),a0,a1)}" fill="none" stroke="#fff3dc" stroke-width="3"/>`;
  const dl=ch?`<tspan class="dl ${dd>0?'bad':'good'}" style="opacity:${clamp((kw-.6)/.4,0,1).toFixed(2)}"> ${dd>0?'▲':'▼'}${Math.abs(dd).toFixed(2).replace(/^0/,'')}</tspan>`:'';
  s+=lab(am,R2+28+Math.min(OMAX+14,Math.max(len,nv,ol)),n,(v>0?'×'+(1+v).toFixed(2):'safe')+dl,v>0?'v':'v" style="fill:#86b06f')});
 Dn.inner.forEach(([n,vn],i)=>{const a0=i*di+0.06,a1=(i+1)*di-0.06,am=(a0+a1)/2,vb=Db?Db.inner[i][1]:vn,d2=vn-vb,pts=Math.round(Math.abs(d2)*100),ch=!!Db&&Math.abs(d2)>0.002,kw=ch?tourK('i',i):1,v=vb+d2*kw,len=IL(v,i),nv=IL(N.inner[i][1],i),oli=ch?IL(vb,i):0,cr=ICRI[n];
  s+=`<path d="${wedgePath(C,C,R1-4-IDEP,R1-4,a0,a1)}" fill="#3f7f9c" fill-opacity=".1" stroke="#9cc6d8" stroke-opacity=".45" stroke-width="1.5"/>`;
  s+=`<path d="${wedgePath(C,C,R1-4-Math.min(len,IDEP),R1-4,a0,a1)}" fill="#3f7f9c"/>`;if(len>IDEP)s+=`<path d="${wedgePath(C,C,R1-4-len,R1-4-IDEP,a0,a1)}" fill="#c0432f"/>`;
  s+=`<path d="${arcPath(C,C,R1-4-IDEP,a0,a1)}" fill="none" stroke="#e0a03c" stroke-width="2.5" stroke-dasharray="7 5"/>`;
  if(ch)s+=chBand(C,R1-4,-1,oli,len,a0,a1,d2>0);
  if(ch&&oli>0)s+=`<path d="${wedgePath(C,C,R1-4-oli,R1-4,a0,a1)}" fill="none" stroke="#efe7da" stroke-opacity=".9" stroke-width="2.5"/>`;if(nv>len)s+=`<path d="${wedgePath(C,C,R1-4-nv,R1-4,a0,a1)}" fill="none" stroke="#efe7da" stroke-opacity=".4" stroke-width="2" stroke-dasharray="3 6"/>`;
  if(w&&w.ring==='i'&&w.i===i)s+=`<path d="${wedgePath(C,C,R1-4-Math.max(len,6),R1-4,a0,a1)}" fill="none" stroke="#fff3dc" stroke-width="3"/>`;
  const x=C+(R1+(R2-R1)/2)*Math.sin(am),y=C-(R1+(R2-R1)/2)*Math.cos(am);s+=`<text x="${x.toFixed(0)}" y="${(y-4).toFixed(0)}" text-anchor="middle" style="font-size:18px">${n.toUpperCase()}</text><text class="v vi${v>cr?' cri':''}" x="${x.toFixed(0)}" y="${(y+20).toFixed(0)}" text-anchor="middle" style="font-size:19px">${Math.round((1-v)*100)}%${ch?`<tspan class="dl ${d2>0?'bad':'good'}" style="opacity:${clamp((kw-.6)/.4,0,1).toFixed(2)}"> ${d2>0?'▼':'▲'}${pts||'<1'}</tspan>`:''}<tspan class="crl" x="${x.toFixed(0)}" dy="20">crisis below ${Math.round((1-cr)*100)}%</tspan></text>`});
 // the loupe: zooms onto the edge of the wedge being updated, magnified enough that this year's change shows (zoom shown)
 if(w){const out=w.ring==='o',a0=out?w.i*da+.03:w.i*di+.06,a1=out?(w.i+1)*da-.03:(w.i+1)*di-.06,am=(a0+a1)/2,L=v=>out?OL(v,w.i):IL(v,w.i),kw=tourK(w.ring,w.i),vc=w.vb+(w.vn-w.vb)*kw,
   lb=L(w.vb),ln=L(w.vn),lc=L(vc),base=out?R2+4:R1-4,sg=out?1:-1,rB=base+sg*lb,rC=base+sg*lc,rF=base+sg*(lb+ln)/2,ux=Math.sin(am),uy=-Math.cos(am),
   Fx=C+rF*ux,Fy=C+rF*uy,M=clamp(46/Math.max(.05,Math.abs(ln-lb)),3,80),RL=124,al=clamp(Math.min(w.u/.12,(1-w.u)/.12),0,1),col=w.d>0?'#d9734f':'#86b06f',
   sp=r=>[Fx+(r-rF)*M*ux,Fy+(r-rF)*M*uy],[bx,by]=sp(rB),[ex,ey]=sp(rC),arc=r=>`M${(C+r*Math.sin(a0)).toFixed(2)} ${(C-r*Math.cos(a0)).toFixed(2)}A${r} ${r} 0 0 1 ${(C+r*Math.sin(a1)).toFixed(2)} ${(C-r*Math.cos(a1)).toFixed(2)}`,
   val=v=>out?(v>0?'×'+(1+v).toFixed(3):'safe'):((1-v)*100).toFixed(1)+'%',dx=ex-bx,dy=ey-by,dl=Math.hypot(dx,dy);
  let arw='';if(dl>6){const nx=dx/dl,ny=dy/dl;arw=`<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(ex-nx*9).toFixed(1)}" y2="${(ey-ny*9).toFixed(1)}" stroke="${col}" stroke-width="4"/><path d="M${ex.toFixed(1)} ${ey.toFixed(1)}L${(ex-nx*14-ny*8).toFixed(1)} ${(ey-ny*14+nx*8).toFixed(1)}L${(ex-nx*14+ny*8).toFixed(1)} ${(ey-ny*14-nx*8).toFixed(1)}z" fill="${col}"/>`}
  s+=`<g opacity="${al.toFixed(2)}" style="pointer-events:none"><defs><clipPath id="loupe"><circle cx="${Fx.toFixed(1)}" cy="${Fy.toFixed(1)}" r="${RL}"/></clipPath></defs>
   <circle cx="${Fx.toFixed(1)}" cy="${Fy.toFixed(1)}" r="${RL+12}" fill="#000" fill-opacity=".5"/><circle cx="${Fx.toFixed(1)}" cy="${Fy.toFixed(1)}" r="${RL}" fill="#14110e"/>
   <g clip-path="url(#loupe)"><g transform="translate(${Fx.toFixed(2)} ${Fy.toFixed(2)}) scale(${M.toFixed(2)}) translate(${(-Fx).toFixed(2)} ${(-Fy).toFixed(2)})">
    <circle cx="${C}" cy="${C}" r="${(R1+R2)/2}" fill="none" stroke="#5f8a4e" stroke-width="${R2-R1}"/>
    <path d="${out?wedgePath(C,C,R2+4,R2+4+lc,a0,a1):wedgePath(C,C,R1-4-lc,R1-4,a0,a1)}" fill="${out?'#c05f3f':'#3f7f9c'}"/>
    <path d="${arc(rB)}" fill="none" stroke="#efe7da" stroke-width="2.5" vector-effect="non-scaling-stroke"/></g>${arw}
    <rect x="${(Fx-RL).toFixed(1)}" y="${(Fy-RL).toFixed(1)}" width="${2*RL}" height="48" fill="#14110e" fill-opacity=".9"/><rect x="${(Fx-RL).toFixed(1)}" y="${(Fy+RL-74).toFixed(1)}" width="${2*RL}" height="74" fill="#14110e" fill-opacity=".9"/></g>
   <circle cx="${Fx.toFixed(1)}" cy="${Fy.toFixed(1)}" r="${RL}" fill="none" stroke="#efe7da" stroke-width="3"/>
   <text x="${Fx.toFixed(1)}" y="${(Fy-RL+33).toFixed(1)}" text-anchor="middle" class="lpn">${esc(w.n.toUpperCase())}</text>
   <text x="${Fx.toFixed(1)}" y="${(Fy+RL-44).toFixed(1)}" text-anchor="middle" class="lpv">${val(w.vb)} → <tspan style="fill:${col}">${val(w.vn)}</tspan></text>
   <text x="${Fx.toFixed(1)}" y="${(Fy+RL-20).toFixed(1)}" text-anchor="middle" class="lpz">zoom ×${Math.round(M)} · line: last year</text></g>`}

 const cap=$('lcap');if(cap){if(!w){cap.style.opacity=0;cap.style.visibility='hidden'}else{const out=w.ring==='o',a=((w.i+.5)/(out?no:ni))*2*Math.PI,lb=(out?OL:IL)(w.vb,w.i),ln=(out?OL:IL)(w.vn,w.i),r=(out?R2+4:R1-4)+(out?1:-1)*(lb+ln)/2,
  x=C+r*Math.sin(a),y=C-r*Math.cos(a),below=y<C,al=clamp(Math.min(w.u/.12,(1-w.u)/.12),0,1),k=REV.t0+':'+w.ring+w.i;
  if(cap.dataset.k!==k){const[h,t]=whyWedge(w,REV.before,st),last=w.j===w.of-1;cap.innerHTML=`<b class="${w.d>0?'bad':'good'}">${esc(h)}</b>${esc(t)}<span class="lnav"><span class="lof">${w.j+1} of ${w.of}</span>${last?'':'<button class="lsk" data-tour="skip">Skip</button>'}<button class="lnx" data-tour="next" title="Next (N or Space)">${last?'Done':'Next →'}</button></span>`;cap.dataset.k=k}
  cap.style.left=clamp((x+80)/1160*100,22,78)+'%';const put=(dn,dy)=>{cap.style.top=((y+(dn?142:-142)+80)/1160*100)+'%';cap.style.transform=`translate(-50%,${dn?'0':'-100%'})${dy?` translateY(${-dy}px)`:''}`};put(below,0);
  // the caption holds until Next, so it must stay on screen and never sit under the review card or the top bar (that
  // would bury the button): try both sides of the loupe, take the one that needs the least nudging, then nudge it clear
  const rvc=$('fp-rv'),tb=$('top'),need=()=>{const c=cap.getBoundingClientRect(),lo=(tb?tb.getBoundingClientRect().bottom:0)+8;let hi=innerHeight-8;
   if(rvc&&!rvc.hidden){const r=rvc.getBoundingClientRect();if(c.right>r.left&&c.left<r.right)hi=Math.min(hi,r.top-8)}return c.bottom>hi?Math.min(c.bottom-hi,c.top-lo):c.top<lo?c.top-lo:0};
  let o=need();if(o){put(!below,0);const o2=need();if(Math.abs(o2)<Math.abs(o))put(!below,o2);else put(below,o)}
  cap.style.opacity=al;cap.style.visibility='visible'}}
 $('dsvg').innerHTML=s}
function drawGlobe(){if(!globe||!G)return;const ctx=gcan.getContext('2d'),om=LAYER==='anom'&&OBSDEC<GFX.decades.length;if(om)GFX.setDecade(OBSDEC);globe.render(ctx,0,0,lon0,om?'obs':LAYER,G.st.T,null,{lon:lon0-40,dec:0});$('globe').getContext('2d').drawImage(gcan,0,0);if(!om)hazeGlobe();drawPins()}
function stripes(){const s=$('stripes');if(!s)return;const W=s.clientWidth||300,H=34;s.width=W;s.height=H;const c=s.getContext('2d'),ys=[...OBST.map((v,i)=>({y:obsT0+i,T:v})).filter(x=>x.y<CFG.start),...G.st.hist.map(h=>({y:h.year,T:h.T}))],n=ys.length;
 ys.forEach((d,i)=>{c.fillStyle=stepCol(d.T);c.fillRect(Math.floor(i/n*W),0,Math.ceil(W/n)+1,H)})}
function planet(){const st=G.st,p=plan(),na=noAct(),c=carbon(st),D=S.doughnut(st),over=D.outer.filter(([,v])=>v>0).length,short=D.inner.filter(([,v])=>v>0.02).length;
 const last=st.hist[st.hist.length-1],you=r=>G.coop===r?' (you)':'',src=!G.coop?[['Fossil fuels',last.north+last.petro+last.rising+last.rest,'#9a7046'],['Land',Math.max(0,last.land),'#7f9a62']]:[['Rich North'+you('north'),last.north,BREG.north],['Petro Bloc'+you('petro'),last.petro,BREG.petro],['Rising Giant'+you('rising'),last.rising,BREG.rising],['Rest of world',last.rest,'#6d655c'],['Land',Math.max(0,last.land),'#7f9a62']],tot=src.reduce((a,x)=>a+x[1],0),g=slots(st);
 const funded=TECHS.filter(T=>st.tech[T.id].funded),near=TECHS.filter(T=>st.tech[T.id].stage===2&&st.tech[T.id].funded);
 const bud=c.all.map(b=>b.left>0?`${Math.round(b.left)} Gt for ${b.l} °C`:`${b.l} °C is spent`);
 $('pl-l').innerHTML=`<div class="ins" style="border-top:0;padding-top:0">${trendHead('Warming')}<div class="big">${REV?cnt(REV.before.T,st.T,2):f2(st.T)} °C <small style="font-size:15px;font-weight:500">above 1850–1900</small></div>${REV?dchip(st.T-REV.before.T,2,' °C'):''}${trendSvg('T')}${trendLeg('T',p.T,na.T)}</div>
  <div class="ins"><div id="tiphead">${tipHead()}</div>${tipSvg()}${tipLeg()}</div>
  <div class="ins">${posPanel()}</div>
  <div class="ins"><div class="lab">The map · warming since 1850–1900</div><div class="ramp">${STEP_C.map(c=>`<i style="background:${c}"></i>`).join('')}</div><div class="rampl">${['−0.5','0','0.5','1','1.5','2','2.5','3','4','5','6','8 °C'].map(x=>`<span>${x}</span>`).join('')}</div></div>
  <div class="ins"><div class="lab">Carbon budget left</div><div class="big">${c.left>0?Math.round(c.left)+' Gt':'none'}</div><p>for ${c.lvl} °C · ${bud.filter((_,i)=>i!==c.k).join(' · ')}</p><button class="glink" data-view="budget" style="margin-top:6px">Open the budget view (C) →</button></div>
  <div class="ins"><div class="lab">Warming stripes</div><canvas id="stripes"></canvas><div class="row2"><span>1880</span><span>GISTEMP to 2025 · ${st.year}</span></div></div>
  <div class="ins"><div class="lab">The doughnut</div><div class="big coral">${over} of 9</div><p>planetary boundaries overshot · ${short} of 4 social needs short</p></div>`;
 $('pl-r').innerHTML=`<div class="ins" style="border-top:0;padding-top:0">${trendHead('Emissions')}<div class="big">${REV?cnt(REV.before.E,st.E,0):Math.round(st.E)} Gt <small style="font-size:15px;font-weight:500">CO₂ a year</small></div>${REV?dchip(st.E-REV.before.E,1,' Gt'):''}${trendSvg('E')}${trendLeg('E',p.E50,na.E50)}</div>
  <div class="ins"><div class="lab">Emissions by source</div><div class="ebar">${src.map(([n,v,c])=>`<i style="flex:${Math.max(0.001,v)};background:${c}" title="${n} ${f1(v)} Gt"></i>`).join('')}</div><div class="eleg">${src.map(([n,v,c])=>`<span><i style="background:${c}"></i>${n} ${Math.round(v)}</span>`).join('')}</div><p>${tot-st.E>0.05?`Net of ${f1(tot-st.E)} Gt taken back by forests and capture`:'Nothing taken back yet by forests or capture'}</p></div>
  <div class="ins"><div class="lab">CO₂ in the air</div><div class="big">${Math.round(st.ppm)} ppm</div><p>350 ppm is the climate boundary</p></div>
  <div class="ins"><div class="lab">Power grids</div><div class="big">${g.used} of ${g.tot}</div><p>grid slots in use for wind and solar</p></div>
  <div class="ins"><div class="lab">Technology</div><div class="big">${funded.length} of ${st.labs} labs busy</div><p>${near.length?`${near.length} near mature: ${near.map(T=>T.name.toLowerCase()).join(', ')}`:`${TECHS.filter(T=>st.tech[T.id].stage>=3).length} mature`}</p></div>`;
 decLabel();donut();drawGlobe();stripes();['T','E'].forEach(trendBind);trendAnim();rvCard()}

// ---------------------------------------------------------------- planet: warming and emissions over time
// One chart each (never two scales on one chart). A game point for year Y is the world at the end of Y−1, so it is drawn at Y−1:
// the start sits on 2026, where the observations stop, and the last point on 2050, matching the "in 2050" numbers.
let TREND=2000;
const OBS={T:OBST.map((v,i)=>({x:obsT0+i,v})),E:obsE.map((v,i)=>({x:1950+i,v}))},TRW=282,TRH=124,TRM={l:30,r:10,t:8,b:18},TRU={T:' °C',E:' Gt'};
function trendData(key){const st=G.st,g=p=>({x:p.year-1,v:p[key]}),me=st.hist.map(g),now=me[me.length-1],s0=me[0];
 const obs=OBS[key].filter(p=>p.x>=TREND&&p.x<s0.x);
 return{obs,me,now,old:REV&&REV.before.pl.length?[{x:REV.before.year-1,v:REV.before[key]},...REV.before.pl.map(p=>({x:p.x,v:p[key]}))].filter(p=>p.x<=CFG.end):[],pl:st.over?[]:[now,...(plan().traj||[]).map(g)].filter(p=>p.x<=CFG.end),na:[s0,...(noAct().traj||[]).map(g)].filter(p=>p.x<=CFG.end)}}
function trendScale(key,D){const all=[...D.obs,...D.me,...D.pl,...D.na,...(D.old||[])].map(p=>p.v),refs=key==='T'?[1.5,2]:[0];
 let lo=Math.min(...all,...refs),hi=Math.max(...all,...refs);const stp=key==='T'?(hi-lo>2.6?1:0.5):(hi-lo>30?25:10);
 return{lo:Math.floor(lo/stp+1e-9)*stp,hi:Math.ceil(hi/stp-1e-9)*stp,stp}}
const trendHead=lab=>`<div class="trh"><div class="lab">${lab}</div><div class="seg sm" role="group" aria-label="Years shown">${[[2000,'From 2000'],[1950,'From 1950']].map(([y,t])=>`<button data-trend="${y}" class="${TREND===y?'on':''}" aria-pressed="${TREND===y}">${t}</button>`).join('')}</div></div>`;
function trendSvg(key){const D=trendData(key),{l,r,t,b}=TRM,pw=TRW-l-r,ph=TRH-t-b,x1=CFG.end,sc=trendScale(key,D),rv=!!REV&&D.me.length>1,k=rv?rvK():1;
 // the review: the year's step grows from last year's point and the plan bends from last year's (k 0 → 1), while the chart
 // zooms into a close-up (z 0 → 1) from five years back to 2050 with the y-axis fitted, so a single year's change shows
 let me=D.me,pl=D.pl,now=D.now;
 if(rv){const iP=Math.max(0,D.me.findIndex(p=>p.x===REV.before.year-1)),seg=D.me.slice(iP),P=seg[0],N=D.now,f=k*(seg.length-1),j=Math.min(seg.length-2,Math.floor(f)),A=seg[Math.max(0,j)],B2=seg[Math.max(0,j)+1]||A,u=f-Math.max(0,j),pos=seg.length<2?N:{x:A.x+(B2.x-A.x)*u,v:A.v+(B2.v-A.v)*u},old=x=>{const o=D.old.find(q=>q.x===x);return o?o.v:null},ex=old(N.x);
  me=[...D.me.slice(0,iP+1),...seg.slice(1,Math.max(0,j)+1),pos];now=pos;pl=[pos,...(k<1&&ex!=null?[{x:N.x,v:ex+(N.v-ex)*k}]:[]),...D.pl.slice(1).map(p=>{const o=old(p.x);return{x:p.x,v:o==null?p.v:o+(p.v-o)*k}})]}
 const z=rv&&REV.zoom!==false?ease(clamp((rvT()-.05)/.6,0,1)):0,xc=Math.max(TREND,D.now.x-6),win=[...D.me,...D.pl,...D.na,...D.old].filter(p=>p.x>=xc).map(p=>p.v),
  wl=Math.min(...win),wh=Math.max(...win),pad=Math.max((wh-wl)*.18,key==='T'?.04:1),x0=TREND+(xc-TREND)*z,lo=sc.lo+(wl-pad-sc.lo)*z,hi=sc.hi+(wh+pad-sc.hi)*z,
  stp=[.05,.1,.2,.25,.5,1,2,5,10,20,25,50].find(s=>(hi-lo)/s<=5)||100;
 const X=x=>l+(x-x0)/(x1-x0)*pw,Y=v=>t+(hi-v)/(hi-lo)*ph,
  path=(P,a)=>P.length<2?'':`<path d="${P.map((p,i)=>(i?'L':'M')+X(p.x).toFixed(1)+' '+Y(p.v).toFixed(1)).join('')}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${a}/>`,o=[],dec=stp<.1?2:stp<1?1:0;
 for(let v=Math.ceil(lo/stp-1e-9)*stp;v<=hi+1e-9;v+=stp)o.push(`<line x1="${l}" x2="${TRW-r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#2d2823"/>`,`<text x="${l-6}" y="${(Y(v)+3.5).toFixed(1)}" text-anchor="end">${key==='T'?+v.toFixed(dec):Math.round(v)}</text>`);
 (key==='T'?[1.5,2]:[0]).forEach(v=>{if(v>=lo&&v<=hi)o.push(`<line x1="${l}" x2="${TRW-r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#75685a"${key==='T'?' stroke-dasharray="3 3"':''}/>`)});
 const xs=z<.5?[TREND,TREND===2000?2025:2000,x1]:(()=>{const a=[],sp=x1-x0>25?10:5;for(let y=Math.ceil(x0/sp)*sp;y<=x1;y+=sp)a.push(y);return a})();
 xs.forEach((x,i)=>o.push(`<text x="${X(x).toFixed(1)}" y="${TRH-4}" text-anchor="${i===0&&X(x)<l+14?'start':i===xs.length-1?'end':'middle'}">${x}</text>`));
 o.push(`<defs><clipPath id="trc-${key}"><rect x="${l}" y="${t-3}" width="${pw}" height="${ph+6}"/></clipPath></defs><g clip-path="url(#trc-${key})">`,
  path([...D.obs,D.me[0]],'stroke="#a39a8c" stroke-width="1.5"'),path(D.na,'stroke="#a39a8c" stroke-width="2" stroke-dasharray="0.1 4.5"'),
  path(D.old,'stroke="#efe7da" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="0.1 3.5"'),path(pl,'stroke="#f0b45a" stroke-width="2" stroke-dasharray="5 4"'),path(me,'stroke="#f0b45a" stroke-width="2"'),'</g>',
  rv?`<circle class="rvpulse" cx="${X(now.x).toFixed(1)}" cy="${Y(now.v).toFixed(1)}" r="5" fill="none" stroke="#f0b45a" stroke-width="1.5"/>`:'',
  `<circle cx="${X(now.x).toFixed(1)}" cy="${Y(now.v).toFixed(1)}" r="4" fill="#f0b45a" stroke="#171411" stroke-width="2"/>`,
  `<line class="xh" x1="0" x2="0" y1="${t}" y2="${t+ph}" stroke="#efe7da" stroke-opacity=".4" visibility="hidden"/><rect x="${l}" y="0" width="${pw}" height="${TRH}" fill="transparent"/>`);
 TRA[key]={X,x0};const what=key==='T'?'Warming':'Emissions';
 return`<svg class="trend" id="tr-${key}" viewBox="0 0 ${TRW} ${TRH}" role="img" aria-label="${what} from ${Math.round(x0)} to ${x1}: observed, your world so far, your plan and no action">${o.join('')}</svg>`}
// during the review the charts are redrawn every frame; hover comes back when the animation ends
const TRA={};
function trendAnim(){if(!REV)return;['T','E'].forEach(key=>{const e=$('tr-'+key);if(e)e.outerHTML=trendSvg(key)});if(REV.t===99)['T','E'].forEach(trendBind)}
function trendLeg(key,yours,none){const u=TRU[key],v=x=>key==='T'?f2(x)+u:Math.round(x)+u;
 return`<div class="tleg"><span><i class="ln"></i>Observed</span><span><i class="ln am"></i>Your world</span><span><i class="ln am ds"></i>Your plan: ${v(yours)} in ${HZ()}</span><span><i class="ln dt"></i>No action: ${v(none)}</span>${REV?'<span><i class="ln lt"></i>Last year\'s plan</span>':''}</div>`}
function trendBind(key){const svg=$('tr-'+key);if(!svg)return;const{l,r,t}=TRM,pw=TRW-l-r,x1=CFG.end,xh=svg.querySelector('.xh'),x0=TRA[key]?TRA[key].x0:TREND;
 svg.onmousemove=e=>{const D=trendData(key),R=svg.getBoundingClientRect(),px=(e.clientX-R.left)*TRW/R.width,yr=Math.round(clamp(x0+(px-l)/pw*(x1-x0),Math.ceil(x0),x1)),xp=(l+(yr-x0)/(x1-x0)*pw).toFixed(1);
  xh.setAttribute('x1',xp);xh.setAttribute('x2',xp);xh.setAttribute('visibility','visible');
  const at=P=>P.find(p=>p.x===yr),u=TRU[key],fm=x=>(key==='T'?f2(x):f1(x))+u,row=(n,p)=>p?`<div class="tt"><span>${n}</span><b>${fm(p.v)}</b></div>`:'';
  const h=`${row('Observed',at(D.obs))}${row('Your world',at(D.me))}${yr>D.now.x?row('Your plan',at(D.pl)):''}${yr>D.me[0].x?row('No action',at(D.na)):''}${REV&&yr>D.now.x-1?row('Last year\'s plan',at(D.old)):''}`;
  if(h)tipShow(e,`<b>${yr}</b>${h}`);else tipHide()};
 svg.onmouseleave=()=>{xh.setAttribute('visibility','hidden');tipHide()}}

// ---------------------------------------------------------------- board
const BG=__BOARDGEO__,AS='greybox-assets/';
const S3=Math.sqrt(3),FT=BG.F,HPT=[[0,-FT],[S3/2,-FT/2],[S3/2,FT/2],[0,FT],[-S3/2,FT/2],[-S3/2,-FT/2]],hc=h=>[BG.c[h.i][0]/BG.R,BG.c[h.i][1]/BG.R];
// painted art: hex prisms (cut) placed by their top face, research tiles (tile) centred a little high
const PART={solar:['cut','solar'],wind:['cut','wind'],owind:['cut','wind'],refor:['cut','tropical'],boreal:['cut','boreal'],grid:['tile','bat'],hydro:['tile','lds'],nuclear:['tile','smr'],geo:['tile','geo'],steelp:['tile','stl'],dacp:['tile','dac'],mini:['tile','opt']};
const TECHART={storage:'lds',egs:'geo',smr:'smr',fusion:'fus',steel:'stl',protein:'pbp',dac:'dac'};
const GROUNDART={sea:'sea1',seaice:'seaice',icesheet:'icesheet',tundra:'tundra',boreal:'boreal',tropical:'tropical',prairie:'prairie',savanna:'grass',farm:'farm',desert:'desert',mountain:'mountain'};
const artOf=p=>p.id==='protect'?['cut',HEX[p.h].g==='boreal'?'boreal':'tropical']:PART[p.id];
const artUrl=([k,n])=>AS+(k==='cut'?'cut-':'tile-')+n+'.webp';
function artSvg(art,x,y,k=1,extra=''){const[kind,n]=art;if(kind==='cut'){const f=BG.cut[n],sc=(S3/2)/f.a*k,w=1024*sc;return`<image href="${artUrl(art)}" x="${(x-f.cx*sc).toFixed(3)}" y="${(y-f.cy*sc).toFixed(3)}" width="${w.toFixed(3)}" height="${w.toFixed(3)}" ${extra}/>`}
 const w=1.95*k;return`<image href="${artUrl(art)}" x="${(x-w/2).toFixed(3)}" y="${(y-w*.4).toFixed(3)}" width="${w.toFixed(3)}" height="${w.toFixed(3)}" ${extra}/>`}
const WORLD={x:0,y:0,w:BG.W/BG.R,h:BG.H/BG.R};let VIEW={...WORLD},DRAG=null,BREADY=false;
const BCOL={sea:'#22324a',seaice:'#8297aa',icesheet:'#d3dce5',tundra:'#7a6b53',boreal:'#3a553a',tropical:'#2b6137',prairie:'#979255',savanna:'#a99656',farm:'#b4a064',desert:'#c38e55',mountain:'#7b7772'};
const BREG={north:'#a98bff',petro:'#30b04a',rising:'#d7e35a'};
// lenses: Regions only in co-op (the whole world has none); Power everywhere
const LENSN={reg:'Regions',bio:'Biomes',power:'Power',warm:'Warming',smoke:'Smoke',risk:'Risk',jobs:'Jobs'};
const lensList=()=>G&&G.coop?['reg','bio','power','warm','smoke','risk','jobs']:['bio','power','warm','smoke','risk','jobs'];
function lensButtons(){$('lenses').innerHTML=lensList().map((k,i)=>`<button data-lens="${k}" class="${LENS===k?'on':''}">${LENSN[k]}<u>${i+1}</u></button>`).join('')}
// local power grids, g CO₂ per kWh (sim: gridG). Sequential: light = clean, dark = coal-heavy
const PW_T=[100,250,400,550,700],PW_C=['#dfe3c6','#c4bd92','#ad9466','#916a43','#6f442a','#4c2618'],PW_L=['under 100 g','100–250 g','250–400 g','400–550 g','550–700 g','700 g and up'];
const pwBand=g=>{let k=0;while(k<PW_T.length&&g>=PW_T[k])k++;return k},pwCol=g=>PW_C[pwBand(g)];
const PWP=pid=>S.CLEAN.includes(pid)||pid==='heat';   // projects whose effect depends on the local grid
// What a project would do on one hex: the number shown on every lit hex while placing, used to pick the best spots.
// CO₂ projects: Gt CO₂ a year there (listed × ground × local grid, as the sim counts it); sea walls: the city's flood
// odds a year; the rest do the same anywhere they fit, so they show what they do.
function tileVal(pid,i){const st=G.st,P=PJ[pid],h=HEX[i],m=S.hexMult(pid,i,st);
 if(PWP(pid))return{v:P.cut*m*S.powerMult(st,pid,i),u:'Gt',co2:1};
 if(pid==='protect')return{v:P.landCut*m,u:'Gt',co2:1};
 if(P.sink)return{v:P.sink*m,u:'Gt',co2:1};
 if(pid==='dacp'){const r=S.regOf(i);return{v:P.remove*m*S.storeExp(st)*S.removeK(st)*2**Math.max(0,st.tech.dac.stage-1)*(S.nbClean(st,i,true)||(r&&st.reg[r].ciI<=0.7)?1:0.4),u:'Gt',co2:1}}
 if(pid==='weathp')return{v:P.remove*m*S.removeK(st)*(st.tech.ccsmon.stage>=2?1:0.7),u:'Gt',co2:1};
 if(P.cut)return{v:P.cut*(m||1),u:'Gt',co2:1};
 if(pid==='walls'){const cs=[i,...h.nb].filter(j=>S.COASTCITY.includes(j)),o=cs.reduce((a,j)=>a+0.01+0.04*Math.max(0,HEX[j].k*st.T-1.3)+S.floodExtra(st,j),0);return{v:o*100,u:'% floods',pct:1}}
 return{v:null,u:{grid:'+2 slots',mini:'100M people',methcap:'methane',repair:'+1 support'}[pid]||''}}
const tvTxt=t=>t.v==null?t.u:t.pct?`${Math.round(t.v)}%`:f2(t.v);
// the three best open spots for the project being placed (nothing when every spot does the same)
function bestSpots(pid){const st=G.st,c=[];HEX.forEach(h=>{const f=pid==='repair'?0:S.fitOf(pid,h.i,st)[0];if(!f||S.occupied(st,h.i)||S.canBuild(st,pid,null,h.i))return;const t=tileVal(pid,h.i);c.push({i:h.i,v:t.v==null?f:t.v,t})});
 if(c.length<2)return[];c.sort((a,b)=>b.v-a.v);if(c[0].v-c.at(-1).v<1e-6)return[];return c.slice(0,3)}
// why a lit hex shows the number it does: listed cut × ground × local grid
function cutWhy(pid,i){const st=G.st,P=PJ[pid],mf=S.hexMult(pid,i,G.st),pm=S.powerMult(st,pid,i),g=S.gridG(st,i);
 return`<br><b>Cuts ${f2(P.cut*mf*pm)} Gt CO₂ a year here</b><br><span class="mut">${f2(P.cut)} Gt listed${mf!==1?` × ${f2(mf)} best ground`:''} × ${f2(pm)} local grid (${g} g CO₂/kWh, ${esc(S.GFROM[i])})</span>`}
function gridLine(pid,pm){const d=Math.round(Math.abs(pm-1)*100);if(d<5)return pid==='heat'?'saves about as much as on an average grid':'cuts about as much as on an average grid';
 return pid==='heat'?(pm>1?`saves ${d}% more than on an average grid: the power here is already clean`:`saves ${d}% less: the power here is still mostly fossil`):(pm>1?`cuts ${d}% more than on an average grid: it replaces coal and gas`:`cuts ${d}% less than on an average grid: power here already comes mostly from hydro, nuclear or wind, so there's less coal and gas to replace. Better here: heat pumps (they save more on a clean grid) or capture plants. Clean power does most where the Power lens is darkest.`)}
function gridNote(i){const st=G.st,g=S.gridG(st,i),pm=S.powerMult(st,'solar',i),d=Math.round(Math.abs(pm-1)*100);
 return`Local grid: ${g} g CO₂ per kWh (${S.GWORLD} on an average grid). Wind, solar, nuclear, geothermal and hydro here cut ${d<5?'about as much as on an average grid':pm>1?d+'% more than on an average grid':d+'% less than on an average grid'}${pm<0.95?'; heat pumps save more':pm>1.05?'; heat pumps save less':''}.`}
const worldBlurb=()=>`<div class="lab">The board · every hex is yours</div>${miniMap(null,'power')}<div class="pwleg">${PW_C.map((c,k)=>`<span><i style="background:${c}"></i>${PW_L[k]}</span>`).join('')}</div><p class="ngdraw">No regions: one budget, one public, one world grid for wind and solar. The colours are each hex’s local power grid in g CO₂ per kWh, from Ember’s data for the nearest country. Wind, solar, nuclear, geothermal and hydro cut the most where they replace coal (dark). Heat pumps save the most where the grid is already clean (light).</p>`;
const BCODE={weathp:'WB',fusionp:'FU',solar:'SO',wind:'WI',owind:'OW',grid:'GR',retire:'CL',nuclear:'NU',geo:'GE',hydro:'HY',refor:'RF',boreal:'BF',protect:'PF',methcap:'MC',heat:'HP',mini:'MG',walls:'SW',steelp:'ST',dacp:'DA'};
const SITEN={city:'City',oil:'Oil field',coal:'Coal plants',solar:'Solar park',wind:'Offshore wind'};
const pts=(x,y,s)=>HPT.map(([a,b])=>(x+a*s).toFixed(2)+','+(y+b*s).toFixed(2)).join(' ');
function aspect(){const r=$('hexboard').getBoundingClientRect();return r.width&&r.height?r.width/r.height:2}
function setView(v){const ar=aspect(),w=clamp(v.w,7,Math.max(WORLD.w,WORLD.h*ar)),h=w/ar;VIEW={w,h,x:clamp(v.x,WORLD.x-w*.3,WORLD.x+WORLD.w-w*.7),y:clamp(v.y,WORLD.y-h*.3,WORLD.y+WORLD.h-h*.7)};
 $('hexboard').setAttribute('viewBox',`${VIEW.x.toFixed(2)} ${VIEW.y.toFixed(2)} ${VIEW.w.toFixed(2)} ${VIEW.h.toFixed(2)}`);placeCallout()}
function fitWorld(){const ar=aspect(),w=Math.max(WORLD.w,WORLD.h*ar);setView({w,x:WORLD.x+WORLD.w/2-w/2,y:WORLD.y+WORLD.h/2-w/ar/2})}
const atMin=()=>VIEW.w>=Math.max(WORLD.w,WORLD.h*aspect())-0.01;
function zoomAt(px,py,f){if(f>1&&atMin())return;const w=VIEW.w*f,k=w/VIEW.w;setView({w,x:px-(px-VIEW.x)*k,y:py-(py-VIEW.y)*k})}
function toSvg(e){const s=$('hexboard'),r=s.getBoundingClientRect(),k=Math.min(r.width/VIEW.w,r.height/VIEW.h),ox=(r.width-VIEW.w*k)/2,oy=(r.height-VIEW.h*k)/2;return[VIEW.x+(e.clientX-r.left-ox)/k,VIEW.y+(e.clientY-r.top-oy)/k]}
function toScreen(x,y){const s=$('hexboard'),r=s.getBoundingClientRect(),k=Math.min(r.width/VIEW.w,r.height/VIEW.h),ox=(r.width-VIEW.w*k)/2,oy=(r.height-VIEW.h*k)/2;return[ox+(x-VIEW.x)*k,oy+(y-VIEW.y)*k,k]}
function hexAt(e){const[x,y]=toSvg(e);let best=null,bd=1e9;for(const h of HEX){const[hx,hy]=hc(h),d=(hx-x)**2+((hy-y)/FT)**2;if(d<bd){bd=d;best=h.i}}return bd<0.85?best:null}
function siteGlyph(h,x,y){const s=h.site,Y=y-.3;
 if(s==='city')return`<g fill="#ece4cf"><rect x="${(x-.42).toFixed(2)}" y="${(Y-.05).toFixed(2)}" width=".22" height=".42"/><rect x="${(x-.14).toFixed(2)}" y="${(Y-.32).toFixed(2)}" width=".26" height=".69"/><rect x="${(x+.18).toFixed(2)}" y="${(Y+.05).toFixed(2)}" width=".22" height=".32"/></g>`;
 if(s==='oil')return`<path d="M${(x-.3).toFixed(2)} ${(Y+.36).toFixed(2)}L${x.toFixed(2)} ${(Y-.36).toFixed(2)}L${(x+.3).toFixed(2)} ${(Y+.36).toFixed(2)}Z" fill="#141414" stroke="#d9a441" stroke-width=".06"/><circle cx="${x.toFixed(2)}" cy="${(Y-.45).toFixed(2)}" r=".12" fill="#ffb347"/>`;
 if(s==='coal')return`<circle cx="${x.toFixed(2)}" cy="${Y.toFixed(2)}" r=".3" fill="#1d1d1d" stroke="#8a8a8a" stroke-width=".06"/><circle cx="${(x+.25).toFixed(2)}" cy="${(Y-.4).toFixed(2)}" r=".16" fill="#8a8a8a" fill-opacity=".7"/>`;
 if(s==='solar')return`<rect x="${(x-.32).toFixed(2)}" y="${(Y-.18).toFixed(2)}" width=".64" height=".36" fill="#2b4a7a" stroke="#ffd166" stroke-width=".05"/>`;
 if(s==='wind')return`<path d="M${x.toFixed(2)} ${(Y+.4).toFixed(2)}V${(Y-.1).toFixed(2)}M${x.toFixed(2)} ${(Y-.1).toFixed(2)}l-.3 -.18M${x.toFixed(2)} ${(Y-.1).toFixed(2)}l.3 -.18M${x.toFixed(2)} ${(Y-.1).toFixed(2)}v-.34" stroke="#f2f2f2" stroke-width=".07" fill="none"/>`;
 return''}
function boardInit(){const s=$('hexboard');let rv='',rb='',si='',so='',rt='',ht='';REGLAB=regionLabels();
 HEX.forEach(h=>{const[x,y]=hc(h);
  if(h.river)rv+=`<path d="M${(x-.55).toFixed(2)} ${(y+.45).toFixed(2)}q.14 -.2 .28 0t.28 0t.28 0t.28 0"/>`;
  if(h.site==='coal')si+=`<g class="coalg" id="cg${h.i}">${siteGlyph(h,x,y)}</g>`;else if(h.site)so+=siteGlyph(h,x,y);
  if(h.land&&h.reg)rt+=`<polygon points="${pts(x,y,.8)}" fill="none" stroke="${BREG[h.reg]}" stroke-width=".07" stroke-opacity=".6"/>`;else if(h.land&&h.g!=='icesheet')ht+=`<polygon points="${pts(x,y,.985)}"/>`;
  if(h.reg&&h.land)h.edge.forEach((j,k)=>{const n=j==null?null:HEX[j];if(n&&n.land&&n.reg===h.reg)return;const a=HPT[k],b=HPT[(k+1)%6],f=.86;rb+=`<path d="M${(x+a[0]*f).toFixed(2)} ${(y+a[1]*f).toFixed(2)}L${(x+b[0]*f).toFixed(2)} ${(y+b[1]*f).toFixed(2)}" stroke="${BREG[h.reg]}"/>`})});
 s.innerHTML=`<defs><pattern id="hatch" width=".55" height=".55" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".55" height=".55" fill="#000" fill-opacity=".18"/><rect width=".2" height=".55" fill="#000" fill-opacity=".42"/></pattern></defs><image href="${AS}board.webp" x="0" y="0" width="${WORLD.w.toFixed(3)}" height="${WORLD.h.toFixed(3)}" preserveAspectRatio="none"/><g id="b-g"></g><g id="b-ht" fill="url(#hatch)" pointer-events="none">${ht}</g><g id="b-rt" pointer-events="none">${rt}</g><g id="b-rv" fill="none" stroke="#6fb3ff" stroke-width=".07" stroke-opacity=".75">${rv}</g><g id="b-rb" stroke-width=".17" stroke-linecap="round">${rb}</g><g id="b-so">${so}</g><g>${si}</g><g id="b-gh" pointer-events="none"></g><g id="b-lab" pointer-events="none"></g><g id="b-hl" pointer-events="none"></g><g id="b-pr" pointer-events="none"></g><g id="b-ev" pointer-events="none"></g><g id="b-sel" pointer-events="none"></g>`;
 s.addEventListener('wheel',e=>{e.preventDefault();const[px,py]=toSvg(e);zoomAt(px,py,e.deltaY>0?1.15:1/1.15)},{passive:false});
 s.addEventListener('pointerdown',e=>{DRAG={x:e.clientX,y:e.clientY,v:{...VIEW},moved:false};s.setPointerCapture(e.pointerId)});
 s.addEventListener('pointermove',e=>{if(DRAG){const dx=e.clientX-DRAG.x,dy=e.clientY-DRAG.y;if(!DRAG.moved&&Math.hypot(dx,dy)>5){DRAG.moved=true;s.style.cursor='grabbing'}
   if(DRAG.moved){const r=s.getBoundingClientRect(),k=Math.min(r.width/DRAG.v.w,r.height/DRAG.v.h);setView({...DRAG.v,x:DRAG.v.x-dx/k,y:DRAG.v.y-dy/k});tipHide();return}}
  const i=hexAt(e);if(i!==HOV){HOV=i;selDraw()}if(i==null||SEL===i)tipHide();else tipShow(e,hexTip(i))});
 s.addEventListener('pointerup',e=>{const d=DRAG;DRAG=null;s.style.cursor='';if(!d||d.moved)return;const i=hexAt(e);
  if(PLACE){if(i==null)SEL=null;else{const f=PLACE==='repair'?(G.st.dmg&&G.st.dmg[i]?[1]:[0,'there is no damage here to repair']):S.fitOf(PLACE,i,G.st);if(!f[0]){toast(`${PJ[PLACE].name.split(',')[0]} can't go here: ${f[1].charAt(0).toLowerCase()+f[1].slice(1)}`);SEL=null}else if(PLACE!=='repair'&&S.occupied(G.st,i)){toast('Something is already built here. One project per hex.');SEL=null}else SEL=i}tipHide();selDraw();placeCallout();return}
  if(i==null){SEL=null;selDraw();placeCallout()}else if(SEL===i)openTile(i);else{SEL=i;tipHide();selDraw();placeCallout()}});
 s.addEventListener('dblclick',e=>{if(PLACE)return;const i=hexAt(e);if(i!=null)openTile(i)});
 s.addEventListener('pointerleave',()=>{if(DRAG)return;HOV=null;selDraw();tipHide()});
 new ResizeObserver(()=>{if(!$('s-board').hidden)setView(VIEW)}).observe($('bwrap'));
 BREADY=true;fitWorld()}
function lensCol(h){const st=G.st,T=st.T;
 if(LENS==='power'){const g=S.gridG(st,h.i);if(g!=null)return h.land?pwCol(g):mix(pwCol(g),'#1b2533',.3);return h.land?'#3a3f46':h.g==='seaice'?'#27303c':'#1b2533'}
 if(LENS==='reg'){if(!h.land)return h.g==='seaice'?'#27303c':'#1b2533';if(!h.reg)return h.g==='icesheet'?'#3a3f46':'#3a3631';return mix(BREG[h.reg],'#1b1916',G.coop?(G.coop===h.reg?.78:.42):.62)}
 if(LENS==='jobs'){if(!h.land)return'#1b2533';const w=st.work&&st.work[h.i],fr=(st.from&&st.from[h.i])||0;if(fr>0.05)return mix('#d9734f','#2b2723',clamp(0.35+fr,0,1));if(w){const t=w.coal+w.oil+w.eng;return t>0.01?mix('#b08a5a','#2b2723',clamp(0.3+t*0.5,0,1)):'#3f7a4a'}return h.reg?'#2b2723':'#211d19'}
 if(LENS==='bio')return BCOL[gOf(st,h)];
 if(LENS==='warm')return stepCol(hexLT(h,T));
 if(LENS==='smoke'){const p=st.proj.find(q=>q.h===h.i);if(p&&st.year>=p.done&&p.id==='retire')return'#3b3631';if(p&&st.year>=p.done&&(S.CLEAN.includes(p.id)||PJ[p.id].sink||p.id==='protect'))return'#3f7a4a';
  if(h.site==='coal')return'#6b2f22';if(h.site==='oil')return'#8a4a26';if(h.site==='city')return'#8f6a3a';if(!h.land)return'#1b2533';if(h.g==='tropical'&&!p)return'#4a3a2a';return'#2b2723'}
 if(LENS==='risk'){if(!h.land)return h.g==='seaice'?(T>1.6?'#6d5a5a':'#3a4250'):'#1b2533';let r=0;const lt=hexLT(h,T);
  if(h.site==='city'&&h.coast)r=Math.max(r,(0.01+0.04*Math.max(0,lt-1.3))*8);if(['boreal','savanna','tropical'].includes(gOf(st,h)))r=Math.max(r,clamp((lt-1.2)/2,0,1));if(h.g==='icesheet'||h.g==='tundra')r=Math.max(r,clamp((lt-1.5)/2.5,0,1));
  return`rgb(${Math.round(43+r*160)},${Math.round(39+r*45)},${Math.round(35+r*10)})`}}
function boardDraw(){if(!BREADY)boardInit();coalMarks();const st=G.st;let g='',hl='',pr='',ev='';
 HEX.forEach(h=>{const[x,y]=hc(h);g+=`<polygon points="${pts(x,y,.985)}" fill="${lensCol(h)}"/>`});
 $('b-rv').style.display='none';$('b-g').setAttribute('opacity',LENS==='bio'?0:LENS==='reg'?.55:.8);$('b-so').style.display=LENS==='bio'||LENS==='reg'?'none':'';$('b-ht').setAttribute('opacity',LENS==='bio'?.55:1);$('b-rt').setAttribute('opacity',LENS==='bio'?.4:1);$('b-rt').style.display=LENS==='reg'||!G.coop?'none':'';$('b-rb').style.display=G.coop?'':'none';
 BEST=PLACE&&PLACE!=='repair'?bestSpots(PLACE):[];
 if(PLACE)HEX.forEach(h=>{const f=PLACE==='repair'?(st.dmg&&st.dmg[h.i]?1:0):S.fitOf(PLACE,h.i,G.st)[0],[x,y]=hc(h);if(!f||(PLACE!=='repair'&&S.occupied(st,h.i))){hl+=`<polygon points="${pts(x,y,1.0)}" fill="#0b0907" fill-opacity=".62"/>`;return}const why=S.canBuild(st,PLACE,null,h.i);
  const fin=G.coop&&h.reg!==G.coop,tv=PLACE==='repair'?null:tileVal(PLACE,h.i),star=BEST.find(b=>b.i===h.i),pv=PWP(PLACE)?clamp(.1+.4*S.hexMult(PLACE,h.i,G.st)*S.powerMult(st,PLACE,h.i),.16,.8):(f===2?.62:.3);hl+=`<polygon points="${pts(x,y,.9)}" fill="#f0b45a" fill-opacity="${why?.12:pv*(fin?.45:1)}" stroke="${why?'#d9734f':fin?'#fff':'#ffe2b0'}" stroke-width="${fin?.06:.08}" ${why||fin?'stroke-dasharray=".18 .12"':''}/>`+(tv?`<g opacity="${why?.5:1}"><rect x="${(x-.62).toFixed(2)}" y="${(y-.22).toFixed(2)}" width="1.24" height=".46" rx=".2" fill="${star?'#f0b45a':'#14110e'}" fill-opacity="${star?1:.88}"/><text x="${x.toFixed(2)}" y="${(y+.1).toFixed(2)}" text-anchor="middle" style="fill:${star?'#1a140d':'#f3ead9'};font-size:${tv.v==null?.2:.31}px;font-weight:${star?800:600}">${star?'★':''}${tvTxt(tv)}${tv.v!=null&&!tv.pct?`<tspan style="font-size:.2px;font-weight:500;fill:${star?'#3a2a14':'#c9bda8'}"> ${tv.u}</tspan>`:''}</text></g>`:'')+(star?`<polygon points="${pts(x,y,.96)}" fill="none" stroke="#f0b45a" stroke-width=".14"/>`:'')});
 st.proj.forEach(p=>{if(p.h==null)return;const h=HEX[p.h],[x,y]=hc(h),bld=st.year<p.done,burnt=p.burnY===st.year-1,Y=h.site?y+.38:y;
  const art=p.id==='repair'?null:artOf(p),ring=burnt?'#d9734f':p.ai?BREG[p.r]:bld?'#a39a8c':'#86b06f';
  if(art){pr+=`<polygon points="${pts(x,y,.97)}" fill="none" stroke="${ring}" stroke-width="${p.ai?.12:.08}" ${bld?'stroke-dasharray=".18 .12"':''}/>`+artSvg(burnt?['cut','fire']:art,x,y,art[0]==='cut'?.8:.9,bld?'opacity=".6"':'')}
  else pr+=`<rect x="${(x-.52).toFixed(2)}" y="${(Y-.3).toFixed(2)}" width="1.04" height=".6" rx=".14" fill="#14110e" stroke="${ring}" stroke-width="${p.ai?.1:.07}" ${bld?'stroke-dasharray=".14 .1"':''}/><text x="${x.toFixed(2)}" y="${(Y+.15).toFixed(2)}" text-anchor="middle">${p.id==='repair'?'FIX':BCODE[p.id]}</text>`;
  pr+=`${p.fin?`<path d="M${(x+.42).toFixed(2)} ${(Y-.2).toFixed(2)}v-.55l.36 .14-.36 .14" fill="#fff" stroke="#fff" stroke-width=".05"/>`:''}`});
 Object.keys(st.dmg||{}).forEach(k=>{const[x,y]=hc(HEX[k]);ev+=`<polygon points="${pts(x,y,.8)}" fill="none" stroke="#d9734f" stroke-width=".09" stroke-dasharray=".16 .12"/><text x="${(x-.52).toFixed(2)}" y="${(y-.3).toFixed(2)}" text-anchor="middle" style="fill:#d9734f;font-weight:800">!</text>`});
 Object.keys(st.from||{}).forEach(k=>{if(st.from[k]<0.05)return;const[x,y]=hc(HEX[k]);ev+=`<rect x="${(x-.62).toFixed(2)}" y="${(y+.45).toFixed(2)}" width="1.24" height=".42" rx=".2" fill="#d9734f"/><text x="${x.toFixed(2)}" y="${(y+.77).toFixed(2)}" text-anchor="middle" style="fill:#1a140d">${st.from[k].toFixed(1)}M</text>`});
 (st.hexEv||[]).forEach(e=>{const[x,y]=hc(HEX[e.h]);ev+=`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r=".86" fill="none" stroke="${{fire:'#ff7a1a',flood:'#5aa2e6',held:'#86b06f',tip:'#c0432f'}[e.k]}" stroke-width=".12"/>`});
 Object.keys(st.gnd||{}).forEach(k=>{const h=HEX[k],[x,y]=hc(h);ev+=`<polygon points="${pts(x,y,.93)}" fill="${BCOL[st.gnd[k]]}" fill-opacity="${LENS==='bio'?.78:0}" stroke="#c0432f" stroke-width=".07" stroke-dasharray=".2 .14"><title>Now ${GN[st.gnd[k]].toLowerCase()}: a tipping point changed it</title></polygon>`});
 S.TIPEL.forEach(e=>{if(e.id==='coral'||st.tip.at[e.id]==null)return;const[x,y]=hc(HEX[e.h]);ev+=`<g><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r=".42" fill="${e.kind==='good'?'#86b06f':'#c0432f'}" stroke="#14110e" stroke-width=".08"/><text x="${x.toFixed(2)}" y="${(y+.15).toFixed(2)}" text-anchor="middle" style="fill:#fff;font-weight:800;font-size:.42px">!</text><text x="${x.toFixed(2)}" y="${(y+.95).toFixed(2)}" text-anchor="middle" style="fill:#f3ead9;font-size:.3px;font-weight:600;paint-order:stroke;stroke:#14110e;stroke-width:.08px">${esc(e.name)} tipped ${st.tip.at[e.id]}</text></g>`});
 $('b-g').innerHTML=g;$('b-hl').innerHTML=hl;$('b-pr').innerHTML=pr;$('b-ev').innerHTML=ev;$('b-gh').innerHTML=ghostsSvg();$('b-lab').innerHTML=labelsSvg();$('b-lab').style.opacity=PLACE?.45:1;
 lensButtons();
 keyStrip();regLegend();selDraw();placeCallout();placeBar()}
function keyStrip(){const st=G.st;let items;
 if(LENS==='reg'){items=REGIONS.map(R=>[BREG[R.id],R.name+(G.coop?(G.coop===R.id?' · you':' · AI'):''),HEX.filter(h=>h.reg===R.id&&h.land).length]).concat([[REST_COL,'Rest of world',HEX.filter(h=>!h.reg&&h.land).length]]);if(G.coop)items.push(['#efe7da','Their plans (dashed)',(st.coop.plans||[]).length]);$('klab').textContent=G.coop?`Who runs what · you are ${RG[G.coop].name}`:'Who plans where · you run all three'}
 else if(LENS==='jobs'){const w=S.workers(st),mine=G.coop?[G.coop]:REGIONS.map(R=>R.id),sum=k=>mine.reduce((a,r)=>a+w[r][k],0),fm=v=>v.toFixed(1)+'M';items=[['#b08a5a','Coal workers',fm(sum('coal'))],['#b08a5a','Oil and gas workers',fm(sum('oil'))],['#b08a5a','Engine-plant workers',fm(sum('eng'))],['#d9734f','Without a job',fm(sum('disp'))],['#d9734f','Damage to repair (dashed)',Object.keys(st.dmg||{}).length]];$('klab').textContent=`Workers in fossil jobs${G.coop?' in '+RG[G.coop].name:''} · hexes marked 0.0M lost jobs there`}
 else if(LENS==='power'){const gs=HEX.filter(h=>h.land&&S.GBASE[h.i]!=null).map(h=>S.gridG(st,h.i));items=PW_C.map((c,k)=>[c,PW_L[k],gs.filter(g=>pwBand(g)===k).length]);$('klab').textContent=`Local power grids · g CO₂ per kWh, ${S.GWORLD} on an average grid · clean power cuts most on the darkest hexes, heat pumps save most on the lightest`}
 else if(LENS==='bio'){const cnt=g=>HEX.filter(h=>gOf(st,h)===g).length;items=Object.keys(BCOL).map(g=>[BCOL[g],GN[g],cnt(g)]).concat([['#ece4cf','Cities',HEX.filter(h=>h.site==='city').length],['#d9a441','Oil fields',HEX.filter(h=>h.site==='oil').length],['#1d1d1d','Coal plants',HEX.filter(h=>h.site==='coal').length],['#86b06f','Your projects',st.proj.filter(p=>p.h!=null).length]]);$('klab').textContent='On the board · 576 hexes'}
 else if(LENS==='warm'){items=STEP_T.slice(1).map((t,i)=>[STEP_C[i+1],`${t} to ${STEP_T[i+2]??'+'} °C`,HEX.filter(h=>{const v=hexLT(h,st.T);return v>=t&&(STEP_T[i+2]==null||v<STEP_T[i+2])}).length]).filter(x=>x[2]);$('klab').textContent=`Local warming at ${f2(st.T)} °C global · hexes`}
 else if(LENS==='smoke'){items=[['#6b2f22','Coal plants still running',HEX.filter(h=>h.site==='coal'&&!st.proj.some(p=>p.h===h.i&&p.id==='retire'&&st.year>=p.done)).length],['#8a4a26','Oil and gas fields',HEX.filter(h=>h.site==='oil').length],['#8f6a3a','Cities',HEX.filter(h=>h.site==='city').length],['#4a3a2a','Rainforest being cleared',HEX.filter(h=>h.g==='tropical'&&!st.proj.some(p=>p.h===h.i)).length],['#3f7a4a','Clean or protected',st.proj.filter(p=>p.h!=null&&st.year>=p.done&&p.id!=='retire'&&(S.CLEAN.includes(p.id)||PJ[p.id].sink||p.id==='protect')).length],['#3b3631','Coal closed',st.proj.filter(p=>p.id==='retire'&&st.year>=p.done).length]];$('klab').textContent=`Where the smoke comes from · ${Math.round(st.E)} Gt a year in all`}
 else{items=[['rgb(203,84,45)','High risk',null],['rgb(123,57,40)','Some risk',null],['#2b2723','Low',null],['#5aa2e6','Flood last year',(st.hexEv||[]).filter(e=>e.k==='flood').length],['#ff7a1a','Fire last year',(st.hexEv||[]).filter(e=>e.k==='fire').length]];$('klab').textContent='Risk: floods on coastal cities, fire in forest and savanna, thaw in the far north'}
 if(PLACE){const ps=projState(PLACE);$('klab').textContent=`Placing ${PJ[PLACE].name} · ${ps.ok} places you can use now${PWP(PLACE)?' · numbers: Gt CO₂ it would cut a year':''}${ps.ok<ps.fit?` · dashed: ${ps.why.toLowerCase()}`:''}`}
 $('kgrid').innerHTML=items.map(([c,n,v])=>`<span><i style="background:${c}"></i>${esc(n)}${v!=null?`<em>${v}</em>`:''}</span>`).join('')}
function selDraw(){const g=$('b-sel');if(!g)return;let s='';if(HOV!=null&&HOV!==SEL){const[x,y]=hc(HEX[HOV]);s+=`<polygon points="${pts(x,y,.98)}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".08"/>`}
 if(SEL!=null){const[x,y]=hc(HEX[SEL]);s+=`<polygon points="${pts(x,y,1.02)}" fill="none" stroke="#f0b45a" stroke-width=".16"/>`}g.innerHTML=s}
function hexTitle(h){return h.name?h.name.replace(/^the /,'The '):(h.site?SITEN[h.site]:GN[h.g])}
const latlon=h=>`${h.la>=0?Math.round(h.la)+'°N':Math.round(-h.la)+'°S'} ${h.lo>=0?Math.round(h.lo)+'°E':Math.round(-h.lo)+'°W'}`;
function hexSub(h,withReg=true){const b=h.name?[h.site?SITEN[h.site]:GN[h.g]]:[];if(h.coast)b.push('coast');if(h.river)b.push(h.rivers.length?h.rivers.join(' and '):'river');if(withReg&&G&&G.coop)b.push(h.reg?RG[h.reg].name+(G.coop===h.reg?' (you)':' (AI)'):'rest of world');else if(withReg)b.push(latlon(h));return b.join(' · ')}
function placeCallout(){const c=$('callout');if(SEL==null||TAB!=='board'||!G){c.hidden=true;return}const st=G.st,h=HEX[SEL],[hx,hy]=hc(h),[sx,sy,k]=toScreen(hx,hy),W=$('bwrap').clientWidth,H=$('bwrap').clientHeight,p=st.proj.find(q=>q.h===SEL),lt=hexLT(h,st.T);
 if(PLACE)c.innerHTML=confirmCard(SEL);else c.innerHTML=`${regChip(h)}<h3>${esc(hexTitle(h))}</h3><div class="sub">${esc(hexSub(h))}</div><div class="nums"><span><span class="sw" style="background:${stepCol(lt)}"></span>+${f1(lt)} °C here</span></div><div class="sub" style="margin-top:6px">${p?`${PJ[p.id].name}, ${st.year<p.done?'ready '+p.done:'running'}`:'Nothing built yet'}</div><button id="opentile">Open the tile →</button>`;
 if(sx<0||sy<0||sx>W||sy>H){c.hidden=true;return}c.hidden=false;const cw=PLACE?310:250;c.style.width=cw+'px';const ch=c.offsetHeight||130;let x=sx+k*1.2+20,y=sy-ch/2;if(x+cw>W-12)x=sx-k*1.2-20-cw;const top=$('top').getBoundingClientRect().bottom+10;c.style.left=clamp(x,8,W-cw-8)+'px';c.style.top=clamp(y,top,Math.max(top,H-ch-8))+'px'}
function hexTip(i){const st=G.st,h=HEX[i],p=st.proj.find(q=>q.h===i);let t=`<b>${esc(hexTitle(h))}</b><br><span class="mut">${esc(hexSub(h))}</span><br><span class="mut">Local warming here: +${f1(hexLT(h,st.T))} °C since 1850–1900 (world ${f2(st.T)} °C)</span>`;
 if(p)t+=`<br>${PJ[p.id].name}: ${st.year<p.done?'building, ready '+p.done:'running'}`;
 (st.hexEv||[]).filter(e=>e.h===i).forEach(e=>t+=`<br><span class="${e.k==='held'?'green':'coral'}">${{fire:'Burned last year',flood:'Flooded last year',held:'Sea walls held last year'}[e.k]}</span>`);
 if(PLACE){const f=S.fitOf(PLACE,i,G.st),why=f[0]&&!S.occupied(st,i)?S.canBuild(st,PLACE,null,i):'';t+=f[0]?(S.occupied(st,i)?'<br><span class="mut">Already built on</span>':`<br><span class="${why?'coral':'green'}">${f[0]===2?'Best ground, +25%':'Works here'}${why?' · '+why:' · tap to build'}</span>${BEST.some(b=>b.i===i)?'<br><b class="amb">★ One of the three best spots</b>':''}${PWP(PLACE)?cutWhy(PLACE,i):''}`):`<br><span class="mut">Doesn't fit: ${f[1]}</span>`}
 return t}
function tipShow(e,html){const t=$('tip');t.innerHTML=html;t.hidden=false;const w=t.offsetWidth,h=t.offsetHeight;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+h>innerHeight-8)y=e.clientY-h-14;t.style.left=x+'px';t.style.top=y+'px'}
function tipHide(){$('tip').hidden=true}

// ---------------------------------------------------------------- a tile up close
function openTile(i){TILE=i;SEL=i;TW=0;showTab('tile')}
function floodOdds(h,T){return 0.01+0.04*Math.max(0,h.k*T-1.3)}
const oneIn=p=>p>=0.5?'every other year':`1 in ${Math.max(2,Math.round(1/p))} years`;
// IPCC AR6 WG1 SPM.6: how much more often a 1-in-10-year event (1850–1900) happens, by global warming level
const AR6X={hot:[[0,1],[1,2.8],[1.5,4.1],[2,5.6],[4,9.4]],rain:[[0,1],[1,1.3],[1.5,1.5],[2,1.7],[4,2.7]],dry:[[0,1],[1,1.7],[1.5,2.0],[2,2.4],[4,4.1]]};
function ar6(k,T){const t=AR6X[k];if(T<=0)return 1;for(let i=1;i<t.length;i++)if(T<=t[i][0]||i===t.length-1){const[a,x]=t[i-1],[b,y]=t[i];return x+(y-x)*(T-a)/(b-a)}}
const often=x=>`${x.toFixed(1)}× as often`;
function tile(){const st=G.st,h=HEX[TILE],T=TW?Math.max(2,st.T):st.T,lt=hexLT(h,T),p=st.proj.find(q=>q.h===TILE),R=h.reg?RG[h.reg]:null,[x,y]=[0,0];
 // the picture: the hex, its ground and what stands on it
 const ground=['cut',h.site==='city'?(TILE%2?'city2':'city1'):h.site==='oil'?'oil':h.site==='solar'?'solar':h.site==='wind'?'wind':GROUNDART[gOf(st,h)]||'grass'],pa=p&&st.year>=p.done?artOf(p):p?artOf(p):null;
 let svg=artSvg(pa&&pa[0]==='cut'?(p.burnY===st.year-1?['cut','fire']:pa):ground,0,-.32,1.08);
 if(pa&&pa[0]==='tile')svg+=artSvg(pa,0,-.32,.95,st.year<p.done?'opacity=".65"':'');
 if(TW)svg+=`<polygon points="${pts(0,-.32,.93)}" fill="${stepCol(lt)}" fill-opacity=".38"/>`;
 if(h.site==='coal')svg+=`<g transform="translate(0 .1) scale(1.15)">${siteGlyph(h,0,0)}</g>`;
 if(p&&!pa){const bld=st.year<p.done;svg+=`<rect x="-.36" y="${h.site?.42:-.18}" width=".72" height=".36" rx=".08" fill="#14110e" stroke="${bld?'#a39a8c':'#86b06f'}" stroke-width=".02" ${bld?'stroke-dasharray=".05 .035"':''}/><text x="0" y="${h.site?.67:.07}" text-anchor="middle">${BCODE[p.id]}</text>`}
 
 $('tsvg').innerHTML=svg;document.querySelectorAll('.tseg button').forEach(b=>b.classList.toggle('on',+b.dataset.tw===TW));
 // what warming does here
 const rows=[];
 if(h.site==='city'&&h.coast){const walls=[TILE,...h.nb].some(j=>st.proj.some(q=>q.h===j&&q.id==='walls'&&st.year>=q.done));rows.push(['Storm-surge floods',walls?`${oneIn(floodOdds(h,T))}, held by sea walls`:oneIn(floodOdds(h,T)),walls?'green':'coral'])}
 if(['boreal','savanna','tropical'].includes(gOf(st,h))||(p&&PJ[p.id].sink)){const P=PJ.boreal,ch=P.fire[0]+P.fire[1]*h.k*Math.max(0,T-1.5);rows.push(['Wildfire in planted forest',`${Math.round(ch*100)}% a year`,ch>0.04?'coral':''])}
 if(h.land&&h.g!=='icesheet')rows.push(['Hottest days, the 1-in-10-year kind',often(ar6('hot',T)),'coral']);
 if(h.land&&!['desert','icesheet'].includes(h.g))rows.push(['Heaviest rain, 1-in-10-year',often(ar6('rain',T)),'']);
 if(['farm','savanna','prairie','desert'].includes(h.g))rows.push(['Droughts that hurt crops, in drying regions',often(ar6('dry',T)),'coral']);
 if(h.g==='tundra'||h.g==='icesheet')rows.push([h.g==='tundra'?'Permafrost':'Ice sheet',lt>3?'thawing fast':lt>2?'thawing':'holding, for now',lt>2?'coral':'']);
 if(h.g==='seaice')rows.push(['Summer sea ice',T>=2?'gone at least once a decade':T>=1.5?'gone about once a century':'still there','coral']);
 rows.push(['Local warming',`${f1(lt/Math.max(T,0.01))}× the global average`,'']);
 const gs=!h.reg?null:G.coop?{used:st.proj.filter(q=>q.r===h.reg&&PJ[q.id].vre).length,free:S.slotsFree(st,h.reg)}:(s=>({used:s.used,free:s.tot-s.used}))(slots(st)),gg=S.gridG(st,TILE);
 // build here
 let build='';
 if(p){const P=PJ[p.id];build=`<div class="lab">On this hex</div><div class="onhex"><b>${P.name}</b><div class="bnotes">${st.year<p.done?(p.fires?'Regrowing after a fire, ':'Building, ')+'ready '+p.done:'Running since '+p.done}${S.fitOf(p.id,TILE,G.st)[0]===2&&p.id!=='protect'?' · best ground, +25%':''}${p.g!=null&&PWP(p.id)?` · built on a ${p.g} g grid`:''}${p.id==='protect'?` · cuts ${f2(P.landCut*p.m)} Gt a year of land emissions`:''}${P.sink?` · ${f2(p.stored)} Gt stored`:''}${p.id==='dacp'?(p.st!=null?` · its CO₂ store takes in ${Math.round(100*S.dacShare(st,p))}% of what was promised`:' · its CO₂ store is unproven until it runs'):''}</div><p class="bnotes">One project per hex.</p></div>`}
 else if(!h.reg&&!S.DEEP.has(TILE))build=`<div class="lab">Nothing to build here</div><p class="mut">${G.coop?'This hex is outside the three regions.':'Nothing can be built on ice or open ocean.'}</p>`;
 else{const fit=PROJ.filter(P=>S.fitOf(P.id,TILE,G.st)[0]).sort((a,b)=>S.fitOf(b.id,TILE,G.st)[0]-S.fitOf(a.id,TILE,G.st)[0]);
  build=`<div class="lab">Could go here</div><p style="margin:8px 0 0;font-size:14.5px">${fit.length?fit.map(P=>`${esc(P.name.split(',')[0])}${S.fitOf(P.id,TILE,G.st)[0]===2?' <span class="amb">(best ground)</span>':''}`).join(' · '):'Nothing fits this ground.'}</p>${gg!=null&&fit.some(P=>PWP(P.id))?`<p class="bnotes" style="margin-top:8px">${gridNote(TILE)}</p>`:''}<p class="bnotes" style="margin-top:10px">To build, choose <b>3 Build</b> at the top and pick a project first. Then the board shows where it can go.</p>`}
 const here=p&&st.year>=p.done?PJ[p.id]:null;
 $('tr').innerHTML=`<div class="lab">${G.coop?(R?esc(R.name)+(G.coop===h.reg?' (you)':' (AI)'):'Rest of world')+' · ':''}${h.la>=0?Math.round(h.la)+'°N':Math.round(-h.la)+'°S'} ${h.lo>=0?Math.round(h.lo)+'°E':Math.round(-h.lo)+'°W'}</div><h2>${esc(hexTitle(h))}</h2>
  <div class="sub">${esc([hexSub(h,false),gs?`${gs.used} of ${gs.used+Math.max(0,gs.free)} grid slots used ${G.coop?'in the region':'on the world grid'}`:''].filter(Boolean).join(' · '))}</div>
  <div class="tm"><div><b><span class="sw" style="background:${stepCol(lt)};height:30px;width:9px;vertical-align:-4px"></span>+${f1(lt)} °C</b><small>here, since 1850–1900${TW?' · at 2 °C global':''}</small></div><div><b>${here?(here.cut?'−'+f2(here.cut*(p.m||1))+' Gt':here.sink?'sink':here.id==='protect'?'−'+f2(here.landCut*p.m)+' Gt':'built'):h.site==='coal'?'coal':h.site==='oil'?'oil, gas':'—'}</b><small>${here?here.name.toLowerCase():h.site?'still burning here':'nothing built here yet'}</small></div>${gg!=null?`<div><b><span class="sw" style="background:${pwCol(gg)};height:30px;width:9px;vertical-align:-4px"></span>${gg} g</b><small>CO₂ per kWh on the local grid (${esc(S.GFROM[TILE])})</small></div>`:''}</div>
  <div class="lab" style="margin-top:8px">What warming does here${TW?' at 2 °C':''}</div><div class="rows">${rows.map(([a,b,c])=>`<div><span>${a}</span><span class="${c}">${b}</span></div>`).join('')}</div><p class="bnotes" style="margin-top:6px">Compared with 1850–1900. Extremes from IPCC AR6 (SPM.6), at the global level of warming.</p>
  <div class="build">${build}</div>`}

// ---------------------------------------------------------------- research
function stageBars(id){const T=TC[id],t=G.st.tech[id];return[0,1,2,3].map(s=>{const w=s<t.stage||t.stage>=3?100:s===t.stage?Math.min(90,100*t.yrs/Math.max(1,T.minY[s])):0;return`<i><b class="${s===t.stage&&t.funded?'a':''}" style="width:${w}%"></b></i>`}).join('')}
// ---------------------------------------------------------------- policies
const rulesShown=st=>RULES.filter(R=>!R.needs||st.tech[R.needs[0]].stage>=R.needs[1]||st.rules[R.id].lvl);
function policies(){const st=G.st,base=plan(),na=noAct(),sn=supportNext(st),n=nextInc(st),on=RULES.filter(R=>st.rules[R.id].lvl);
 const row=R=>{const lv=st.rules[R.id].lvl,off=ruleFx(R.id,0),cur=ruleFx(R.id,lv),best=R.levels.length-1,hi=ruleFx(R.id,Math.max(lv,1)),dT=(lv?cur.T:hi.T)-off.T,dE=((lv?cur.E35:hi.E35)??0)-(off.E35??0),up=R.upkeep[Math.max(lv,1)];
  const bar=(v,max,bad)=>`<div class="bar"><b class="${bad?'o':''}" style="width:${clamp(Math.abs(v)/max*100,2,100)}%"></b></div>`;
  return`<div class="prow${lv?' on':''}"><div><div class="n">${R.name}</div><div class="d">${R.aff}</div></div><div class="lv">${R.levels.map((l,i)=>`<button data-rule="${R.id}:${i}" class="${i===lv?'on':''}">${l}</button>`).join('')}</div>
   <div class="fx"><span class="fxl">Warming ${HZ()}</span>${sgn(dT)} °C${bar(dT,0.12,dT>0)}</div><div class="fx"><span class="fxl">Emissions 2035</span>${sgn(dE,1)} Gt${bar(dE,4,dE>0)}</div><div class="fx"><span class="fxl">Support</span>−${up} a year${bar(up,5,true)}</div></div>`};
 $('po').innerHTML=nb(`${stepStrip('rules')}<div class="lab">Policies · ${yrLab(st)}</div><h2 class="serif">Your rules and builds take ${HZ()} to ${f2(base.T)} °C. With no action: ${f2(na.T)} °C.</h2>
 <div class="pgrid"><div><div class="phead"><div class="lab">Rule · what it does</div><div class="lab">Level</div><div class="lab">Warming in ${HZ()}</div><div class="lab">Emissions 2035</div><div class="lab">Support</div></div>${rulesShown(st).map(row).join('')}
  <p class="mut" style="font-size:12.5px;margin-top:10px">Effects compare the rule's level (or its first level, while off) against off, from 8 runs of your current plan. Rules take two years to bite.</p></div>
  <div class="side"><div class="lab">Rules in force · ${on.length}</div>
   <div class="card"><div class="lab">Public support next year</div><div class="big" style="margin:6px 0">${Math.round(sn.next)}</div><div class="rows">${partsRows(sn.parts)}</div>${lockedRules(st).length?`<p class="coral" style="font-size:12.5px;margin:8px 0 0">Locked until support is back to 20: ${lockedRules(st).map(k=>RU[k].name.toLowerCase()).join(', ')}</p>`:''}</div>
   <div class="card"><div class="lab">Budget next year</div><div class="big" style="margin:6px 0">$${Math.round(moneyNext(st))}bn</div><div class="rows"><div><span>Governments, at support ${Math.round(n.sp)}</span><span>$${Math.round(n.contrib)}bn</span></div><div><span>Carbon tax, 8% of revenue</span><span>$${Math.round(n.tax)}bn</span></div><div><span>Climate finance</span><span>$${Math.round(n.finance)}bn</span></div><div><span>Research, paid up front</span><span class="coral">−$${Math.round(n.rc)}bn</span></div>${n.fund?`<div><span>Transition fund for workers</span><span class="coral">−$${n.fund}bn</span></div>`:''}${st.rules.sai.lvl?`<div><span>Solar geoengineering</span><span class="coral">−$20bn</span></div>`:''}${n.pen?`<div><span>Recession or clean-up</span><span class="coral">−$${Math.round(n.pen)}bn</span></div>`:''}<div><span>Carried over</span><span>$${Math.round(Math.min(CFG.bankCap,st.money))}bn</span></div></div></div></div></div>
 <div class="pnums"><div><b>${sgn(base.T-na.T)} °C</b><small>your plan against no action, in ${HZ()}</small></div><div><b>${base.y15?base.y15:'not by '+HZ()}</b><small>the year your plan spends the 1.5 °C budget</small></div><div><b>−${sn.up} a year</b><small>public support your rules use up</small></div></div>`)}

// ---------------------------------------------------------------- overlays: intro, moments, year review, ending, log, help
const nb=h=>h.replace(/(\d) (°C|Gt)/g,'$1&nbsp;$2');
function overlay(html,cls=''){$('ovc').innerHTML=nb(html);$('ov').hidden=false;$('ov').className='ov '+cls;tipHide();const b=$('ov').querySelector('button.pri:not(:disabled),button.cream')||$('ov').querySelector('button');if(b)b.focus({preventScroll:true});topbar&&G&&topbar()}
function closeOverlay(){$('ov').hidden=true;$('ovc').innerHTML=''}
function intro(){overlay(`<div class="intro"><div><div class="lab">A climate strategy game · grey-box</div><h1 class="serif">Half a Degree</h1><p class="mut" style="max-width:46ch">The final game's screens in plain shapes, on the M0 sim with hexes as places to build. 2027 to 2100, a year at a time to 2050 and five years at a time after: keep warming down without losing the people the planet feeds.</p>
 <div class="menu">${G?`<button data-ov="continue"><span>Continue</span><span class="mut">${G.st.year} · ${f2(G.st.T)} °C</span></button>`:''}<button data-ov="new" class="${G?'':'pri'}"><span>New game</span><span>${G?'':'→'}</span></button><button data-ov="help"><span>How it works</span><span class="mut">two minutes</span></button></div></div><canvas id="icanvas" width="128" height="128"></canvas></div>`,'full');
 const c=$('icanvas'),g=new GFX.Globe(128,58,{rim:true}),off=document.createElement('canvas');off.width=off.height=128;g.render(off.getContext('2d'),0,0,30,'anom',1.42,null,{lon:-10,dec:0});c.getContext('2d').drawImage(off,0,0)}
function help(){overlay(`<div class="panel"><div class="lab">How it works</div><h2 class="serif">2027 to 2100: one year at a time to 2050, then five</h2><ul>
 <li><b>Planet:</b> the warming globe inside the doughnut. Outer wedges are planetary boundaries you're overshooting; inner wedges are people falling short. Dotted outlines are where no action would leave them in 2050 (in 2100 once you're past 2050).</li>
 <li><b>Each year has three steps</b>, shown at the top: 1 Rules, 2 Research, 3 Build. Each step opens as a popup with one decision at a time. Close a popup to look around; tap the step to come back to it.</li>
 <li><b>Rules</b> change how the whole world runs. Each one uses up public support every year; support sets how much governments pay you.</li>
 <li><b>Public support</b> can run out. Then the rule using the most support switches off and stays locked until support is back to 20. Workers who lose fossil jobs, and flood or fire damage left unrepaired, pull support down. Clean projects (best next to where jobs were lost), the transition fund, the carbon dividend and repairs win it back. Lens 6 shows the jobs.</li>
 <li><b>Research</b>: you have three labs (a fourth can be earned). Each works on one track for $30bn a year and speeds it to its next stage; money never beats the minimum years. Some tracks open new ground on the board, forks keep both sides open, and building makes every kind of project cheaper (learning by doing).</li>
 <li><b>Tipping points</b>: every world hides its own threshold for each tipping element inside the published range. Pass one and it tips for good: a full-screen moment, changed hexes, and a decision. The Budget view (C) shows how close the road runs to each.</li>
 <li><b>Build</b>: pick a project first, then the board lights up where it can go. Brighter hexes cut more: best ground (+25%) and, for clean power, a dirtier local grid. Some neighbours help or hurt.</li>
 <li><b>Local power grids</b>: every hex sits on a grid with a real carbon intensity (Ember’s data for the nearest country; ${S.GWORLD} g CO₂ per kWh on average). Wind, solar, nuclear, geothermal and hydro cut in step with the grid they replace, so they cut most on coal. Heat pumps are the other way round. Grids get cleaner as rules bite and as you build next door.</li>
 <li><b>Planet and Board</b> are two views of the same world: switch with the buttons at the top, or B. On the board, scrolling only zooms. Tap a hex to look at it up close. ${G&&G.coop?'Lenses 1–7 show regions, biomes, local power grids, local warming, where the smoke comes from, risk and jobs.':'Lenses 1–6 show biomes, local power grids, local warming, where the smoke comes from, risk and jobs.'}</li>
 <li><b>End the year</b>: projects finish, the Earth responds, and some years bring a decision. Then the year in review. After 2050 each turn is five years.</li></ul>
 <p class="mut" style="font-size:13px">Grey-box: plain colours on purpose. Numbers are approximate game numbers and meant to be argued with.</p><div class="macts" style="margin-top:16px"><button class="pri" data-ov="close">Got it</button></div></div>`)}
function moment(){const p=G.st.pending;overlay(`<div class="yrchip"><span class="sw" style="background:${stepCol(G.st.T)}"></span>${G.st.year-1} · ${f2(G.st.T)} °C</div><div class="moment"><div class="lab"><span style="color:var(--coral)">●</span> Decision needed</div><h2 class="serif">${esc(p.text)}</h2><div class="macts">${p.opts.map(([l,k],i)=>`<button class="${i===0?'cream':''}" data-choice="${k}">${esc(l)}</button>`).join('')}</div></div>`,'full')}
function ending(){const st=G.st,na=noAct(),D=S.doughnut(st),over=D.outer.filter(([,v])=>v>0).length,tp=S.TIPEL.filter(e=>e.id!=='coral'&&st.tip.at[e.id]!=null);overlay(`<div class="moment"><div class="lab">${CFG.end}</div><h2 class="serif">The world ends the game at ${f2(st.T)} °C. With no action it would have been ${f2(na.T)} °C.</h2>
 <div class="mnums"><div><b>${sgn(st.T-na.T)} °C</b><small>your difference to warming</small></div><div><b>${f1(st.E)} Gt</b><small>net CO₂ a year in ${CFG.end}</small></div><div><b>${over} of 9</b><small>planetary boundaries still overshot</small></div><div><b>${tp.length}</b><small>tipping elements tipped${tp.length?': '+tp.map(e=>e.name.toLowerCase()).join(', '):''}</small></div></div>
 ${revealBlock()}<div class="macts"><button class="cream" data-ov="close">Look around</button><button data-ov="log">Read the log</button><button data-ov="new">New game</button></div></div>`,'full')}
function logView(){const st=G.st;overlay(`<div class="panel"><div class="lab">Log · seed ${G.seed}</div><h2 class="serif">Everything that happened</h2><div class="loglist">${st.log.slice().reverse().map(l=>`<div class="${l.e?'e':''}"><b>${l.y}</b>${esc(l.t)}</div>`).join('')}</div>
 <div class="macts" style="margin-top:14px"><button class="pri" data-ov="close">Close</button><button data-ov="copy">Copy the log</button><span class="mut" id="copied"></span></div></div>`)}

// ---------------------------------------------------------------- regions, modes and the new game screen
const pct=v=>(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v*100))+'%';
const mix=(a,b,t)=>{const p=s=>[1,3,5].map(k=>parseInt(s.slice(k,k+2),16)),A=p(a),B=p(b);return'#'+A.map((v,k)=>Math.round(v*t+B[k]*(1-t)).toString(16).padStart(2,'0')).join('')};
const REST_COL='#4a443d';
const TURN={'Leader':'Spends a big share of a big budget on clean projects.','Willing but broke':'Spends most of its money on clean projects, but has little money.','Growth first':'Builds a little clean power, and more as clean power spreads around the world.','Extractor':'Builds almost nothing clean. Its commitment only moves at the five-yearly summits, as warming bites.'};
const regTag=r=>!r?'rest of world':!G||!G.coop?'yours to plan':G.coop===r?'yours':'AI · '+G.st.coop.reg[r].arch.toLowerCase();
function regChip(h){if(G&&!G.coop){const g=S.gridG(G.st,h.i);return g==null?'':`<div class="creg"><i style="background:${pwCol(g)}"></i>Local grid · ${g} g CO₂/kWh · ${esc(S.GFROM[h.i])}</div>`}const r=h.reg;return`<div class="creg"><i style="background:${r?BREG[r]:REST_COL}"></i>${r?RG[r].name:'Rest of world'} · ${r?regTag(r):'no one plans here'}</div>`}
// one label per patch of a region (5+ hexes), at the hex nearest its middle
function regionLabels(){const out=[],seen=new Set(),ok=h=>h.land&&!(h.g==='icesheet'&&!h.reg);
 HEX.forEach(h=>{if(!ok(h)||seen.has(h.i))return;const key=h.reg||'',comp=[],q=[h.i];seen.add(h.i);
  while(q.length){const i=q.pop();comp.push(i);(HEX[i].nb||[]).forEach(j=>{if(j==null)return;const n=HEX[j];if(ok(n)&&!seen.has(j)&&(n.reg||'')===key){seen.add(j);q.push(j)}})}
  if(comp.length<(key?5:6))return;let cx=0,cy=0;comp.forEach(i=>{const[x,y]=hc(HEX[i]);cx+=x;cy+=y});cx/=comp.length;cy/=comp.length;
  let best=comp[0],bd=1e9;comp.forEach(i=>{const[x,y]=hc(HEX[i]),d=(x-cx)**2+(y-cy)**2;if(d<bd){bd=d;best=i}});out.push({reg:key,i:best,n:comp.length})});return out}
function labelsSvg(){if(!G||!G.coop)return'';let s='';REGLAB.forEach(L=>{const[x,y]=hc(HEX[L.i]),name=L.reg?RG[L.reg].name.toUpperCase()+(G.coop===L.reg?' · YOU':''):'REST OF WORLD',w=name.length*(L.reg?.47:.37)+.8;
 s+=`<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><rect x="${(-w/2).toFixed(2)}" y="-.5" width="${w.toFixed(2)}" height="1" rx=".5" fill="${L.reg?BREG[L.reg]:'#2a2520'}" stroke="${L.reg&&G.coop===L.reg?'#fff':'none'}" stroke-width=".08"/><text class="rlab${L.reg?'':' rw'}" y=".22" text-anchor="middle">${name}</text></g>`});return s}
function regLegend(){const c=G.coop;$('kregh').textContent=c?'Regions':'The world grid';
 if(!c){const sl=slots(G.st),coal=HEX.filter(h=>h.site==='coal'),run=coal.filter(h=>!G.st.proj.some(p=>p.h===h.i&&p.id==='retire'&&G.st.year>=p.done)).length;
  $('kreg').innerHTML=`<span><i style="background:#f0b45a"></i>Wind and solar<em>${sl.used} of ${sl.tot} slots</em></span><span><i style="background:#1d1d1d;box-shadow:inset 0 0 0 1px #8a8a8a"></i>Coal plants running<em>${run} of ${coal.length}</em></span>`}
 else $('kreg').innerHTML=REGIONS.map(R=>`<span><i style="background:${BREG[R.id]}"></i>${R.name}${c?(c===R.id?' <b>YOU</b>':' <em style="margin-left:6px;padding:0">AI</em>'):''}<em>${HEX.filter(h=>h.reg===R.id&&h.land).length}</em></span>`).join('')+`<span><i style="background:repeating-linear-gradient(45deg,#4a443d 0 3px,#2a2520 3px 6px)"></i>Rest of world<em>${HEX.filter(h=>!h.reg&&h.land).length}</em></span>`;
 const ln=$('lensname');if(ln)ln.textContent=LENSN[LENS]}
function ghostsSvg(){const st=G.st;if(!G.coop||!st.coop||PLACE)return'';let s='';const n={};
 (st.coop.plans||[]).forEach(p=>{n[p.r]=(n[p.r]||0)+1;const[x,y]=hc(HEX[p.h]),c=BREG[p.r];s+=`<polygon points="${pts(x,y,.84)}" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-width=".11" stroke-dasharray=".22 .14"/><circle cx="${(x+.5).toFixed(2)}" cy="${(y-.55).toFixed(2)}" r=".3" fill="${c}"/><text class="gnum" x="${(x+.5).toFixed(2)}" y="${(y-.42).toFixed(2)}" text-anchor="middle">${n[p.r]}</text>`});return s}
// mode chip and the "your world" popup
function modeChip(){const m=$('mode');if(!G){m.hidden=true;return}m.hidden=false;
 m.innerHTML=G.coop?`<i style="background:${BREG[G.coop]}"></i><span><b>You: ${RG[G.coop].name}</b><small>co-op · the AI runs the others</small></span>`:`<i style="background:radial-gradient(circle at 35% 35%,#9cc6d8,#4f8aa6 55%,#3f7a4a)"></i><span><b>Whole world</b><small>solo · one world, no regions</small></span>`}
function regCard(R,W,co,me,live){const a=W[R.id],on=co&&me===R.id;
 return`<button class="ngc${on?' on':''}" ${live?'disabled':`data-ng="reg:${R.id}" ${co?'':'disabled'}`}><div class="ngch"><i style="background:${BREG[R.id]}"></i><b>${R.name}</b><span class="tag">${co?(on?'You':'AI · '+a.arch):'Yours'}</span></div><p>${esc(R.blurb)}</p>
 <div class="ngfig">${co?`<div><b>$${Math.round(live&&!on?a.money:a.budget)}bn</b><small>${live&&!on?'to spend now':'budget a year'}</small></div><div><b>${on?'yours':pct(a.commit)}</b><small>commitment</small></div>`:''}<div><b>${Math.round(a.fossil*100)}%</b><small>income from fossil fuels</small></div><div><b class="pips">${'●'.repeat(a.expo)}<s>${'●'.repeat(5-a.expo)}</s></b><small>exposure to warming</small></div></div>
 <div class="ngland">${a.hexes} land hexes · ${a.oil} oil fields · ${a.coal} coal · ${a.desert} desert · ${a.trop} rainforest · ${a.coastCities} coastal cities</div>
 ${co?`<div class="ngturn">${on?'You set its rules, spend its budget and build on its land.':TURN[a.arch]}</div>`:''}</button>`}
function miniMap(sel,mode){let s='';HEX.forEach(h=>{const[x,y]=hc(h),col=mode==='power'?(h.land&&S.GBASE[h.i]!=null?pwCol(S.GBASE[h.i]):!h.land?'#1b2533':'#3a3f46'):!h.land?'#1b2533':h.reg?(sel&&sel!==h.reg?mix(BREG[h.reg],'#1b1916',.38):BREG[h.reg]):h.g==='icesheet'?'#3a3f46':REST_COL;s+=`<polygon points="${pts(x,y,.96)}" fill="${col}"/>`});
 return`<svg class="ngmap" viewBox="${WORLD.x} ${WORLD.y+.4} ${WORLD.w} ${WORLD.h-2}" role="img" aria-label="Which hexes belong to which region">${s}</svg>`}
function pNewGame(){if(!NG.seed)NG.seed=(Date.now()%100000)|0;const W=S.rollWorld(NG.seed),co=NG.mode==='coop',st0=S.newState(NG.seed);
 const smoke=!co?[['Fossil fuels',REGIONS.reduce((s,R)=>s+R.e0,0)+st0.rest,'#9a7046',null],['Land',st0.land,'#7f9a62',null]]:[...REGIONS.map(R=>[R.name+(co&&NG.me===R.id?' (you)':''),R.e0,BREG[R.id],co&&NG.me!==R.id?W[R.id].commit:null]),['Rest of world',st0.rest,REST_COL,null]],mx=Math.max(...smoke.map(x=>x[1]));
 const ai=REGIONS.filter(R=>!co||R.id!==NG.me),wc=ai.reduce((s,R)=>s+R.e0*W[R.id].commit,0)/ai.reduce((s,R)=>s+R.e0,0);
 const draw=!co?['Solo','one budget of about $300bn a year, one public, every hex, and no regions. Where you build matters through the ground and each hex’s local power grid.']:wc<-0.08?['A hard draw','the regions that make the most smoke are the least committed.']:wc>0.12?['A kind draw','the big emitters are already willing to act.']:['A fair draw','some neighbours will help, some won’t.'];
 overlay(`<div class="ng"><div><div class="lab">Half a Degree · grey-box</div><h1 class="serif">New game</h1>
 <div class="lab">1 · How do you want to play?</div><div class="ngmodes">
  <button class="ngm${co?'':' on'}" data-ng="mode:solo"><b>The whole world</b><span>You run the whole planet: one budget, one public, every hex, no regions. It asks: can it be done?</span><em>Solo · god mode</em></button>
  <button class="ngm${co?' on':''}" data-ng="mode:coop"><b>One region, with AI neighbours</b><span>You run one region. The AI runs the other two, each with its own budget and commitment. It asks: why isn't it being done?</span><em>Co-op</em></button></div>
 <div class="lab">2 · When does it start?</div><div class="ngyears"><button class="on">2027 · Now</button><button disabled>1990 · later</button><button disabled>1850 · later</button></div>
 <div class="lab">3 · World seed</div><div class="ngseed"><input id="ngseed" inputmode="numeric" aria-label="World seed" value="${NG.seed}"><button data-ng="reroll">New seed</button></div>
 <p class="ngdraw">The ground is the real Earth. ${co?'The seed rolls each region’s budget and commitment, and the year-to-year luck.':'The seed rolls the year-to-year luck.'}</p>
 <div class="lab">CO₂ a year now${co?', by who makes it':''}</div><div class="ngsmoke">${smoke.map(([n,v,c,cm])=>`<div><span>${esc(n)}</span><i style="width:${(v/mx*100).toFixed(0)}%;background:${c}"></i><em>${f1(v)} Gt</em></div>`).join('')}</div>
 <p class="ngdraw"><b>${draw[0]}:</b> ${draw[1]}</p>
 <div class="ngacts"><button data-ng="back">Back</button><button class="pri" data-ng="start">${co?`Start as ${RG[NG.me].name}`:'Start: the whole world'} →</button></div></div>
 <div>${co?`<div class="lab">4 · Pick your region</div>${miniMap(NG.me)}<div class="ngcards">${REGIONS.map(R=>regCard(R,W,co,NG.me,false)).join('')}</div>
 <p class="ngdraw">Grey hexes are the rest of the world. Nobody plans there; its emissions follow their own path.</p>`:worldBlurb()}</div></div>`,'full')}
function pWorld(){const st=G.st,co=!!G.coop,W=co?st.coop.reg:S.rollWorld(G.seed);
 gp({step:`Your world · seed ${G.seed}`,title:co?`You run ${RG[G.coop].name}. The AI runs the other two.`:'You run the whole world.',text:co?'Your rules apply in your region only. You spend your region’s budget, and can pay for clean projects on other regions’ land as climate finance (+25%).':'One budget, one public, every hex, no regions. Where you build matters through the ground and the local power grid.',
  body:!co?worldBlurb():`${miniMap(G.coop)}<div class="ngcards" style="grid-template-columns:repeat(3,minmax(0,1fr))">${REGIONS.map(R=>regCard(R,W,co,G.coop,true)).join('')}</div>`,acts:`<button data-ov="new">New game…</button><button class="pri" data-g="close">Back to ${st.year}</button>`});$('ovc').querySelector('.gp').style.width='min(1040px,96vw)'}
function pPlans(){const st=G.st,c=st.coop;G.step='plans';const ai=REGIONS.filter(R=>R.id!==c.me);
 gp({step:`Step 0 · Their plans · ${st.year}`,title:`What the other regions plan for ${st.year}`,text:'They build these when you end the year. On the board they show as numbered dashed hexes in their colour. You can take a spot first, or pay for clean projects on their land as climate finance (+25%).',
  body:ai.map(R=>{const a=c.reg[R.id],pl=c.plans.filter(p=>p.r===R.id);return`<div class="aiblk"><div class="ngch"><i style="background:${BREG[R.id]}"></i><b>${R.name}</b><span class="tag">AI · ${a.arch}</span></div><div class="mut" style="font-size:13px;margin:4px 0 6px">Commitment ${pct(a.commit)} · $${Math.round(a.money)}bn to spend · ${Math.round(a.fossil*100)}% of income from fossil fuels</div>${pl.length?`<ol class="glist">${pl.map(p=>`<li>${PJ[p.pid].name.split(',')[0]} on ${esc(hexTitle(HEX[p.h]))} · $${p.cost}bn</li>`).join('')}</ol>`:'<p class="mut" style="margin:0;font-size:13.5px">Plans nothing clean this year.</p>'}</div>`}).join(''),
  acts:`<button data-g="close">See them on the board</button><button class="pri" data-g="next:plans">Next: your rules →</button>`})}
// floating panels fold away; research and policies open as sheets over the map
let COL={stats:false,lens:false,regs:false,pl:false,pr:false,key:true};try{Object.assign(COL,JSON.parse(localStorage.getItem('hadCol')||'{}'))}catch(e){}
if(innerWidth<1300)Object.assign(COL,{regs:true,pl:true,pr:true,key:true});
function applyCol(){if($('s-planet'))$('s-planet').classList.toggle('rv',!!REV&&!COL.rv);Object.entries({stats:'hudl',lens:'fp-lens',regs:'fp-regs',pl:'fp-pl',pr:'fp-pr',key:'fp-key',rv:'fp-rv'}).forEach(([k,id])=>{const e=$(id);if(!e)return;e.classList.toggle('folded',!!COL[k]);const b=e.querySelector('[data-col]');if(b)b.setAttribute('aria-expanded',String(!COL[k]))})}

// ---------------------------------------------------------------- the guided year: one decision per popup
const STEPN={plans:0,rules:1,research:2,build:3};
const stepLab=k=>`Step ${STEPN[k]} of 3 · ${{plans:'Their plans',rules:'Rules',research:'Research',build:'Build'}[k]} · ${yrLab(G.st)}${G.coop?' · '+RG[G.coop].name:''}`;
function toast(t){$('toastt').textContent=t;$('toast').hidden=false;clearTimeout(TT);TT=setTimeout(()=>$('toast').hidden=true,3200)}
function gp({step='',title,text='',body='',acts='',back=''}){overlay(`<div class="gp"><div class="gphead"><span class="gstep">${step}</span><button class="gx" data-g="close" aria-label="Close and look around">×</button></div><h2 class="serif">${title}</h2>${text?`<p class="gtext">${text}</p>`:''}${body}<div class="gacts">${back?`<button class="back" data-g="${back}">← Back</button>`:''}${acts}</div></div>`,'soft')}
function pWelcome(){const st=G.st,co=G.coop;gp({step:co?`Welcome · co-op · you are ${RG[co].name}`:'Welcome · the whole world',title:`It's ${st.year}. The world is ${f2(st.T)} °C warmer than in 1850–1900.`,
 text:co?`You run ${RG[co].name}: its rules, its budget and its land (the hexes with its colour on the board). The AI runs the other two regions, each with its own budget and commitment. You have until ${CFG.end} to keep warming down without leaving people short of food, health, energy or income: a year at a time to 2050, then five years at a time.`:`You run the whole world: one budget, one public, every hex. You have until ${CFG.end} to keep warming down without leaving people short of food, health, energy or income: a year at a time to 2050, then five years at a time.`,
 body:`<p style="margin:0 0 6px">Each year asks one thing at a time:</p><ol class="gol" start="${co?0:1}">${co?'<li><b>Their plans:</b> what the AI regions will build</li>':''}<li><b>Rules</b> that change how ${co?'your region':'the whole world'} runs</li><li><b>Research</b>: put your labs on new technology</li><li><b>Build</b> projects in real places on the board</li></ol><p class="gnote">Then the Earth responds. You can close any popup to look around; the steps stay at the top. ${co?'The board starts on the Regions lens, so you can see who runs which hexes.':'Lens 2, Power, shows each hex’s local grid: clean power cuts most where it replaces coal.'}</p>`,
 acts:`<button data-g="close">Look around first</button><button class="pri" data-g="start">${co?'Start: their plans':'Start with the rules'} →</button>`})}
// step 1: rules
function pRules(){G.step='rules';closeOverlay();showTab('policies')}
function pRulesList(){const st=G.st,sn=supportNext(st),on=RULES.filter(R=>st.rules[R.id].lvl);G.step='rules';
 gp({step:stepLab('rules'),title:`Any rules to change in ${yrLab(st)}?`,text:G.coop?`Your rules apply in ${RG[G.coop].name} only. Each one uses up some public support every year it stays on, and support decides how much money your government gives you.`:'Rules change how the whole world runs. Each one uses up some public support every year it stays on, and support decides how much money governments give you.',
  body:`<div class="gfacts"><div><b>${on.length} of ${rulesShown(st).length}</b><small>rules on</small></div><div><b>${Math.round(st.mandate)} → ${Math.round(sn.next)}</b><small>public support next year</small></div><div><b>${f2(plan().T)} °C</b><small>where your plan leads in ${HZ()}</small></div></div><div class="lab" style="margin:0 0 4px">Next year's support, as things stand</div><div class="rows">${partsRows(sn.parts)}</div>${lockedRules(st).length?`<p class="coral" style="font-size:13.5px;margin:10px 0 0">Support ran out, so ${lockedRules(st).map(k=>RU[k].name.toLowerCase()).join(' and ')} ${lockedRules(st).length>1?'are':'is'} locked off until support is back to 20.</p>`:''}`,
  acts:`<button data-g="pickRule">Change a rule</button><button class="pri" data-g="next:rules">${on.length?'Keep these':'No changes'} · next: research →</button>`})}
function pPickRule(){const st=G.st;gp({step:stepLab('rules'),title:'Which rule?',text:'Pick one to see its options and what each would do.',
 body:`<div class="gl">${rulesShown(st).map(R=>{const l=st.rules[R.id].lvl;const lk=(st.locked||{})[R.id],gain=R.id==='div'||R.id==='fund';return`<button class="gi${l?' on':''}" data-g="rule:${R.id}"><span><span class="n">${R.name}${lk?' <span class="coral" style="font-weight:600">· locked</span>':''}</span><span class="s">${R.aff}</span></span><span class="r"><b>${R.levels[l]}</b>${lk?'until support is back to 20':gain?(R.id==='div'?'adds support':'costs money, adds support'):l?`−${R.upkeep[l]} support a year`:`−${R.upkeep[1]} a year if on`}</span></button>`}).join('')}</div><button class="glink" data-g="tab:policies">See every rule side by side →</button>`,back:'rules'})}
function pRule(id){const st=G.st,R=RU[id],lv=st.rules[id].lvl,off=ruleFx(id,0);
 const opt=l=>{const f=ruleFx(id,l),old=st.rules[id].lvl;st.rules[id].lvl=l;const m=moneyNext(st),sp=supportNext(st).next;st.rules[id].lvl=old;
  const lk=l>0&&(st.locked||{})[id],jl=jobsLine(id,l),rd=l===lv?0:roadDelta(c=>{c.rules[id]={lvl:l,since:c.year}},'rule:'+id+':'+l);return`<button class="gi${l===lv?' on':''}" data-g="lvl:${id}:${l}" ${lk?'disabled':''}><span><span class="n">${R.levels[l]}${l===lv?' · now':''}</span><span class="s">Warming in ${HZ()}: ${f2(f.T)} °C${l?` (${sgn(f.T-off.T)} against off)`:''} · emissions in 2035: ${f1(f.E35??0)} Gt${l!==lv?` · ${roadLine(rd)}`:''}${jl?`<br>${jl}`:''}</span></span><span class="r">${lk?'<b class="coral">Locked</b>until support is back to 20':`<b>${R.upkeep[l]?'−'+R.upkeep[l]+' support a year':l?'uses no support':'no support used'}</b>next year: support ${Math.round(sp)}, budget $${Math.round(m)}bn`}</span></button>`};
 gp({step:stepLab('rules'),title:R.name,text:`${R.aff} Rules take about two years to bite.`,body:`<div class="gl">${R.levels.map((_,l)=>opt(l)).join('')}</div><p class="gnote">Warming and emissions come from 8 runs of your current plan, with only this rule changed.</p>`,back:'pickRule'})}
// step 2: research
// step 3: build — choose the project first, then the place
const SECTORS=[{id:'power',secs:['Power'],name:'Clean power',d:'Wind, solar, nuclear, geothermal, dams and grids, or close coal plants'},
 {id:'land',secs:['Land'],name:'Forests and land',d:'Plant new forests, or protect the ones still standing'},
 {id:'meth',secs:['Methane'],name:'Methane',d:'Quick, cheap cuts at oil and gas fields'},
 {id:'homes',secs:['Buildings','Industry'],name:'Homes and industry',d:'Heat pumps, and green steel once its research is ready'},
 {id:'people',secs:['Access','Adaptation'],name:'People',d:'Power for people who have none, and sea walls for coastal cities'},
 {id:'removal',secs:['Removal'],name:'Carbon removal',d:'A small help after deep cuts: capture plants, which soon run out of places to store CO₂, or rock dust and biochar on farmland'}];
function jobsLine(id,l){const st=G.st;if(!l)return'';const w=S.workers(st),mine=G.coop?[G.coop]:REGIONS.map(R=>R.id),sum=k=>mine.reduce((a,r)=>a+w[r][k],0),fmt=v=>v>=0.1?`${v.toFixed(1)} million`:`${Math.round(v*1000)} thousand`;
 if(id==='coal'){const c=sum('coal');return c>0.01?`<span class="coral">Jobs: about ${fmt(Math.min(c,0.05*S.WK.coal*Object.keys(st.work||{}).filter(i=>mine.includes(HEX[i].reg)&&st.work[i].coal>0.01).length))} coal workers a year lose their jobs</span>`:''}
 if(id==='eff'){const c=sum('eng');return c>0.01?`<span class="coral">Jobs: engine-plant workers lose about ${fmt(0.02*S.WK.eng*Object.keys(st.work||{}).filter(i=>mine.includes(HEX[i].reg)&&st.work[i].eng>0.01).length)} jobs a year</span>`:''}
 if(id==='price')return'<span class="coral">Jobs: oil and gas jobs shrink as demand for them falls</span>';
 if(id==='fund')return`<span class="green">Jobs: takes ${l===1?'0.5':'1'} million displaced workers a year back into work</span> · now displaced: ${fmt(mine.reduce((a,r)=>a+w[r].disp,0))}`;
 if(id==='div')return st.rules.price.lvl?'':'<span class="coral">Needs the carbon tax on to do anything</span>';return''}
function projState(pid){if(pid==='repair'){const st=G.st,d=Object.keys(st.dmg||{}).filter(i=>!G.coop||HEX[i].reg===G.coop),ok=d.filter(i=>!S.canBuild(st,'repair',null,+i)).length;return{fit:d.length,ok,best:0,why:d.length?(ok?'':'Already being repaired'):'Nothing is damaged right now'}}const st=G.st,why={};let fit=0,ok=0,best=0;HEX.forEach(h=>{const f=S.fitOf(pid,h.i,G.st)[0];if(!f||S.occupied(st,h.i))return;fit++;const w=S.canBuild(st,pid,null,h.i);if(w)why[w]=(why[w]||0)+1;else{ok++;if(f===2)best++}});
 return{fit,ok,best,why:Object.entries(why).sort((a,b)=>b[1]-a[1])[0]?.[0]||(fit?'':'No free place fits')}}
function effText(P,m=1){return P.id==='protect'?`cuts up to ${f2(P.landCut*0.4)} Gt a year of land emissions`:P.cut?`cuts ${f2(P.cut*m)} Gt CO₂ a year`:P.sink?`takes up to ${f2(P.sink*m)} Gt CO₂ a year back`:P.slots?'adds 2 grid slots for wind and solar':P.remove?'takes CO₂ back out of the air':P.energy?'energy access for 100 million people':P.adapt?'guards a coastal city against floods':P.methCut?'cuts methane fast':P.repair?'clears flood or fire damage and wins back support':''}
function pBuild(note){if(SHEET){SHEET=null;showTab('board')}else if(TAB!=='board')showTab('board');const st=G.st,mine=st.proj.filter(p=>p.y===st.year&&p.h!=null);G.step='build';
 gp({step:stepLab('build'),title:mine.length?'Build anything else?':`Build anything in ${st.year}?`,text:G.coop?`Pick a project first. Then the board lights up where it can go: your own land, or other regions' land as climate finance (+25%).`:'Pick a project first. Then the board lights up where it can go, and you choose the place.',
  body:`${note?`<p class="gok">${esc(note)}</p>`:''}<div class="gfacts"><div><b>$${Math.round(st.money)}bn</b><small>to spend this year</small></div><div><b>${mine.length}</b><small>started this year</small></div><div><b>${st.proj.filter(p=>st.year<p.done).length}</b><small>still being built</small></div></div>${mine.length?`<div class="rows">${mine.map(p=>`<div><span>${PJ[p.id].name.split(',')[0]}</span><span class="mut">${esc(hexTitle(HEX[p.h]))} · ready ${p.done}</span></div>`).join('')}</div>`:''}${ordersList()}<div style="margin-top:12px">${chapChip()}</div>`,
  acts:`<button class="${mine.length?'':'pri'}" data-g="pickSector">${mine.length?'Build something else':'Choose a project'}</button><button class="${mine.length?'pri':''}" data-g="next:build">${mine.length?'Done building':'Nothing this year'} · next →</button>`})}
function pPickSector(){const st=G.st;gp({step:stepLab('build'),title:'What kind of project?',text:`You have $${Math.round(st.money)}bn to spend.`,
 body:`<div class="gl">${SECTORS.map(X=>{const ps=PROJ.filter(P=>X.secs.includes(P.sector)),ok=ps.filter(P=>projState(P.id).ok>0).length,lo=Math.min(...ps.map(P=>P.cost));
  return`<button class="gi" data-g="sector:${X.id}"><span><span class="n">${X.name}</span><span class="s">${X.d}</span></span><span class="r"><b>${ok} of ${ps.length}</b>${ok?'you can build now':`<span class="why">none right now</span>`} · from $${lo}bn</span></button>`}).join('')}</div>`,back:'build'})}
function pPickProject(sid){const st=G.st,X=SECTORS.find(x=>x.id===sid),ps=PROJ.filter(P=>X.secs.includes(P.sector));PSEC=sid;
 gp({step:stepLab('build'),title:X.name,text:`Which project? You have $${Math.round(st.money)}bn. Figures are for an average spot: on the board, each lit hex shows what it would do there.`,
  body:`<div class="gl">${ps.map(P=>{const s=projState(P.id);const ar=P.id==='protect'?['cut','tropical']:PART[P.id];return`<button class="gi" data-g="proj:${P.id}" ${s.ok?'':'disabled'}>${ar?`<img class="gim" src="${artUrl(ar)}" alt="">`:`<i class="gim gcode">${P.id==='repair'?'FIX':BCODE[P.id]}</i>`}<span style="margin-right:auto"><span class="n">${P.name}</span><span class="s">${effText(P)}. ${esc((P.catch||'').split('. ')[0].replace(/\.$/,''))}.</span></span><span class="r"><b>$${S.costOf(st,P,null).cost}bn · ${P.build} yr${P.build>1?'s':''}</b>${S.learn(st,P.id)<0.995?`<span class="green">−${Math.round((1-S.learn(st,P.id))*100)}% from learning by doing</span>`:''}<span class="${P.upfront>=0.1?'coral':''}">${P.upfront?f2(P.upfront)+' Gt CO₂ to build':'no CO₂ to build'}</span>${s.ok?`<span>${s.ok} places${s.best?`, ${s.best} best ground`:''}</span>`:`<span class="why">${esc(s.why)}</span>`}</span></button>`}).join('')}</div>`,back:'pickSector'})}
// ---------------------------------------------------------------- the year in review, on the planet
// After End year the game opens the planet: the doughnut grows from last year's wedges to this year's (thin
// outlines = last year, ▲▼ = the change), the big numbers count up, the charts keep last year's plan as a faint
// trace while the new year's segment draws in, and pins on the globe mark this year's fires, floods, sea walls
// that held and newly running projects. A card at the bottom holds the headline, what happened and where public
// support went. "Plan <year>" ends the review.
let REV=null,SPIN=null,OBSDEC=15,DECPLAY=null;
const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2,easeBack=k=>{const c=1.70158;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2)};
// the review's timeline, in seconds: the charts and big numbers move first (0.15–1.55), then a light sweeps once round
// the doughnut (0.35–1.85) and each wedge springs to its new size, with a glow, as the sweep passes it (0.7 s each)
const RVEND=2.8,rvT=()=>REV?REV.t:99,rvK=()=>ease(clamp((rvT()-.15)/1.4,0,1));
// the doughnut tour: the wedges that changed most (up to 8), clockwise, one at a time under a loupe. The first starts
// 0.45 s in; each wedge's edge moves from last year's value to this year's over 0.5 s, then the loupe and its caption
// stay until you press Next (or N / Space), so there's time to read why it changed. Skip shows the rest at once.
// REV.tj = the wedge under the loupe (-1 before the tour, tour.length after it), REV.ts = when it started (s).
const TS0=.45,SLOT=.9,tNow=()=>REV?(performance.now()-REV.t0)/1000:99;
function tourAt(){if(!REV||!REV.tour||!REV.tour.length)return null;const j=REV.tj;if(j==null||j<0||j>=REV.tour.length)return null;return{...REV.tour[j],j,of:REV.tour.length,u:Math.min(.85,(tNow()-REV.ts)/SLOT)}}
function tourK(ring,i){if(!REV||!REV.tour)return 1;const j=REV.tour.findIndex(w=>w.ring===ring&&w.i===i);if(j<0)return 1;const c=REV.tj==null?-1:REV.tj;if(j<c)return 1;if(j>c)return 0;return ease(clamp((tNow()-REV.ts-.2)/.5,0,1))}
const tourMoving=()=>REV&&REV.tj>=0&&REV.tj<REV.tour.length&&tNow()-REV.ts<SLOT;
function revKick(){if(REV&&!REV.raf){REV.raf=true;requestAnimationFrame(revTick)}}
function tourNext(){if(!REV||!REV.tour)return;REV.tj=Math.min(REV.tour.length,REV.tj<0?0:REV.tj+1);REV.ts=tNow();if(TAB==='planet')donut();revKick()}
function tourSkip(){if(!REV||!REV.tour)return;REV.tj=REV.tour.length;REV.ts=tNow();if(TAB==='planet')donut()}
function makeTour(Db,Dn){const t=[],no=Dn.outer.length,ni=Dn.inner.length;
 Dn.outer.forEach(([n,v],i)=>{const d=v-Db.outer[i][1];if(Math.abs(d)>0.004)t.push({ring:'o',i,n,vb:Db.outer[i][1],vn:v,d,am:(i+.5)/no,m:Math.abs(d*80)})});
 Dn.inner.forEach(([n,v],i)=>{const d=v-Db.inner[i][1];if(Math.round(Math.abs(d)*100)>=1)t.push({ring:'i',i,n,vb:Db.inner[i][1],vn:v,d,am:(i+.5)/ni,m:Math.abs(d*240)})});
 return t.sort((a,b)=>b.m-a.m).slice(0,8).sort((a,b)=>a.am-b.am)}
const PINC={fire:'#d9734f',flood:'#4f8aa6',held:'#86b06f',ready:'#f0b45a',money:'#d7b25a',tech:'#9cc6d8',tip:'#c0432f'},PINN={fire:'Wildfire',flood:'Flood',held:'Sea wall held',ready:'Now running',tip:'Tipping point'};
const evKind=t=>/tipping point/i.test(t)?'tip':/wildfire|burn/i.test(t)?'fire':/flood|storm surge/i.test(t)?'flood':/summit|finance|\$\d/i.test(t)?'money':/breakthrough|reaches|mature|stage/i.test(t)?'tech':'';
function startReview(before,ev){const st=G.st,seen=new Set(),pins=[];
 (st.hexEv||[]).forEach(e=>{if(!e||!HEX[e.h]||seen.has(e.h))return;seen.add(e.h);const nm=S.hexName(HEX[e.h]);pins.push({h:e.h,k:e.k,t:ev.find(x=>x.includes(nm))||`${PINN[e.k]} on ${nm}.`})});
 st.proj.forEach(p=>{if(p.h==null||p.id==='repair'||p.done!==st.year||p.y>=st.year||seen.has(p.h))return;seen.add(p.h);pins.push({h:p.h,k:'ready',t:`Now running: ${PJ[p.id].name} on ${S.hexName(HEX[p.h])}.`})});
 REV={before,ev,pins,t0:performance.now(),t:0,focus:null,tj:-1,ts:0,raf:false};REV.tour=makeTour(before.D,S.doughnut(st));REV.end=RVEND;logEvents(st,pins,ev);closeOverlay();
 // the charts must be in view while they animate: unfold the climate and emissions panels and scroll them to the top
 if(COL.pl||COL.pr){COL.pl=COL.pr=false;try{localStorage.setItem('hadCol',JSON.stringify(COL))}catch(e){}applyCol()}
 showTab('planet');['fp-pl','fp-pr'].forEach(id=>{const b=$(id)&&$(id).querySelector('.fpb');if(b)b.scrollTop=0});
 const f=pins.find(p=>p.k!=='ready')||pins[0];if(f){REV.focus=f.h;spinTo(HEX[f.h].lo)}
 revKick()}
function revTick(now){if(!REV){return}REV.t=(now-REV.t0)/1000;if(REV.tj<0&&REV.t>=TS0&&REV.tour.length){REV.tj=0;REV.ts=TS0}if(REV.t>(REV.end||RVEND))REV.t=99;if(TAB==='planet'){donut();countUp();trendAnim();tipAnim()}
 if(REV.t<99||tourMoving())requestAnimationFrame(revTick);else REV.raf=false}
function replayReview(){if(!REV)return;if(COL.pl||COL.pr){COL.pl=COL.pr=false;try{localStorage.setItem('hadCol',JSON.stringify(COL))}catch(e){}applyCol()}REV.t0=performance.now();REV.t=0;REV.tj=-1;REV.ts=0;render();['fp-pl','fp-pr'].forEach(id=>{const b=$(id)&&$(id).querySelector('.fpb');if(b)b.scrollTop=0});revKick()}
function countUp(){const k=rvK();document.querySelectorAll('#s-planet .cnt').forEach(e=>{const a=+e.dataset.a,b=+e.dataset.b;e.textContent=(a+(b-a)*k).toFixed(+e.dataset.d)})}
const cnt=(a,b,d)=>REV?`<span class="cnt" data-a="${a}" data-b="${b}" data-d="${d}">${(a+(b-a)*rvK()).toFixed(d)}</span>`:b.toFixed(d);
const dchip=(d,dec,unit)=>{const w=REV&&G.st.year-REV.before.year>1?'in five years':'this year';return Math.abs(d)<Math.pow(10,-dec)/2?`<span class="dchip">no change ${w}</span>`:`<span class="dchip ${d>0?'bad':'good'}">${sgn(d,dec)}${unit} ${w}</span>`};
function endReview(){if(!REV)return;REV=null;if(TAB==='planet')render()}
function spinTo(lon){const from=lon0,d=((lon-from)%360+540)%360-180,t0=performance.now();SPIN=t0;
 const step=t=>{if(SPIN!==t0)return;const k=ease(clamp((t-t0)/900,0,1));lon0=from+d*k;drawGlobe();if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
let GDRAG=null,GIDLE=0,GVEL=0;
function orbit(dlon,dtilt){SPIN=null;lon0=((lon0-dlon)%360+360)%360;if(dtilt)globe.setView(clamp(globe.tilt+dtilt,-80,80));drawGlobe()}
function orbitInit(){const el=$('donut');if(!el)return;
 // the loupe caption's buttons are not part of the globe: a press there mustn't start a drag or open a wedge card
 const cp=$('lcap');if(cp)['pointerdown','pointerup'].forEach(t=>cp.addEventListener(t,e=>e.stopPropagation()));
 el.addEventListener('pointerdown',e=>{if(!G||e.button>0)return;GDRAG={x:e.clientX,y:e.clientY,px:e.clientX,t:performance.now(),moved:false};GVEL=0;el.setPointerCapture(e.pointerId);el.classList.add('grabbing')});
 el.addEventListener('pointermove',e=>{if(!GDRAG)return;const dx=e.clientX-GDRAG.px,dy=e.clientY-(GDRAG.py??GDRAG.y),w=$('globe').clientWidth||200,k=200/w,now=performance.now();
  if(Math.abs(e.clientX-GDRAG.x)+Math.abs(e.clientY-GDRAG.y)>3)GDRAG.moved=true;if(!GDRAG.moved)return;
  orbit(dx*k,dy*k);GVEL=.8*GVEL+.2*(dx*k)/Math.max(8,now-GDRAG.t)*16;GDRAG.px=e.clientX;GDRAG.py=e.clientY;GDRAG.t=now;tipHide()});
 const up=e=>{if(!GDRAG)return;const moved=GDRAG.moved;GDRAG=null;GIDLE=performance.now();el.classList.remove('grabbing');
  if(moved&&Math.abs(GVEL)>.3){const fl=()=>{if(GDRAG||Math.abs(GVEL)<.05)return;orbit(GVEL,0);GVEL*=.93;GIDLE=performance.now();requestAnimationFrame(fl)};requestAnimationFrame(fl)}};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
function drawPins(){const g=$('gpins');if(!g)return;if(!REV||!G||!globe){g.innerHTML='';return}
 g.innerHTML=REV.pins.map((p,n)=>{const h=HEX[p.h],q=globe.project(h.la,h.lo,lon0);if(!q)return'';const f=REV.focus===p.h;
  const lbl=f?`<text x="${q[0]>64?-7:7}" y="2.6" text-anchor="${q[0]>64?'end':'start'}" style="font:600 7px 'DM Sans',system-ui,sans-serif;fill:#f3ead9;paint-order:stroke;stroke:#14110e;stroke-width:2.4px">${esc(PINN[p.k]+' · '+S.hexName(h))}</text>`:'';
  return`<g data-pin="${n}" transform="translate(${q[0]+1} ${q[1]+1})"><circle r="9" fill="transparent"/><circle class="pring" r="${f?6.5:5}" fill="none" stroke="${PINC[p.k]}" stroke-width="1.2"/><circle r="${f?4.2:3.4}" fill="${PINC[p.k]}" stroke="#14110e" stroke-width="2.2"/><circle r="${f?4.2:3.4}" fill="none" stroke="#f3ead9" stroke-width=".8"/>${lbl}</g>`}).join('')}
// where public support went: a bridge from last year's value through each change to this year's
function supportBridge(a,b,notes){const steps=notes.map(x=>{const m=/^([+−-])(\d+(?:\.\d+)?)\s+(.*)$/.exec(x);return m?[m[3],(m[1]==='+'?1:-1)*+m[2]]:null}).filter(Boolean);
 let run=a;const rows=[['Last year',null,a]];steps.forEach(([n,d])=>{const r0=run;run=clamp(run+d,0,100);rows.push([n,d,run,r0])});rows.push(['Now',null,b]);
 const vals=rows.flatMap(r=>[r[2],r[3]??r[2]]),lo=Math.max(0,Math.floor(Math.min(...vals)/5)*5-5),hi=Math.min(100,Math.ceil(Math.max(...vals)/5)*5+5),W=340,LW=168,RH=17,X=v=>LW+(v-lo)/Math.max(1,hi-lo)*(W-LW-34);
 const o=rows.map(([n,d,v,v0],i)=>{const y=i*RH,lab=`<text x="0" y="${y+12}" class="bl"><title>${esc(n)}</title>${esc(n.length>30?n.slice(0,29)+'…':n)}</text>`;
  const dl=`animation-delay:${(.55+i*.13).toFixed(2)}s`,org=d!=null&&d<0?'right':'left';
  if(d==null)return lab+`<rect class="bgrow" style="${dl};transform-origin:left center" x="${LW}" y="${y+4}" width="${(X(v)-LW).toFixed(1)}" height="10" rx="2" fill="#6d655c"/><text class="bv bfade" style="${dl}" x="${(X(v)+5).toFixed(1)}" y="${y+12}">${Math.round(v)}</text>`;
  return lab+`<rect class="bgrow" style="${dl};transform-origin:${org} center" x="${Math.min(X(v0),X(v)).toFixed(1)}" y="${y+4}" width="${Math.max(2,Math.abs(X(v)-X(v0))).toFixed(1)}" height="10" rx="2" fill="${d>0?'#86b06f':'#d9734f'}"/><text class="bv bfade" style="${dl}" x="${(Math.max(X(v0),X(v))+5).toFixed(1)}" y="${y+12}">${d>0?'+':'−'}${Math.abs(d)}</text>`}).join('');
 return`<div class="lab">Public support ${Math.round(a)} → ${Math.round(b)}</div><svg class="bridge" viewBox="0 0 ${W} ${rows.length*RH}" role="img" aria-label="Public support went from ${Math.round(a)} to ${Math.round(b)}">${o}</svg>`}
function rvCard(){const el=$('fp-rv');if(!el)return;el.hidden=!REV;$('s-planet').classList.toggle('rv',!!REV&&!COL.rv);if(!REV)return;
 const st=G.st,b=REV.before,dE=st.E-b.E,dT=st.T-b.T,dm=st.money-b.money,ds=st.mandate-b.mandate;
 const yrs=st.year-b.year;$('rvh').textContent=yrs>1?`${b.year}–${String(st.year-1).slice(2)} in review`:`The year in review · ${b.year}`;
 const rows=[...REV.ev.map(t=>{const pi=REV.pins.findIndex(p=>p.k!=='ready'&&t.includes(S.hexName(HEX[p.h])));return{t,pi,k:pi>=0?REV.pins[pi].k:evKind(t)}}),
  ...REV.pins.map((p,i)=>p.k==='ready'?{t:p.t,pi:i,k:'ready'}:null).filter(Boolean)];
 $('rvb').innerHTML=`<div class="rvg"><div>
  <h3 class="serif rvh2">${f2(st.T)} °C, emissions ${dE<=0?'down':'up'} ${f1(Math.abs(dE))} Gt</h3>${mileBanner()}
  <div class="rvchips">${avChips()}<span class="rvchip"><b class="${dT>0.004?'coral':dT<-0.004?'green':''}">${sgn(dT)} °C</b>warming</span><span class="rvchip"><b>$${Math.round(st.money)}bn</b>to spend (${dm>=0?'+':'−'}$${Math.abs(Math.round(dm))}bn)</span><span class="rvchip"><b class="${ds<0?'coral':ds>0?'green':''}">${Math.round(st.mandate)}</b>support (${sgn(ds,0)})</span></div>
  <ul class="rvev">${rows.length?rows.map((r,i)=>`<li style="animation-delay:${(.35+i*.12).toFixed(2)}s"><i style="background:${PINC[r.k]||'#6d655c'}"></i><span>${esc(r.t)}</span>${r.pi>=0?`<button class="go" data-rvgo="${r.pi}">Show</button>`:''}</li>`).join(''):'<li><i style="background:#6d655c"></i><span>A quiet year.</span></li>'}</ul></div>
  <div>${supportBridge(b.mandate,st.mandate,st.mnote||[])}
  <p class="rvkey">The loupe zooms onto each wedge that changed; thin outlines are last year, ▲▼ this year's change. On the charts the faint dotted line is last year's plan.</p>${st.over?'':`<div class="rvch">${chapChip()}</div>`}
  <div class="rvacts"><button class="pri" data-g="start">Plan ${st.over?st.year:yrLab(st)} →</button><button data-ov="board">See the board</button><button data-rvreplay="1" aria-label="Replay the year's changes">↺ Replay</button></div></div></div>`}
// the decade slider beside Warming / Biomes: 0–14 = the observed 1880s–2020s, 15 = your world now; ▶ plays it through
function decLabel(){const n=GFX.decades.length;$('gdec').max=n;$('gdec').value=OBSDEC;$('gdecv').textContent=OBSDEC<n?GFX.decades[OBSDEC]+', observed':'Your world, '+Math.min(G.st.year,CFG.end);
 $('decrow').hidden=LAYER!=='anom';$('decplay').textContent=DECPLAY?'❚❚':'▶';$('decplay').setAttribute('aria-label',DECPLAY?'Pause':'Play warming since the 1880s');
 decRead()}
// under the slider: that decade's observed global warming (NASA GISTEMP v4, mean of the decade's years against 1880–1900)
// and CO₂ emissions including land use (Global Carbon Budget via Our World in Data, decade mean, Gt CO₂ a year); the
// 2020s are 2020–2025 so far. On "your world", the sim's own warming and net emissions.
const DECT=[0.0,-0.02,-0.08,-0.1,0.0,0.12,0.29,0.19,0.2,0.26,0.48,0.62,0.83,1.04,1.31],DECE=[4.6,5.6,7.0,7.7,8.7,9.2,10.9,15.2,18.0,23.2,26.1,30.2,35.0,41.5,42.0];
function decRead(){const el=$('decread');if(!el)return;const n=GFX.decades.length,obs=OBSDEC<n,st=G.st;el.hidden=LAYER!=='anom';if(el.hidden)return;
 const t=obs?DECT[OBSDEC]:st.T,e=obs?DECE[OBSDEC]:st.E,lab=obs?(OBSDEC===n-1?'2020–25':GFX.decades[OBSDEC])+' average':`${Math.min(st.year,CFG.end)}, your world`;
 el.innerHTML=`<div class="drl"><span class="drw">${lab}</span><span><i class="drs" style="background:${stepCol(t)}"></i><b>${t>=0.005?'+':t<=-0.005?'−':''}${Math.abs(t).toFixed(2)} °C</b> warming</span><span><b>${f1(e)} Gt</b> CO₂ a year</span></div><small>${obs?'Warming: NASA GISTEMP v4, against 1880–1900. CO₂ including land use: Global Carbon Budget. Grey: no measurements.':'Your world: the game’s warming and net CO₂ this year.'}</small>`}
function setDec(i){OBSDEC=clamp(i,0,GFX.decades.length);decLabel();drawGlobe()}
function playDec(){if(DECPLAY){clearInterval(DECPLAY);DECPLAY=null;decLabel();return}if(OBSDEC>=GFX.decades.length)OBSDEC=-1;
 DECPLAY=setInterval(()=>{setDec(OBSDEC+1);if(OBSDEC>=GFX.decades.length){clearInterval(DECPLAY);DECPLAY=null;decLabel()}},520);setDec(OBSDEC+1)}
// ---------------------------------------------------------------- tipping points: the warming bar
// Thresholds in °C of global warming above pre-industrial (the sim's TIPEL: Armstrong McKay et al. 2022 via the OECD table;
// coral reefs from the Global Tipping Points Report 2025). Each world hides its own threshold inside each range; the bar
// shows the range the player can see (narrowed by ocean and ice monitoring). Above the low end a tip is possible, past
// the dot likely, and a tipped element stays tipped: solid red, with a cross where it went.
const TPW=282,TPL=128,TPR=10,TX0=1,TX1=4.5,TPRH=15,TPY=46,EVC={fire:'#d9734f',flood:'#4f8aa6',held:'#86b06f',heat:'#e0a03c',tip:'#c0432f'};
const TIPSN=['not yet','possible','likely','tipped'],TIPSC=['#6d655c','#f0b45a','#d9734f','#c0432f'];
const tipStat=(st,e,T)=>{const at=st.tip.at[e.id];if(at!=null&&(!REV||at<REV.before.year||T>=st.T-1e-9))return 3;const[lo,c]=S.tipRange(st,e);return T>=c?2:T>=lo?1:0};
// the game's own floods, fires, sea walls that held and heat events, kept at the warming when they hit
function logEvents(st,pins,ev){G.evlog=G.evlog||[];pins.forEach(p=>{if(p.k!=='ready')G.evlog.push({T:st.T,y:st.year-1,k:p.k,t:p.t})});
 ev.forEach(t=>{if(/heat|drought|harvest|crop|famine/i.test(t))G.evlog.push({T:st.T,y:st.year-1,k:'heat',t})})}
function tipTemp(){const st=G.st;return REV?REV.before.T+(st.T-REV.before.T)*rvK():st.T}
function tipHead(){const st=G.st,T=tipTemp(),n=[0,0,0,0];S.TIPEL.forEach(e=>n[tipStat(st,e,T)]++);
 return`<div class="trh"><div class="lab">Tipping points</div><span class="tipn">${n[3]?`<b style="color:${TIPSC[3]}">${n[3]} tipped</b> · `:''}<b style="color:${TIPSC[2]}">${n[2]} likely</b> · <b style="color:${TIPSC[1]}">${n[1]} possible</b> at ${f2(T)} °C</span></div>`}
function tipSvg(){const st=G.st,T=tipTemp(),Tb=REV?REV.before.T:T,pT=plan().T,nT=noAct().T,W=TPW-TPL-TPR,X=v=>TPL+(clamp(v,TX0,TX1)-TX0)/(TX1-TX0)*W,H=TPY+S.TIPEL.length*TPRH+4,o=[];
 STEP_T.forEach((t0,i)=>{const t1=STEP_T[i+1]??99,a=Math.max(t0,TX0),b=Math.min(t1,TX1);if(b>a)o.push(`<rect x="${X(a).toFixed(1)}" y="20" width="${(X(b)-X(a)).toFixed(1)}" height="9" fill="${STEP_C[i+1]}"/>`)});
 [1,2,3,4].forEach(v=>o.push(`<text x="${X(v).toFixed(1)}" y="40" text-anchor="middle">${v}${v===4?' °C':''}</text>`));
 o.push(`<text x="0" y="28" class="tl">Global warming</text>`);
 const bins={};(G.evlog||[]).forEach((e,i)=>{const b=Math.round(e.T*20);(bins[b]=bins[b]||[]).push(i)});
 Object.entries(bins).forEach(([b,ix])=>ix.slice(0,3).forEach((i,j)=>{const e=G.evlog[i];o.push(`<circle data-tev="${i}" cx="${X(e.T).toFixed(1)}" cy="${15-j*6}" r="2.6" fill="${EVC[e.k]||'#a39a8c'}" stroke="#171411" stroke-width=".8"/>`)}));
 S.TIPEL.forEach((e,i)=>{const[lo,c,hi]=S.tipRange(st,e),y=TPY+i*TPRH,s=tipStat(st,e,T),was=tipStat(st,e,Tb),hot=REV&&s!==was,col=s===3&&e.kind==='good'?'#86b06f':TIPSC[s];
  if(hot)o.push(`<rect x="0" y="${y-2}" width="${TPW}" height="${TPRH}" rx="3" fill="${col}" fill-opacity=".16"/>`);
  o.push(`<g data-tip="${i}"><rect x="0" y="${y-2}" width="${TPW}" height="${TPRH}" fill="transparent"/><text x="0" y="${y+9}" class="${s===3?'tl3':s===2?'tl2':s===1?'tl1':'tl'}">${esc(e.name)}</text>`,
   `<line x1="${X(lo).toFixed(1)}" x2="${X(hi).toFixed(1)}" y1="${y+5.5}" y2="${y+5.5}" stroke="${s?col:'#4a4239'}" stroke-opacity="${s===3?.95:s?.55:1}" stroke-width="${s===3?3:2}" stroke-linecap="round"/>`,
   hi>TX1?`<path d="M${TPW-TPR+1} ${y+2.5}l4 3-4 3z" fill="${s?col:'#4a4239'}"/>`:'',
   c<=TX1&&s<3?`<circle cx="${X(c).toFixed(1)}" cy="${y+5.5}" r="3.4" fill="${s===2?TIPSC[2]:'#171411'}" stroke="${s?TIPSC[s]:'#8a8175'}" stroke-width="1.6"/>`:'',
   s===3&&e.id!=='coral'?`<path d="M${(X(st.tip.real[e.id])-3).toFixed(1)} ${y+2.5}l6 6m0 -6l-6 6" stroke="#f3ead9" stroke-width="1.6" stroke-linecap="round"/>`:'','</g>')});
 const vl=(v,a)=>`<line x1="${X(v).toFixed(1)}" x2="${X(v).toFixed(1)}" y1="18" y2="${H-2}" ${a}/>`;
 o.push(vl(nT,'stroke="#a39a8c" stroke-width="1.5" stroke-dasharray="0.1 3.5" stroke-linecap="round"'),vl(pT,'stroke="#f0b45a" stroke-width="1.5" stroke-dasharray="4 3"'),vl(T,'stroke="#f0b45a" stroke-width="2"'),
  `<path d="M${X(T).toFixed(1)} 31l-4.5 -6h9z" fill="#f0b45a" stroke="#171411" stroke-width="1"/>`);
 return`<svg class="tipsvg" id="tipsvg" viewBox="0 0 ${TPW} ${H}" role="img" aria-label="Tipping points: warming thresholds and their ranges, with today's warming at ${f2(T)} °C">${o.join('')}</svg>`}
const tipLeg=()=>`<div class="tleg"><span><i class="ln am"></i>Now</span><span><i class="ln am ds"></i>Your plan, ${HZ()}</span><span><i class="ln dt"></i>No action, ${HZ()}</span><span><i class="tdot"></i>Dot: central estimate</span><span><i class="tdot ev"></i>Your floods, fires and heat</span></div><p class="tipnote">Each world hides its own threshold inside every range: a tip is possible from the low end and likely past the dot (Armstrong McKay et al. 2022; coral reefs: Global Tipping Points Report 2025). Once tipped, it stays tipped.${G.st.tech.monitor.stage>=2?' Ranges narrowed by ocean and ice monitoring.':''} <button class="glink" data-view="budget">See it on the carbon road →</button></p>`;
function tipAnim(){const e=$('tipsvg');if(e)e.outerHTML=tipSvg();const h=$('tiphead');if(h)h.innerHTML=tipHead()}
function startPlace(pid){PLACE=pid;SEL=null;if(PWP(pid))LENS='power';else if(LENS==='power')LENS='bio';closeOverlay();if(TAB!=='board')showTab('board');else boardDraw();
 const ps=projState(pid);toast(`Tap a lit hex to place ${PJ[pid].name.split(',')[0].toLowerCase()}. ${PWP(pid)?'Each lit hex shows the CO₂ it would cut there, in Gt a year: more on best ground and on a dirtier local grid.':ps.best?'Brighter ones are best ground.':''}`)}
function placeBar(){const b=$('placebar');if(!PLACE||TAB!=='board'){b.hidden=true;return}const P=PJ[PLACE],ps=projState(PLACE);
 const t0=PLACE==='repair'?null:tileVal(PLACE,HEX.find(h=>S.fitOf(PLACE,h.i,G.st)[0])?.i??0),n=G.st.proj.filter(p=>p.y===G.st.year&&p.h!=null&&p.id===PLACE).length;
 b.innerHTML=`<span><b>${P.name}</b> · $${S.costOf(G.st,P,null).cost}bn · ${P.build} yr${P.build>1?'s':''}<br><span class="mut">Tap a lit hex: ${ps.ok} place${ps.ok===1?'':'s'} you can use. ${t0&&t0.co2?`Numbers: Gt CO₂ a year in that spot. The ${f2(P.cut||P.sink||P.landCut||P.remove)} Gt in the project list is for an average spot; ${PWP(PLACE)?'here it is scaled by the ground and the local grid':'here it is scaled by the ground'}.`:t0&&t0.pct?'Numbers: the chance a year that storms flood the cities this would guard.':ps.best?'Brighter = best ground (+25%).':''}</span>${!BEST.length&&ps.ok>1&&PLACE!=='repair'?' Every open spot does the same for this one.':''}${BEST.length?`<span class="bsp">${BEST.map(b=>`<button data-g="pick:${b.i}">★ ${tvTxt(b.t)}${b.t.v!=null&&!b.t.pct?' '+b.t.u:''} · ${esc(HEX[b.i].name||S.GFROM[b.i]||hexTitle(HEX[b.i]))}</button>`).join('')}</span>`:''}</span><span class="pbb">${n?`<button class="pri" data-g="placeDone">Done · ${n} built</button>`:''}<button data-g="placeCancel">${n?'Back':'Cancel'}</button></span>${orderRow(PLACE)}`;b.hidden=false}
// building costs carbon before it saves any: the card spells it out and the build button names the CO₂ you spend.
// Pay-back = the year its cut (or removal) has made up for the CO₂ released to build it.
function carbonBox(st,P,m,yrs,rem){const up=P.upfront||0,cutY=P.id==='protect'?P.landCut*m:P.remove?(rem!=null?rem:P.remove):(P.cut||0)*m,ready=st.year+yrs,c=carbon(st);
 if(!up)return`<div class="cbox ok"><b>No CO₂ to build</b>${cutY>0?`<span>Cuts ${f2(cutY)} Gt a year from ${ready}</span>`:''}</div>`;
 const pay=cutY>0?ready+Math.ceil(up/cutY-1e-9):null,when=yrs>1?`${st.year}–${ready-1}`:`${st.year}`;
 const pb=pay==null?`<span class="mut">It doesn't cut CO₂ itself, so it never pays this back</span>`:pay<=CFG.end?`Pays it back by <b${pay-ready>10?' class="amb"':''}>${pay}</b>${pay-ready>10?' (slow)':''}: cuts ${f2(cutY)} Gt a year from ${ready}`:`<span class="coral">Doesn't pay it back by ${CFG.end}</span>: cuts only ${f2(cutY)} Gt a year from ${ready}`;
 return`<div class="cbox"><div class="cb1"><b>${f2(up)} Gt CO₂</b> released to build it, ${when}</div><div>${pb}</div><div class="mut">${c.left>0?`That is ${(up/c.left*100).toFixed(up/c.left<0.01?2:1)}% of the ${Math.round(c.left)} Gt left for ${c.lvl} °C`:'Every tonne now adds to the overshoot'}</div></div>`}
function confirmCard(i){const st=G.st,P=PJ[PLACE],h=HEX[i],f=S.fitOf(PLACE,i,G.st),why=S.canBuild(st,PLACE,null,i),{cost,build:yrs}=S.costOf(st,P,i),mf=S.hexMult(PLACE,i,G.st),pm=S.powerMult(st,PLACE,i),m=mf*pm,gg=S.gridG(st,i),mods=S.nbMods(st,PLACE,i);
 const rows=[['Cost',`$${cost}bn of $${Math.round(st.money)}bn`],['Ready',`${st.year+yrs}`],['Does',P.id==='protect'?`cuts ${f2(P.landCut*m)} Gt a year here`:effText(P,m||1)]];
 const jp=S.jobsPreview(st,PLACE,i);if(jp){if(jp.lost)rows.push(['Jobs',`<span class="coral">${jp.lost.toFixed(1)} million coal workers need new jobs</span>`]);else if(jp.gained>0.01)rows.push(['Jobs',`<span class="green">takes on ${jp.gained.toFixed(1)} million workers without a job${jp.near?', from next door':''}</span>`]);}
 if(PLACE==='repair'&&st.dmg[i])rows.push(['Damage',`${st.dmg[i].k==='fire'?'burned':'flooded'} in ${st.dmg[i].y}: +1 support when repaired`]);
 if(f[0]===2&&mf>1)rows.push(['Ground','<span class="green">best ground, +25%</span>']);
 const tv=PLACE==='repair'?null:tileVal(PLACE,i);if(tv&&tv.co2&&(P.cut||P.sink||P.landCut||P.remove)){const L=P.cut||P.sink||P.landCut||P.remove,k=tv.v/L;if(PLACE!=='dacp'&&Math.abs(k-1)>0.01)rows.push(['Why this number',`<span class="mut">${f2(L)} Gt listed for an average spot${mf!==1&&P.id!=='protect'?` × ${f2(mf)} ground`:''}${P.id==='protect'?` × ${f2(mf)} (forest left to save here)`:''}${PWP(PLACE)?` × ${f2(pm)} local grid`:''}${!PWP(PLACE)&&Math.abs(k-mf)>0.01&&P.id!=='protect'?` × ${f2(k/(mf||1))} research and grid`:''} = <b>${f2(tv.v)} Gt</b></span>`])}
 rows.push(['Local warming',`<span>+${f1(hexLT(h,st.T))} °C here (world ${f2(st.T)} °C)${PLACE==='refor'||PLACE==='boreal'?'<span class="coral">: forests burn more often where it is hotter</span>':PLACE==='walls'?': hotter places flood more often':''}</span>`]);
 if(PLACE==='dacp'&&tv)rows.push(['Store',`<span class="amb">promised ${f2(tv.v/S.storeExp(st))} Gt, likely ${f2(tv.v)}: most big stores fall short</span>`],['World limit',`${f1(S.storeCap(st.year+yrs))} Gt a year by ${st.year+yrs}, ${f1(S.dacPlanned(st))} planned, at a new store a month`]);
 if(BEST.some(b=>b.i===i))rows.unshift(['','<b class="amb">★ One of the three best spots for this</b>']);
 if(gg!=null&&PWP(PLACE))rows.push(['Grid',`<span class="${pm>1.05?'green':pm<0.95?'coral':''}">${gg} g CO₂/kWh (${esc(S.GFROM[i])}): ${gridLine(PLACE,pm)}</span>`]);
 if(G.coop&&h.reg!==G.coop)rows.push(['Paid as',`<span class="amb">climate finance on ${RG[h.reg].name}'s land, +25%</span>`]);
 mods.forEach(md=>rows.push(['Next door',`<span class="${md.bad?'coral':'green'}">${md.t}</span>`]));
 return`<div class="lab">Build here?</div><h3>${esc(P.name.split(',')[0])}</h3><div class="sub">on ${esc(hexTitle(h))} · ${esc(hexSub(h))}</div><div class="rows" style="margin-top:8px">${rows.map(([a,b])=>`<div><span class="mut">${a}</span><span>${b}</span></div>`).join('')}</div>${why?'':carbonBox(st,P,m||1,yrs,tv&&tv.v)}${why?'':`<div class="roadl">On the carbon road: ${roadLine(roadDelta(c=>S.build(c,PLACE,null,i),PLACE+':'+i))}</div>`}${why?`<div class="why">${esc(why)}</div>`:''}
  <div class="cacts">${why?'':`<button class="pri" data-g="placeBuild">${P.upfront?`Spend ${f2(P.upfront)} Gt CO₂ · $${cost}bn`:`Build · $${cost}bn`}</button>`}<button data-g="placeNot">Not here</button></div>`}
function placeBuild(){const st=G.st,i=SEL,pid=PLACE;if(i==null||!pid)return;if(!S.build(st,pid,null,i)){toast(S.canBuild(st,pid,null,i)||'Could not build here');return}
 const p=st.proj[st.proj.length-1],msg=`Started ${PJ[pid].name.split(',')[0].toLowerCase()} on ${hexTitle(HEX[i])}, ready ${p.done}${PJ[pid].upfront?`, releasing ${f2(PJ[pid].upfront)} Gt CO₂ while it's built`:''}.`;SEL=null;G.did.build=true;FC.sig='';
 // stay in placement so the next one is one tap away; leave only when nothing more of this kind can be built
 const ps=projState(pid);if(!ps.ok){PLACE=null;render();pBuild(msg+` ${ps.why?ps.why+'.':''}`);return}render();toast(`${msg} Tap another lit hex to build another, or Done.`)}
function placeDone(){const st=G.st,n=st.proj.filter(p=>p.y===st.year&&p.h!=null&&p.id===PLACE).length;PLACE=null;SEL=null;boardDraw();pBuild(n?`Started ${n} ${n>1?'projects':'project'} of this kind this turn.`:'')}
function placeCancel(){PLACE=null;SEL=null;boardDraw();pPickProject(PSEC||'power')}
// the end of the turn
function pEnd(){const st=G.st,acts=st.log.filter(l=>l.y===st.year&&!l.e),p=plan(),na=noAct();G.step='end';
 if(st.tip.ask.length)return tipDecide(st.tip.ask[0]);const n=S.turnLen(st);
 gp({step:`Last step · ${yrLab(st)}`,title:`Ready to end ${yrLab(st)}?`,text:n>1?`The next ${n} years run: projects get built, the Earth responds, five years of budget come in, and the last year may bring a decision. Money you don’t spend carries over.`:'Projects get built, the Earth responds, and some years bring a decision. Money you don’t spend carries over.',
  body:`<div class="gfacts"><div><b>${f2(p.T)} °C</b><small>your plan in ${HZ()} · no action ${f2(na.T)} °C</small></div><div><b>$${Math.round(st.money)}bn</b><small>left unspent</small></div><div><b>$${Math.round(moneyNext(st))}bn</b><small>to spend next ${n>1||S.turnLen({year:st.year+n})>1?'turn':'year'}, about</small></div></div><div class="lab">This ${n>1?'turn':'year'} you</div>${acts.length?`<ul class="glist">${acts.map(a=>`<li>${esc(a.t)}</li>`).join('')}</ul>`:'<p class="mut" style="margin:6px 0 0">changed nothing.</p>'}`,
  acts:`<button class="pri" data-g="endyear">End ${yrLab(st)}</button>`,back:G.did.build?'build':'rules'})}
const NEXT={plans:pRules,rules:pResearch,research:pBuild,build:pEnd};
function g(k){const st=G&&G.st;if(!G)return;const[a,b,c]=k.split(':');
 if(a==='close'){closeOverlay();render();return}
 if(a==='plans')return pPlans();if(a==='world')return pWorld();if(a==='start'){endReview();return G.coop?pPlans():pRules()}if(a==='rules')return pRules();if(a==='research')return pResearch();if(a==='build')return pBuild();if(a==='end')return pEnd();
 if(a==='next'){G.did[b]=true;return NEXT[b]()}
 if(a==='pickRule')return pPickRule();if(a==='rule')return pRule(b);
 if(a==='lvl'){const R=RU[b],r=S.setRule(st,b,+c);if(typeof r==='string'){toast(r);return}G.did.rules=true;FC.sig='';render();toast(`${R.name}: ${R.levels[+c].toLowerCase()}.`);return pRules()}
 if(a==='pickTech')return pPickTech();if(a==='pickStop')return pPickStop();if(a==='tech')return pTech(b);
 if(a==='fund'){const r=S.toggleFund(st,b);if(r){toast(r);return}G.did.research=true;FC.sig='';render();toast(`${st.tech[b].funded?'Funding':'Stopped funding'} ${TC[b].name.toLowerCase()}.`);return pResearch()}
 if(a==='pickSector')return pPickSector();if(a==='sector')return pPickProject(b);if(a==='proj')return startPlace(b);
 if(a==='card')return cardDone();if(a==='quickEnd')return quickEnd();if(a==='chap')return pChapter();if(a==='order'){const n=+b;S.setOrder(st,PLACE,n);toast(n?`Standing order: ${n} a year from ${st.year+1}, on the best open spots you can afford`:'Standing order stopped');placeBar();return}if(a==='ostop'){S.setOrder(st,b,0);toast('Standing order stopped');pBuild();return}if(a==='placeBuild')return placeBuild();if(a==='placeNot'){SEL=null;selDraw();placeCallout();return}if(a==='placeCancel')return placeCancel();if(a==='placeDone')return placeDone();if(a==='pick'){SEL=+b;tipHide();selDraw();placeCallout();return}
 if(a==='endyear'){closeOverlay();return endYear()}
 if(a==='tab'){closeOverlay();showTab(b);return}}

// ---------------------------------------------------------------- the 11 Dec plan: 2100, tipping moments, the budget view
// the horizon projections speak of: 2050 while the game is before it, 2100 after
const HZ=()=>G&&G.st.year>2050?CFG.end:2050;
const yrLab=st=>{const n=S.turnLen(st);return n>1?`${st.year}–${String(st.year+n-1).slice(2)}`:`${st.year}`};
const gOf=(st,h)=>(st&&st.gnd&&st.gnd[h.i])||h.g;
// ---- the tipping moment: a full-screen picture, then the globe turns to the place, then a decision
// The pictures are placeholders, drawn here in pixels until the painted ones come (Runway, once Anneka says go ahead).
function tipNoise(seed){const h=(x,y)=>{let t=(x*374761393+y*668265263+seed*1442695041)|0;t=Math.imul(t^(t>>>13),1274126177);return((t^(t>>>16))>>>0)/4294967296};
 const s=t=>t*t*(3-2*t);return(x,y)=>{const x0=Math.floor(x),y0=Math.floor(y),fx=s(x-x0),fy=s(y-y0),a=h(x0,y0),b=h(x0+1,y0),c=h(x0,y0+1),d=h(x0+1,y0+1);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy}}
function paintTip(cv,e,seed){if(!cv)return;const W=cv.width,H=cv.height,c=cv.getContext('2d'),im=c.createImageData(W,H),D=im.data,n=tipNoise(seed|0),fb=(x,y,o=3)=>{let v=0,a=.5,f=1;for(let k=0;k<o;k++){v+=a*n(x*f,y*f);a/=2;f*=2}return v};
 const hx=s=>[1,3,5].map(k=>parseInt(s.slice(k,k+2),16)),lerp=(A,B,t)=>A.map((v,i)=>v+(B[i]-v)*t),grad=(cs,t)=>{t=clamp(t,0,.999)*(cs.length-1);const i=Math.floor(t);return lerp(hx(cs[i]),hx(cs[i+1]),t-i)};
 const px=(x,y)=>{const u=x/W,v=y/H;let col;
  switch(e.kind==='carbon'?e.id:e.kind){
   case'ice':{const hz=.42+.05*fb(u*3,0),cl=.58+.08*fb(u*6,1)+.03*Math.sin(u*40);if(v<hz)col=grad(['#0d1426','#1d2c4a','#3b5a7a'],v/hz).map((q,i)=>q+(i===1?40:0)*Math.max(0,fb(u*4,v*8)-.55)*3);
    else if(v<cl)col=grad(['#e9f0f5','#a9c3d6','#7d9bb8'],(v-hz)/(cl-hz)+.25*fb(u*22,v*3)).map(q=>q-(n(u*60,v*4)>.78?55:0));
    else{const w=fb(u*14,v*30);col=grad(['#1a2a3c','#0b141f'],(v-cl)/(1-cl));if(w>.62)col=grad(['#dfe9f1','#9db6ca'],w)}break}
   case'reef':{const d=fb(u*5,v*5),b=fb(u*12+7,v*12);col=grad(['#1e6f7c','#2a8f95','#58b6ad'],d);if(b>.55)col=grad(['#f3efe6','#e8d6cc','#c9a79b'],(b-.55)*3+.2*n(u*50,v*50));else if(b>.48)col=grad(['#c98a6e','#a2674f'],n(u*40,v*40));break}
   case'permafrost':{const hz=.34;if(v<hz)col=grad(['#58606a','#8a9097'],v/hz);else{const g=fb(u*6,v*10),p=fb(u*9+3,v*9);col=grad(['#6b6a48','#5a5137','#3f3828'],g);if(p>.6)col=grad(['#3e5664','#8fa4ae'],(p-.6)*3);if(p>.56&&p<=.6)col=[45,38,28]}break}
   case'amazon':{const hz=.36,smoke=fb(u*3,v*4);if(v<hz)col=lerp(grad(['#c99a63','#e0b07a','#e9c895'],v/hz),[110,100,95],smoke*.6);else{const edge=.38+.25*fb(0,v*6)+.15*(v-hz),g=fb(u*16,v*16);col=u<edge?grad(['#1f4d2a','#2f6b37','#3f7f3d'],g):grad(['#b7924f','#9d7a3e','#7a5d33'],g);if(u>edge&&u<edge+.05)col=[60,40,30]}break}
   case'boreal':{const hz=.5;if(v<hz)col=grad(['#3a2a2a','#a5502c','#e08a3c'],v/hz+.2*fb(u*4,v*3));else col=grad(['#2a2320','#1a1614'],(v-hz)/(1-hz));
    const tx=(u*26)%1,base=hz+.04*fb(u*3,2)+.18*n(Math.floor(u*26),5),w=.5-Math.abs(tx-.5);if(v>base-(w*2.6)*(.25+.2*n(Math.floor(u*26),9))&&v<base+.25)col=n(Math.floor(u*26),3)>.7?[70,30,20]:[22,18,16];break}
   case'circ':{const cx=.5,cy=1.6,r=Math.hypot(u-cx,(v-cy)*.56);if(r>1.02)col=grad(['#05070d','#0b1220'],v);else if(r>1.0)col=[90,140,200];else{const o=grad(['#0e2a4a','#123a63','#1b4c7a'],fb(u*4,v*4)),sw=fb(u*5+Math.sin(v*9)*.4,v*5);col=sw>.58?lerp(o,[235,240,245],(sw-.58)*3.2):o}break}
   case'water':{const ridge=.3+.22*fb(u*4,0)+.08*fb(u*14,1);if(v<ridge)col=grad(['#7d8b99','#aeb7bf'],v/ridge);else{const g=fb(u*8,v*8),riv=Math.abs(u-.5-.12*Math.sin(v*7))<.006+.01*(v-ridge);col=grad(['#7b6f63','#6a5c4f','#55493e'],g);if(riv)col=[92,140,170]}break}
   case'good':{const hz=.3;if(v<hz)col=grad(['#6aa6d6','#a9cde6'],v/hz);else{const g=fb(u*10,v*10),edge=.55+.15*fb(u*5,3);col=v<edge?grad(['#d8b072','#c79a5a'],g):grad(['#7c9a4a','#5d8a3c','#4a7334'],g);if(Math.abs(v-edge)<.015)col=[160,150,80]}break}
   default:col=grad(['#222','#444'],v)}
  return col};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c2=px(x,y),k=(y*W+x)*4,q=v=>Math.round(clamp(v,0,255)/8)*8;D[k]=q(c2[0]);D[k+1]=q(c2[1]);D[k+2]=q(c2[2]);D[k+3]=255}
 c.putImageData(im,0,0)}
function tipMoment(){const st=G.st,id=st.tip.ask[0];if(!id){afterTips();return}const e=S.TEL[id],y=st.tip.at[id];
 overlay(`<div class="tipm"><canvas id="tipcv" width="240" height="135"></canvas><div class="tipshade"></div><div class="tiptx"><div class="lab"><span style="color:${e.kind==='good'?'#86b06f':'#d9734f'}">●</span> ${e.kind==='good'?'A tipping point, the good kind':'Tipping point'} · ${y} · ${f2(st.T)} °C</div><h2 class="serif">${esc(e.title)}</h2>${e.lines.map(l=>`<p>${esc(l)}</p>`).join('')}
  <div class="macts"><button class="cream" data-tipgo="${id}">See where →</button></div><p class="tipph">Placeholder picture, drawn in code. The painting comes later.</p></div></div>`,'full tipov');
 paintTip($('tipcv'),e,(G.seed|0)+e.h)}
function tipWhere(id){const e=S.TEL[id];closeOverlay();showTab('planet');spinTo(e.ln);TIPFOCUS=id;drawGlobe();setTimeout(()=>{if(G.st.tip.ask[0]===id)tipDecide(id)},1300)}
let TIPFOCUS=null;
function tipDecide(id){const st=G.st,e=S.TEL[id],opts=S.tipOpts(id),prep=st.tip.prep&&st.tip.prep[id];
 gp({step:`Tipping point · ${e.name} · ${st.tip.at[id]}`,title:e.kind==='good'?'Make the most of it?':'How do you respond?',text:`${e.lines[1]}${prep?' You prepared for this: your first response costs nothing.':''} It can't be undone: ${e.the} ${e.pl?'stay':'stays'} tipped even if warming falls.`,
  body:`<div class="gl">${opts.map(o=>{const can=prep||st.money>=o[3];return`<button class="gi" data-tipr="${id}:${o[0]}" ${can?'':'disabled'}><span><span class="n">${esc(o[1])}</span><span class="s">${esc(o[2])}</span></span><span class="r"><b>${prep?'prepared · free':o[3]?'$'+o[3]+'bn':'no cost'}</b>${o[4]?'−'+o[4]+' support':can?'':'<span class="why">you have $'+Math.round(st.money)+'bn</span>'}</span></button>`}).join('')}
   <button class="gi" data-tipr="${id}:none"><span><span class="n">${e.kind==='good'?'Let it happen':'Carry on'}</span><span class="s">Spend nothing now</span></span><span class="r"><b>free</b></span></button></div>`})}
function tipAnswer(id,key){const st=G.st,r=S.tipRespond(st,id,key);if(r){toast(r);return}TIPFOCUS=null;FC.sig='';closeOverlay();if(st.tip.ask.length)tipMoment();else{render();startReview(G.before,G.lastEv)}}

// ---- the Budget tab: CO₂ emitted since 2027 as a road, the budgets as gates and the tipping points as places along it
// Gt → warming: the game's budgets (87 / 457 / 1,007 Gt from 2027 for 1.5 / 1.7 / 2 °C, IGCC 2025) and above 2 °C their
// last slope (about 1,830 Gt per °C, extrapolated). Each turn the road is shifted by what the sim's warming actually is
// against that line, so methane cuts (less warming per tonne) push every tipping point further along, and cleaner air
// pulls them closer.
const GPTS=()=>[[0,CFG.T0],[CFG.cb0,1.5],[CFG.cb17,1.7],[CFG.cb20,2.0]],GSL=(CFG.cb20-CFG.cb17)/0.3;
function gToT(g){const P=GPTS();if(g<=0)return CFG.T0+g/(P[1][0]/(P[1][1]-P[0][1]));for(let i=1;i<P.length;i++)if(g<=P[i][0]){const[a,x]=P[i-1],[b,y]=P[i];return x+(y-x)*(g-a)/(b-a)}return 2+(g-CFG.cb20)/GSL}
function tToG(t){const P=GPTS();if(t<=P[0][1])return(t-P[0][1])*(P[1][0]/(P[1][1]-P[0][1]));for(let i=1;i<P.length;i++)if(t<=P[i][1]){const[a,x]=P[i-1],[b,y]=P[i];return a+(b-a)*(t-x)/(y-x)}return CFG.cb20+(t-2)*GSL}
const roadOff=st=>st.T-gToT(st.cum);
const roadG=(st,t)=>tToG(t-roadOff(st));   // Gt from 2027 at which the world reaches warming t, on today's link
function budgetView(){const st=G.st,p=plan(),na=noAct(),off=roadOff(st),pe=(p.traj||[]).at(-1)||{T:st.T,cum:st.cum},ne=(na.traj||[]).at(-1)||pe,cb=carbon(st);
 const W=1100,L=210,R=30,T0=1.3,T1=4.6,X=t=>L+(clamp(t,T0,T1)-T0)/(T1-T0)*(W-L-R),RH=19,Y0=96,rows=S.TIPEL,H=Y0+rows.length*RH+72,o=[];
 STEP_T.forEach((t0,i)=>{const t1=STEP_T[i+1]??99,a=Math.max(t0,T0),b=Math.min(t1,T1);if(b>a)o.push(`<rect x="${X(a).toFixed(1)}" y="58" width="${(X(b)-X(a)).toFixed(1)}" height="12" fill="${STEP_C[i+1]}"/>`)});
 // Gt along the top, on today's link; °C along the bottom of the band
 let last=-99;[0,CFG.cb0,CFG.cb17,CFG.cb20,1500,2000,2500,3000,4000,5000].forEach(g=>{const x=X(gToT(g)+off);if(x<L||x>W-R||x-last<52)return;last=x;o.push(`<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="44" y2="58" stroke="#6d655c"/><text x="${x.toFixed(1)}" y="38" text-anchor="middle" class="rg">${g.toLocaleString('en')}${g===0?' Gt':''}</text>`)});
 [1.5,2,2.5,3,3.5,4,4.5].forEach(t=>o.push(`<text x="${X(t).toFixed(1)}" y="84" text-anchor="middle" class="rt">${t} °C</text>`));
 o.push(`<text x="0" y="38" class="rl">CO₂ emitted from 2027</text><text x="0" y="68" class="rl">Peak warming</text>`);
 // the three budgets as gates
 o.push(`<text x="0" y="14" class="rl">Budgets (50%)</text>`);[[1.5,'1.5 °C','end'],[1.7,'1.7 °C','start'],[2,'2 °C','middle']].forEach(([t,l,a])=>o.push(`<line x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="18" y2="${H-40}" stroke="#efe7da" stroke-opacity=".35" stroke-dasharray="2 4"/><text x="${(X(t)+(a==='end'?-4:a==='start'?4:0)).toFixed(1)}" y="14" text-anchor="${a}" class="rgate">${l}</text>`));
 // tipping elements: the range you can see (narrowed by monitoring), dot at its centre; tipped = solid, with the year
 rows.forEach((e,i)=>{const y=Y0+i*RH,[lo,c,hi]=S.tipRange(st,e),tp=st.tip.at[e.id],s=tp!=null?3:st.T>=c?2:st.T>=lo?1:0,col=s===3?(e.kind==='good'?'#86b06f':'#c0432f'):TIPSC[s]||'#6d655c',q=p.tips&&p.tips[e.id];
  o.push(`<g data-road="${i}"><rect x="0" y="${y-4}" width="${W}" height="${RH}" fill="transparent"/><text x="0" y="${y+9}" class="${s===3?'rtl3':s?'rtl'+s:'rtl'}">${esc(e.name)}</text>`,
   `<line x1="${X(lo).toFixed(1)}" x2="${X(hi).toFixed(1)}" y1="${y+5}" y2="${y+5}" stroke="${s?col:'#4a4239'}" stroke-width="${s===3?4:2.5}" stroke-linecap="round" stroke-opacity="${s===3?.9:s?.6:1}"/>`,
   hi>T1?`<path d="M${W-R+3} ${y+1}l5 4-5 4z" fill="${s?col:'#4a4239'}"/>`:'',
   c<=T1?`<circle cx="${X(c).toFixed(1)}" cy="${y+5}" r="4" fill="${s>=2?col:'#171411'}" stroke="${s?col:'#8a8175'}" stroke-width="1.8"/>`:'',
   s===3?(X(hi)<W-R-110?`<text x="${(X(hi)+10).toFixed(1)}" y="${y+9}" class="rtip">${e.id==='coral'?'tipping before 2027':'tipped '+tp}</text>`:`<text x="${W-R}" y="${y-1}" text-anchor="end" class="rtip">tipped ${tp}</text>`):'','</g>')});
 // now, your plan and no action at the end of the game
 const vl=(t,a)=>`<line x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="52" y2="${H-50}" ${a}/>`;
 o.push(vl(ne.T,'stroke="#a39a8c" stroke-width="2" stroke-dasharray="0.1 4.5" stroke-linecap="round"'),vl(pe.T,'stroke="#f0b45a" stroke-width="2" stroke-dasharray="6 4"'),vl(st.T,'stroke="#f0b45a" stroke-width="3"'),
  `<path d="M${X(st.T).toFixed(1)} 72l-6 -8h12z" fill="#f0b45a" stroke="#171411" stroke-width="1.2"/>`,
  ...[[st.T,'rnow',`You are here · ${Math.round(st.cum).toLocaleString('en')} Gt · ${f2(st.T)} °C`,H-34],[pe.T,'rplan',`Your plan, ${CFG.end}: ${Math.round(pe.cum).toLocaleString('en')} Gt · ${f2(pe.T)} °C`,H-18],[ne.T,'rna',`No action, ${CFG.end}: ${Math.round(ne.cum).toLocaleString('en')} Gt · ${f2(ne.T)} °C`,H-2]].map(([t,c,txt,y])=>{const x=X(t),a=x<L+120?'start':x>W-R-150?'end':'middle';return`<text x="${x.toFixed(1)}" y="${y}" text-anchor="${a}" class="${c}">${txt}</text>`}));
 const road=`<svg class="road" id="roadsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="The carbon road: CO₂ emitted from 2027 against the budgets and the tipping points">${o.join('')}</svg>`;
 // when: the gates and the tipping points, on your plan and with no action
 const yb=(r,k)=>r.yb&&r.yb[k]?r.yb[k]:null,gate=(l,k)=>{const a=st.cum>=[CFG.cb0,CFG.cb17,CFG.cb20][k];return`<tr><td>${l} °C budget</td><td>${[CFG.cb0,CFG.cb17,CFG.cb20][k]} Gt</td><td class="${a?'coral':''}">${a?'spent':yb(p,k)?'spent in '+yb(p,k):'not spent by '+CFG.end}</td><td class="mut">${yb(na,k)?'spent in '+yb(na,k):'not by '+CFG.end}</td></tr>`};
 const tw=(e)=>{const tp=st.tip.at[e.id],q=p.tips&&p.tips[e.id],qn=na.tips&&na.tips[e.id],[lo,c]=S.tipRange(st,e),fmt=q=>!q?`unlikely by ${CFG.end}`:`${q.p>=.75?'likely':q.p>=.4?'about even':'possible'} · around ${q.y}`;
  return`<tr><td>${esc(e.name)} <span class="mut">${esc(e.what)}</span></td><td>${lo.toFixed(1)}–${c.toFixed(1)} °C · ${Math.max(0,Math.round(roadG(st,lo))).toLocaleString('en')} Gt</td><td class="${tp!=null?(e.kind==='good'?'green':'coral'):q&&q.p>=.4?'amb':''}">${tp!=null?(e.id==='coral'?'already tipping in 2027':'tipped in '+tp):fmt(q)}</td><td class="mut">${e.id==='coral'?'already tipping':fmt(qn)}</td></tr>`};
 const saved=Math.round(ne.cum-pe.cum);
 $('bu').innerHTML=nb(`<div class="lab">Carbon budget · ${yrLab(st)}</div><h2 class="serif">${Math.round(st.cum).toLocaleString('en')} Gt emitted since 2027. ${cb.k===0?`${Math.round(cb.left)} Gt left for 1.5 °C.`:(sp=>`The ${sp.length>2?sp.slice(0,-1).join(', ')+' and '+sp.at(-1):sp.join(' and ')} °C budget${sp.length>1?'s are':' is'} spent.`)(cb.all.filter(b=>b.left<=0).map(b=>b.l))} Your plan reaches ${Math.round(pe.cum).toLocaleString('en')} Gt by ${CFG.end}.</h2>
  <div class="bnums"><div><b>${Math.round(st.E)} Gt</b><small>a year now</small></div><div><b class="${saved>60?'green':saved<-60?'coral':''}">${Math.abs(saved)<60?'about the same':(saved>0?'−':'+')+Math.abs(saved).toLocaleString('en')+' Gt'}</b><small>your plan against no action, by ${CFG.end}</small></div><div><b>${Object.keys(st.tip.at).length}</b><small>tipping elements tipped so far</small></div><div><b>${sgn(off)} °C</b><small>warming beyond what CO₂ alone explains (methane, haze, geoengineering)</small></div></div>
  <div class="roadw">${road}</div>
  <div class="tleg"><span><i class="ln am"></i>Now</span><span><i class="ln am ds"></i>Your plan, ${CFG.end}</span><span><i class="ln dt"></i>No action, ${CFG.end}</span><span><i class="tdot"></i>Dot: central estimate · line: where a tip is possible</span>${st.tech.monitor.stage>=2?'<span>Ranges narrowed by ocean and ice monitoring</span>':''}</div>
  <div class="bgrid"><div><div class="lab">When</div><table class="btab"><thead><tr><th></th><th>Threshold</th><th>Your plan</th><th>No action</th></tr></thead><tbody>${[['1.5',0],['1.7',1],['2',2]].map(([l,k])=>gate(l,k)).join('')}${S.TIPEL.map(tw).join('')}</tbody></table>
   <p class="mut bnote">Tipping odds come from 8 runs of your plan, each drawing its own thresholds inside the ranges you can see, so they are a forecast, not this world's hidden values. "Possible" means a tip in some runs, "likely" in most.</p></div>
   <div class="bside"><div class="lab">How the road works</div><p>The road is CO₂ emitted since 2027. Warming follows it almost in step: the game's budgets put 1.5 °C at 87 Gt, 1.7 °C at 457 Gt and 2 °C at 1,007 Gt (IGCC 2025), and past 2 °C the road keeps that last slope, about 1,830 Gt per degree (extrapolated).</p>
   <p>Other gases move the road. Cutting methane lowers warming without changing CO₂, so it pushes every tipping point further away, in Gt. Cleaner air removes a little cooling haze and pulls them closer. Solar geoengineering hides warming but not the CO₂.</p>
   <div class="lab" style="margin-top:14px">What your choices cost</div><p>Building releases CO₂ before it saves any: the build card shows how much, when it pays back, and what the project does to your plan's total by ${CFG.end}. Rules show the same in their options.</p></div></div>`)}
// a project's effect on the road: your plan's CO₂ to 2100 with it and without it (cached per board state)
const ROADC={};
function roadDelta(mut,key){const k=sigOf(G.st)+'|'+key;if(ROADC[k]==null){const a=plan(),b=S.forecast(G.st,mut,8,true);ROADC[k]=((b.traj||[]).at(-1)?.cum??0)-((a.traj||[]).at(-1)?.cum??0)}return ROADC[k]}
const roadLine=d=>`${d<0?'−':'+'}${Math.abs(Math.round(d)).toLocaleString('en')} Gt CO₂ by ${CFG.end} on your plan`;

// ---- the tipping panel on the planet: positive tipping points under the warning bar
function posPanel(){const st=G.st;return`<div class="lab" style="margin-top:2px">Positive tipping points</div><div class="posl">${S.POSTIP.map(p=>{const at=st.pos[p.id],ix=p.idx?p.idx(st):null;
 return`<div class="posr" title="${esc(p.note)}"><span class="pn">${esc(p.name)}</span>${at!=null?`<span class="green">${p.start?(p.start==='world'?'spreading worldwide':'spreading in leading markets'):'spreading since '+at}</span>`:`<span class="pb"><i style="width:${clamp((2-ix)/1*100,4,100).toFixed(0)}%"></i></span><span class="mut">${ix.toFixed(2)}× the fossil cost</span>`}</div>`}).join('')}</div><p class="tipnote">Once a clean option is cheaper than the fossil one it spreads on its own (Global Tipping Points Report 2025). Research and building push the rest over the line.</p>`}

// ---- research: a tree of six lanes worked by labs (three, a fourth can be earned); forks keep both sides open
function stepStrip(k){const st=G.st,nx={rules:['research','Next: research'],research:['build','Next: build']}[k];
 return`<div class="sstrip"><span class="lab">Step ${STEPN[k]} of 3 · ${k==='rules'?'Rules':'Research'} · ${yrLab(st)}${G.coop?' · '+RG[G.coop].name:''}</span><span class="mut">${k==='rules'?'Set the level of any rule. Changes apply from next year; rules take about two years to bite.':'Put labs on tracks. Several labs can work one track to speed it up.'}</span>${chapChip()}<button data-g="quickEnd" title="Keep every rule, lab and standing order as it is and end the year">Keep everything · end ${yrLab(st)}</button><button class="pri" data-g="next:${k}">${nx[1]} →</button></div>${k==='rules'?winBanner():''}`}
const LANES=[['Power',[['perov'],['fwind'],['egs'],['smr']]],['Storage and grids',[['smart'],['battery','storage'],['supergrid']]],['Industry and food',[['protein'],['steel']]],['Carbon removal',[['ccsmon'],['dac','weather'],['remscale']]],['Earth science and adaptation',[['monitor'],['warn'],['crops']]],['Moonshots',[[],[],['fusion'],['sai']]]];
const UNLOCK={perov:'opens cloudier ground',fwind:'opens deep sea hexes',supergrid:'links neighbouring grids',monitor:'narrows the tipping ranges',warn:'warns before a tip',sai:'unlocks a rule',fusion:'unlocks fusion plants',weather:'unlocks a project'};
const pFund=(st,T,n)=>T.speculative?(n?1-Math.pow(0.88,n):0.01):T.solo?(n?1-Math.pow(0.65,n):0.01):(n?1-Math.pow(0.65,n):S.techOk(st,T)?0.12:0);
const nLabs=(st,id)=>st.tech[id].funded?(st.tech[id].n||1):0;
function eta(id,n){n=n===true?Math.max(1,nLabs(G.st,id)):n===false?0:n;const st=G.st,T=TC[id],t=st.tech[id];if(t.stage>=3)return 0;let y=0;const sp=n?1+0.5*(n-1):1;for(let s=t.stage;s<3;s++){const p=pFund(st,T,n);if(!p)return 999;const k=Math.max(1,(T.minY[s]-(s===t.stage?t.yrs:0))/sp);y+=Math.ceil(k)-1+1/p}return Math.round(y)}
const etaTxt=e=>e>=999||G.st.year+e>CFG.end?`not by ${CFG.end}`:`about ${G.st.year+e}`;
const labsBusy=st=>S.labsUsed(st);
const forkOf=T=>T.fork?TECHS.find(X=>X.fork===T.fork&&X.id!==T.id):null;
function research(){const st=G.st,n=labsBusy(st);
 const card=id=>{const T=TC[id],t=st.tech[id],mat=t.stage>=3,ok=S.techOk(st,T),ef=eta(id,true),en=eta(id,false),fk=forkOf(T);
  return`<button class="tc${t.funded?' f':''}${TECH===id?' sel':''}${!ok&&!mat?' lk':''}" data-tech="${id}">${TECHART[id]?`<img class="tci" src="${AS}tile-${TECHART[id]}.webp" alt="">`:''}<span class="n">${t.funded?'<i></i>':''}${T.name}${nLabs(st,id)>1?` <em class="nl">×${nLabs(st,id)} labs</em>`:''}</span>${fk?`<span class="fk">fork · or ${esc(fk.name.toLowerCase())}</span>`:''}${UNLOCK[id]&&!mat?`<span class="ul">${UNLOCK[id]}</span>`:''}<span class="m">${mat?'<span class="ok">mature</span>':!ok&&!t.funded?`needs ${esc(S.techNeedText(T))}`:`${STAGES[t.stage].toLowerCase()} · ${t.funded?`<b>mature ${etaTxt(ef)}</b>`:`mature ${etaTxt(en)}, <b>${etaTxt(ef).replace('about ','')}</b> with a lab`}`}</span><span class="bars">${stageBars(id)}</span></button>`};
 const L=Object.keys(S.LRN).filter(pid=>PJ[pid]).map(pid=>{const b=(st.built||{})[pid]||0,k=S.learn(st,pid);return`<span><b>${esc(PJ[pid].name.split(',')[0])}</b> ${b?`${b} built · −${Math.round((1-k)*100)}%`:'none built yet'} <em>${Math.round(S.LRN[pid][0]*100)}% a doubling</em></span>`}).join('');
 $('rl').innerHTML=stepStrip('research')+`<div class="rhead"><div><div class="lab">Research · ${yrLab(st)}</div><h2>${n} of ${st.labs} labs busy · $${n*CFG.fundCost}bn a year</h2></div><p>Each lab works on one track; several labs on one track speed it up. Arrows show what a track needs first; tracks without a lab still creep forward. Taking every lab off a track loses most of its progress at that stage. Forks keep both sides open: the first one you build gets cheaper first.</p></div>`+
  LANES.map(([nm,tiers])=>`<div class="lane"><div class="lab">${nm}</div><div class="tree">${tiers.map((ids,k)=>`<div class="tier${ids.length?'':' empty'}${k&&ids.length&&tiers[k-1].length?' arr':''}">${ids.map(card).join('')}</div>`).join('')}${'<div class="tier empty"></div>'.repeat(4-tiers.length)}</div></div>`).join('')+
  `<div class="lc"><span class="lab">Learning by doing</span><span class="mut">Every project built makes the next of its kind cheaper. Built on the board, not researched here.</span><div class="lcl">${L}</div></div>
  <div class="lc"><div style="flex:1 1 100%">${posPanel()}</div></div>`;
 const T=TC[TECH],t=st.tech[TECH],mat=t.stage>=3,ok=S.techOk(st,T),nl=nLabs(st,TECH),ef=eta(TECH,Math.max(1,nl)),en=eta(TECH,0),e2=eta(TECH,nl+1),fk=forkOf(T),full=n>=st.labs;
 $('rr').innerHTML=`<div class="lab">Selected track</div><h2>${T.name}</h2><div class="chips">${t.funded?`<span class="chip f">${nl>1?nl+' labs':'In a lab'}</span>`:''}<span class="chip">${STAGES[t.stage]}</span>${T.speculative||T.solo?'<span class="chip">Moonshot</span>':''}${fk?'<span class="chip">Fork</span>':''}</div>
  <p class="mut" style="margin-top:14px">${T.note}</p>${!ok&&!mat?`<p class="coral" style="font-size:13.5px">Needs ${esc(S.techNeedText(T))} before a lab can work on it.</p>`:''}${fk?`<p class="mut" style="font-size:13px">Fork: ${esc(fk.name)} stays open too. A lab on one is a lab not on the other.</p>`:''}
  <div class="stg">${STAGES.map((s,i)=>`<div><div class="lab">${s.replace('Demonstration','Demo').replace('Early adoption','Early use')}</div><i><b class="${i===t.stage&&t.funded?'a':''}" style="width:${i<t.stage||mat?100:i===t.stage?Math.min(90,100*t.yrs/Math.max(1,T.minY[i])):0}%"></b></i></div>`).join('')}</div>
  <div class="row2" style="font-size:12.5px;margin-top:8px"><span>${mat?'Mature':`${f1(t.yrs)} of ${T.minY[t.stage]} minimum years done at this stage`}</span><span>${mat?'':`then ${Math.round(pFund(st,T,Math.max(1,nl))*100)}% a year with ${Math.max(1,nl)} lab${nl>1?'s':''}`}</span></div>
  <div class="rnums"><div><b class="${t.funded?'amb':''}">${mat?'done':etaTxt(ef).replace('about ','')}</b><small>Mature, with ${Math.max(1,nl)} lab${nl>1?'s':''}</small></div><div><b>${mat?'—':etaTxt(e2).replace('about ','')}</b><small>with ${nl+1} labs</small></div><div><b>${mat?'—':etaTxt(en).replace('about ','')}</b><small>with none</small></div></div>
  <div class="racts">${mat?'<p class="mut">Nothing left to research.</p>':!ok&&!nl?`<button disabled>Locked</button>`:`<div class="labst"><span><b>${nl}</b> lab${nl===1?'':'s'} on this track<br><span class="mut">$${CFG.fundCost}bn a year each · ${n} of ${st.labs} labs busy</span></span><button data-labs="${TECH}:${nl-1}" ${nl?'':'disabled'} aria-label="One lab fewer">−</button><button class="cream" data-labs="${TECH}:${nl+1}" ${full||nl>=4||st.money<CFG.fundCost?'disabled':''} aria-label="One more lab">+</button></div>${full&&!nl?'<p class="mut" style="font-size:12.5px">All labs are busy: take one off another track first.</p>':''}`}</div>`}
// step 2 of the year: research, one lab at a time
function pResearch(){G.step='research';closeOverlay();showTab('research')}
function pResearchList(){const st=G.st,fund=TECHS.filter(T=>st.tech[T.id].funded),n=fund.length;G.step='research';
 gp({step:stepLab('research'),title:`Any research in ${yrLab(st)}?`,text:`You have ${st.labs} labs. Each works on one track at a time for $${CFG.fundCost}bn a year, and makes it much likelier to reach its next stage. Money never beats a stage's minimum years, and moving a lab to another track loses most of its progress there.`,
  body:`<div class="gfacts"><div><b>${n} of ${st.labs}</b><small>labs busy</small></div><div><b>$${n*CFG.fundCost}bn</b><small>a year on research</small></div><div><b>$${Math.round(st.money)}bn</b><small>to spend now</small></div></div>${n?`<div class="rows">${fund.map(T=>`<div><span>${T.name}</span><span class="mut">${STAGES[st.tech[T.id].stage].toLowerCase()} · mature ${etaTxt(eta(T.id,true))}</span></div>`).join('')}</div>`:'<p class="mut" style="margin:0">Every lab is empty.</p>'}`,
  acts:`<button data-g="pickTech" ${n>=st.labs?'disabled':''}>${n>=st.labs?'All labs busy':'Put a lab on a track'}</button>${n?'<button data-g="pickStop">Free a lab</button>':''}<button class="pri" data-g="next:research">${n?'Keep these':'Not now'} · next: build →</button>`})}
function techRow(T){const st=G.st,t=st.tech[T.id],ok=S.techOk(st,T),ef=eta(T.id,true),en=eta(T.id,false),fk=forkOf(T),ln=LANES.find(L=>L[1].some(ids=>ids.includes(T.id)));
 return`<button class="gi${t.funded?' on':''}" data-g="tech:${T.id}" ${!ok&&!t.funded?'disabled':''}>${TECHART[T.id]?`<img class="gim" src="${AS}tile-${TECHART[T.id]}.webp" alt="">`:'<i class="gim"></i>'}<span style="margin-right:auto"><span class="n">${T.name}</span><span class="s">${ln?ln[0]+' · ':''}${STAGES[t.stage]}${fk?` · fork with ${fk.name.toLowerCase()}`:''}${UNLOCK[T.id]?' · '+UNLOCK[T.id]:''}</span></span><span class="r">${!ok&&!t.funded?`<span class="why">needs ${esc(S.techNeedText(T))}</span>`:`<b>${t.funded?'In a lab · ':''}mature ${etaTxt(ef)}</b>${t.funded?'if it keeps its lab':`with a lab · ${etaTxt(en)} without`}`}</span></button>`}
function pPickTech(){const st=G.st,list=TECHS.filter(T=>!st.tech[T.id].funded&&st.tech[T.id].stage<3).sort((a,b)=>S.techOk(st,b)-S.techOk(st,a));
 gp({step:stepLab('research'),title:'Which track gets a lab?',text:`${labsBusy(st)} of ${st.labs} labs busy. Years are roughly when each track would reach Mature.`,body:`<div class="gl">${list.map(techRow).join('')||'<p class="mut">Every track is in a lab or mature.</p>'}</div><button class="glink" data-g="tab:research">See the whole research tree →</button>`,back:'research'})}
function pPickStop(){const st=G.st,list=TECHS.filter(T=>st.tech[T.id].funded);gp({step:stepLab('research'),title:'Free which lab?',text:`It keeps about a quarter of the years done at its current stage, and you get this year's $${CFG.fundCost}bn back only if you started it this year.`,body:`<div class="gl">${list.map(techRow).join('')}</div>`,back:'research'})}
function pTech(id){const st=G.st,T=TC[id],t=st.tech[id],ef=eta(id,true),en=eta(id,false),can=t.paid||st.money>=CFG.fundCost,mat=t.stage>=3,ok=S.techOk(st,T),full=!t.funded&&labsBusy(st)>=st.labs,fk=forkOf(T);TECH=id;
 const bars=`<div class="stg" style="margin-top:4px">${STAGES.map((s,i)=>`<div><div class="lab">${s.replace('Demonstration','Demo').replace('Early adoption','Early use')}</div><i><b class="${i===t.stage&&t.funded?'a':''}" style="width:${i<t.stage||mat?100:i===t.stage?Math.min(90,100*t.yrs/Math.max(1,T.minY[i])):0}%"></b></i></div>`).join('')}</div><p class="gnote">${mat?'Mature.':`${t.yrs} of ${T.minY[t.stage]} minimum years done at ${STAGES[t.stage].toLowerCase()}.`}${fk?` Fork: ${fk.name} stays open too.`:''}</p>`;
 gp({step:stepLab('research'),title:T.name,text:T.note,body:`${bars}<div class="gfacts" style="margin-top:14px"><div><b class="amb">${mat?'done':etaTxt(ef)}</b><small>Mature, with a lab</small></div><div><b>${mat?'—':etaTxt(en)}</b><small>without one</small></div><div><b>$${CFG.fundCost}bn</b><small>a year, paid up front</small></div></div>`,
  acts:mat?'':t.funded?`<button data-g="fund:${id}">Free this lab</button>`:!ok?`<span class="mut">Needs ${esc(S.techNeedText(T))} first</span>`:full?`<span class="mut">All ${st.labs} labs are busy: free one first</span>`:`${can?'':`<span class="mut">You have $${Math.round(st.money)}bn</span>`}<button class="pri" data-g="fund:${id}" ${can?'':'disabled'}>Put a lab on it · $${CFG.fundCost}bn a year</button>`,back:t.funded?'pickStop':'pickTech'})}

// ---------------------------------------------------------------- momentum (11 Dec 2026): cards after the year (positive
// tipping points, summits with their chapter, warming's peak, windows of opportunity), "avoided" numbers, chapter goals,
// standing orders, coal plants going dark, haze on the globe and the ending's reveal of this world's hidden thresholds
const POSFX={heatp:'Homes and offices worldwide switch to heat pumps, so energy use falls faster everywhere.',protein:'Diets shift toward alternative proteins: less farmland, less methane and less fertiliser.',steel:'Steelmakers everywhere switch to clean steel, so industry CO₂ falls faster.',fwind:'Floating wind farms go up off every windy coast, so power CO₂ falls faster.',storage:'Long-duration storage spreads with every new grid, so power CO₂ falls faster.'};
const fmtLives=m=>m>=0.95?`${f1(m)} million`:m>=0.001?`${Math.round(m*1000).toLocaleString('en')},000`:'0';
// compared with the no-action world (the mean of its 8 runs): warming and CO₂ avoided so far, and lives saved from
// cleaner air: fossil-fuel air pollution kills about 5.1 million people a year (Lelieveld et al. 2023), roughly in
// proportion to fossil burning, so each year's cut in fossil CO₂ saves that share of them
function avoided(){const st=G.st,na=noAct(),tr=(na&&na.traj)||[];if(st.year<=CFG.start||!tr.length)return null;const at=y=>tr.find(p=>p.year===y),n=at(st.year);if(!n)return null;
 let lives=0;const F0=st.F0||1;st.hist.forEach(h=>{const q=at(h.year);if(q&&q.F!=null&&h.north!=null)lives+=S.FOSSIL_DEATHS*(q.F-(h.north+h.petro+h.rising+h.rest))/F0});
 return{dT:n.T-st.T,dC:n.cum-st.cum,lives:Math.max(0,lives)}}
const avTxt=av=>av?`${av.dT<-0.005?'−':''}${f2(Math.abs(av.dT))} °C · ${Math.round(av.dC)<0?'−':''}${Math.abs(Math.round(av.dC))} Gt`:'—';
function chapState(st){const ch=S.chapterOf(st.year),res=ch.goals.map(g=>{try{return!!g.ok(st)}catch(e){return false}});return{ch,res,n:res.filter(Boolean).length}}
const chapChip=()=>{const{ch,res,n}=chapState(G.st);return`<button class="chapc" data-g="chap" title="This chapter's goals"><span>${ch.from}–${String(ch.to).slice(2)} · ${esc(ch.name)}</span><b>${n} of ${res.length} goals</b></button>`};
function pChapter(){const st=G.st,{ch,res}=chapState(st),done=S.CHAPTERS.filter(c=>st.chres&&st.chres[c.id]),ms=Object.keys(st.ms||{});
 gp({step:'Chapter',title:`${ch.name} · ${ch.from}–${ch.to}`,text:`Goals to meet by the ${ch.to} summit. Each goal met: support +2. All of them: another +3 and $60bn as investors follow. Ticks show where you stand now.`,
  body:`<div class="chgl">${ch.goals.map((g,i)=>`<div class="${res[i]?'ok':''}"><i>${res[i]?'✓':'○'}</i><span>${esc(g.t)}</span></div>`).join('')}</div>
  ${done.length?`<div class="lab" style="margin-top:16px">Earlier chapters</div><div class="rows">${done.map(c=>{const r=st.chres[c.id];return`<div><span>${esc(c.name)}</span><span class="mut">${r.goals.filter(x=>x.ok).length} of ${r.goals.length} goals met</span></div>`}).join('')}</div>`:''}
  ${ms.length?`<div class="lab" style="margin-top:16px">Milestones reached</div><div class="rows">${S.MILES.filter(m=>st.ms[m.id]!=null).map(m=>`<div><span>★ ${esc(m.t)}</span><span class="mut">${st.ms[m.id]}</span></div>`).join('')}</div>`:''}`,
  acts:`<button class="pri" data-g="close">Close</button>`})}
// the cards that come after the year, before the review: one at a time, full screen; milestones go into the review
function nextCard(){const st=G.st;st.cards=st.cards||[];G.miles=G.miles||[];while(st.cards.length&&st.cards[0].k==='mile')G.miles.push(st.cards.shift());const c=st.cards[0];if(!c)return false;cardMoment(c);return true}
function cardDone(){G.st.cards.shift();afterTips()}
function afterTips(){const st=G.st;closeOverlay();render();if(nextCard())return;if(st.over)ending();else startReview(G.before,G.lastEv)}
function posChart(id){const H=(G.st.posH||{})[id]||[];if(H.length<2)return'';const W=560,Hh=150,x0=H[0][0],x1=H[H.length-1][0],vs=H.map(h=>h[1]),lo=Math.min(0.95,...vs)-0.05,hi=Math.max(1.05,...vs)+0.05,X=y=>14+(W-28)*(y-x0)/Math.max(1,x1-x0),Y=v=>12+(Hh-34)*(hi-v)/(hi-lo),cross=H.find(h=>h[1]<=1);
 return`<svg class="poschart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Cost against the fossil option, ${x0} to ${x1}"><line x1="14" x2="${W-14}" y1="${Y(1).toFixed(1)}" y2="${Y(1).toFixed(1)}" stroke="#bdb3a3" stroke-dasharray="4 4" stroke-width="1"/><text x="${W/2}" y="${(Y(1)+15).toFixed(1)}" text-anchor="middle" fill="#bdb3a3" font-size="11">as cheap as the fossil option</text>
  <path d="${H.map((h,i)=>`${i?'L':'M'}${X(h[0]).toFixed(1)} ${Y(h[1]).toFixed(1)}`).join('')}" fill="none" stroke="#86b06f" stroke-width="2.5" stroke-linejoin="round"/>${cross?`<circle cx="${X(cross[0]).toFixed(1)}" cy="${Y(cross[1]).toFixed(1)}" r="5" fill="#86b06f" stroke="#141210" stroke-width="2"/>`:''}
  <text x="14" y="${Hh-4}" fill="#9b9183" font-size="11">${x0}</text><text x="${W-14}" y="${Hh-4}" text-anchor="end" fill="#9b9183" font-size="11">${x1}</text><text x="14" y="11" fill="#9b9183" font-size="11">Cost against the fossil option</text></svg>`}
function chapBlock(c){const n=c.goals.filter(g=>g.ok).length;return`<div class="chblk"><div class="lab">Chapter closes · ${esc(c.name)} · ${c.from}–${c.to}</div><div class="chgl">${c.goals.map(g=>`<div class="${g.ok?'ok':'no'}"><i>${g.ok?'✓':'✗'}</i><span>${esc(g.t)}</span></div>`).join('')}</div><p>${n} of ${c.goals.length} met${c.sup?`: support +${c.sup}`:''}${c.money?`, and $${c.money}bn as investors follow`:''}.</p></div>`}
function cardMoment(c){const st=G.st,yc=`<div class="yrchip"><span class="sw" style="background:${stepCol(st.T)}"></span>${c.y} · ${f2(st.T)} °C</div>`,go=t=>`<div class="macts"><button class="cream" data-g="card">${t||'Continue'} →</button></div>`;let h='';
 if(c.k==='pos'){const P=S.POSTIP.find(p=>p.id===c.id),is=['steel','storage'].includes(c.id);
  h=`<div class="moment mo-good"><div class="lab"><span class="gdot">●</span> A positive tipping point · ${c.y}</div><h2 class="serif">${esc(P.name)} ${is?'is':'are'} now cheaper than the fossil option.</h2>${posChart(c.id)}<p>${esc(POSFX[c.id]||'')} The rest of the world now builds ${is?'it':'them'} without your money.</p><p class="mut">Support +3: people can see clean technology winning.</p>${go()}</div>`}
 else if(c.k==='summit'){const av=avoided(),regs=G.coop?st.log.filter(l=>l.y===c.y-1&&/commitment/.test(l.t)).map(l=>l.t):[],nx=S.CHAPTERS.find(x=>x.from===c.y+1);
  h=`<div class="moment"><div class="lab"><span style="color:var(--amb)">●</span> Global summit · ${c.y}</div><h2 class="serif">${c.fell>0.05?`The world cut its emissions by ${f1(c.fell)} Gt over five years.`:c.fell<-0.05?`Emissions rose ${f1(-c.fell)} Gt over five years.`:'Emissions held flat over five years.'}</h2>
  <div class="mnums m4"><div><b class="${c.fin1>c.fin0?'green':c.fin1<c.fin0?'coral':''}">$${c.fin0} → $${c.fin1}bn</b><small>climate finance a year</small></div><div><b>${av?avTxt(av).split(' · ')[0]:'—'}</b><small>warming avoided so far</small></div><div><b>${av?fmtLives(av.lives):'—'}</b><small>lives saved by cleaner air</small></div>${c.lab?'<div><b class="green">4th lab</b><small>funded by the summit</small></div>':''}</div>
  ${c.ch?chapBlock(c.ch):''}${regs.length?`<ul class="rvev sumreg">${regs.map(t=>`<li><i style="background:#6d655c"></i><span>${esc(t)}</span></li>`).join('')}</ul>`:''}
  ${nx?`<p class="mut nxch">Next chapter, <b>${esc(nx.name)}</b> (${nx.from}–${nx.to}): ${nx.goals.map(g=>esc(g.t.charAt(0).toLowerCase()+g.t.slice(1))).join('; ')}.</p>`:''}${go(st.over?'To the end':'')}</div>`}
 else if(c.k==='peak'){h=`<div class="moment mo-good"><div class="lab"><span class="gdot">●</span> Warming has peaked · ${c.y}</div><h2 class="serif">Warming peaked at ${f2(c.T)} °C in ${c.py} and is now coming down.</h2><p>From here every tonne taken out of the air lowers the temperature. Sea level keeps rising for centuries, but the warming itself is going the right way.</p><p class="mut">Support +${c.sup}.</p>${go()}</div>`}
 else if(c.k==='window'){h=`<div class="moment"><div class="lab"><span style="color:var(--amb)">●</span> Window of opportunity · ${c.from}–${String(c.to).slice(2)}</div><h2 class="serif">After ${esc(c.why)}, people want action now.</h2><p>Support +4. Rules you switch on in ${c.from} or ${c.to} cost no support until ${c.to+2}. Then the window closes.</p>${go()}</div>`}
 overlay(yc+h,'full')}
// the review: milestones reached this year, and what you've avoided so far
const mileBanner=()=>(G.miles||[]).map(m=>`<div class="mile"><b>★ ${esc(m.t)}</b> <span>${esc(m.line)}</span> <span class="mut">(${esc(m.rw)})</span></div>`).join('');
function avChips(){const av=avoided();if(!av)return'';return`<span class="rvchip"><b class="${av.dT>0.004?'green':av.dT<-0.004?'coral':''}">${avTxt(av)}</b>avoided vs no action</span>${av.lives>0.001?`<span class="rvchip"><b class="green">${fmtLives(av.lives)}</b>lives saved by cleaner air</span>`:''}`}
// windows of opportunity on the policies view
function winBanner(){const st=G.st,w=st.win;if(!w||st.year>w.to)return'';const free=RULES.filter(R=>S.winFree(st,R)).map(R=>R.name.toLowerCase());
 return`<div class="winb"><b>Window of opportunity until ${w.to}</b><span>After ${esc(w.why)}, rules you switch on now cost no support until ${w.to+2}.${free.length?` Free now: ${esc(free.join(', '))}.`:''}</span></div>`}
// standing orders: built again every year on the best open spots you can afford
const orderOf=pid=>((G.st.orders||[]).find(o=>o.id===pid)||{}).n||0;
const orderRow=pid=>`<span class="ordr"><span class="mut">Every year from ${G.st.year+1}:</span>${[0,1,2,3].map(k=>`<button class="${orderOf(pid)===k?'on':''}" data-g="order:${k}" aria-pressed="${orderOf(pid)===k}">${k||'Off'}</button>`).join('')}</span>`;
const ordersList=()=>{const os=G.st.orders||[];return os.length?`<div class="lab" style="margin-top:14px">Standing orders · built each year on the best open spots</div><div class="rows">${os.map(o=>`<div><span>${o.n} × ${esc(PJ[o.id].name.split(',')[0])}</span><span><button class="ln" data-g="ostop:${o.id}">Stop</button></span></div>`).join('')}</div>`:''};
function quickEnd(){if(SHEET){SHEET=null;showTab('board')}closeOverlay();endYear()}
// coal plants on the board go dark when they close; running ones smoke
function coalMarks(){const st=G.st;HEX.forEach(h=>{if(h.site!=='coal')return;const e=document.getElementById('cg'+h.i);if(e)e.classList.toggle('closed',st.proj.some(p=>p.h===h.i&&p.id==='retire'&&st.year>=p.done)||(st.rules.coal.lvl>0&&st.year>=2040))})}
// haze at the globe's rim: brownish while fossil fuels burn, clearing as they go (game look, from fossil CO₂ against 2027)
function hazeGlobe(){const st=G.st;if(!st.F0)return;const cv=$('globe'),c=cv.getContext('2d'),w=cv.width,hh=cv.height,f=Math.max(0,S.fossilE(st)/st.F0)*(st.rules.air.lvl?0.7:1),a=Math.min(0.6,0.5*f);if(a<0.02)return;
 const r=Math.min(w,hh)/2,g=c.createRadialGradient(w/2,hh/2,r*0.8,w/2,hh/2,r);g.addColorStop(0,'rgba(160,128,84,0)');g.addColorStop(1,`rgba(160,128,84,${a.toFixed(3)})`);c.save();c.globalCompositeOperation='source-atop';c.fillStyle=g;c.fillRect(0,0,w,hh);c.restore()}
// the ending: this world's hidden thresholds against the warming's peak
function revealBlock(){const st=G.st,pk=Math.max(st.peakT||0,st.T),rows=S.TIPEL.filter(e=>e.id!=='coral'&&e.kind!=='good').map(e=>{const thr=st.tip.real[e.id],at=st.tip.at[e.id];return{e,thr,at,m:Math.max(0,thr-pk)}}).sort((a,b)=>(a.at!=null)-(b.at!=null)||a.m-b.m),kept=rows.filter(r=>r.at==null),near=kept.filter(r=>r.m<0.15);
 return`<div class="reveal"><div class="lab">This world's hidden thresholds</div><h3 class="serif">You kept ${kept.length} of ${rows.length} tipping elements from tipping${near.length?`, ${near.length} of them by less than 0.15 °C`:''}. Warming peaked at ${f2(pk)} °C${st.peakY?` in ${st.peakY}`:''}.</h3>
 <div class="rvl">${rows.map(r=>`<div class="${r.at!=null?'tp':r.m<0.15?'nr':'ok'}"><span>${esc(r.e.name)}</span><span>${r.at!=null?`tipped in ${r.at}`:r.m<0.15?`near miss · ${f2(r.m)} °C to spare`:`kept · ${f2(r.m)} °C to spare`}</span><span class="mut">threshold ${f2(r.thr)} °C</span></div>`).join('')}</div></div>`}
// ---------------------------------------------------------------- navigation and the frame
function showTab(t){if(t==='research'||t==='policies')SHEET=t;else{if(t==='tile'&&TILE==null)t='board';if(t!=='board'&&PLACE){PLACE=null;SEL=null}TAB=t;SHEET=null}
 ['planet','board','tile','budget'].forEach(k=>$('s-'+k).hidden=k!==TAB);['research','policies'].forEach(k=>$('s-'+k).hidden=k!==SHEET);tipHide();render()}
function render(){if(!G)return;topbar();
 if(TAB==='planet')planet();if(TAB==='board'){boardDraw();requestAnimationFrame(()=>setView(VIEW))}else{$('placebar').hidden=true}if(TAB==='tile')tile();if(TAB==='budget')budgetView();if(SHEET==='research')research();if(SHEET==='policies')policies()}
function newGame(seed,me){const s=seed??((Date.now()%100000)|0);G={seed:s,st:S.newState(s),did:{},step:me?'plans':'rules',coop:me||null};if(me)S.setupCoop(G.st,me,s);FC.sig='';SEL=null;TILE=null;PLACE=null;REV=null;OBSDEC=15;G.evlog=[];LENS=me?'reg':'bio';closeOverlay();showTab('board');requestAnimationFrame(fitWorld);pWelcome()}
function endYear(){const st=G.st;if(st.over)return;if(st.pending){moment();return}if(st.tip.ask.length){tipMoment();return}PLACE=null;SEL=null;REV=null;const before={year:st.year,T:st.T,E:st.E,money:st.money,mandate:st.mandate,D:S.doughnut(st),pl:(plan().traj||[]).map(p=>({x:p.year-1,T:p.T,E:p.E}))},ev=S.endYear(st)||[];G.lastEv=ev;G.miles=[];G.before=before;G.did={};G.step=G.coop?'plans':'rules';
 if(st.pending){render();moment();return}after()}
function after(){const st=G.st;render();if(st.tip.ask.length)tipMoment();else afterTips()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!G&&!b.dataset.ov&&!b.dataset.ng)return;const d=b.dataset,st=G&&G.st;
 if(d.g){g(d.g);return}
 if(d.view){if(PLACE&&d.view==='planet'){PLACE=null;SEL=null}showTab(d.view);return}
 if(d.step){g(d.step);return}
 if(b.id==='endyear'){pEnd();return}if(b.id==='mode'){pWorld();return}
 if(d.col){COL[d.col]=!COL[d.col];try{localStorage.setItem('hadCol',JSON.stringify(COL))}catch(e){}applyCol();if(d.col==='pl')stripes();return}
 if(d.sheet){SHEET=null;showTab(TAB);return}
 if(d.ng){const[a,v]=d.ng.split(':');if(a==='mode')NG.mode=v;if(a==='reg')NG.me=v;if(a==='reroll')NG.seed=(Math.random()*1e5)|0;if(a==='back'){intro();return}if(a==='start'){newGame(NG.seed,NG.mode==='coop'?NG.me:null);return}pNewGame();return}if(b.id==='help'){help();return}if(b.id==='logbtn'){logView();return}
 if(d.trend){TREND=+d.trend;if(REV)REV.zoom=false;planet();return}
 if(d.rvreplay){replayReview();return}
 if(d.tour){d.tour==='skip'?tourSkip():tourNext();return}
 if(d.rvgo!=null&&REV){const p=REV.pins[+d.rvgo];if(p){REV.focus=p.h;spinTo(HEX[p.h].lo)}return}
 if(d.layer){LAYER=d.layer;document.querySelectorAll('[data-layer]').forEach(x=>x.classList.toggle('on',x===b));decLabel();drawGlobe();return}
 if(b.id==='decplay'){playDec();return}
 if(d.lens){LENS=d.lens;boardDraw();return}
 if(d.bz){const f=d.bz==='in'?1/1.4:1.4;zoomAt(VIEW.x+VIEW.w/2,VIEW.y+VIEW.h/2,f);return}
 if(b.id==='opentile'){openTile(SEL);return}if(b.id==='tback'){showTab('board');return}
 if(d.tw!=null){TW=+d.tw;tile();return}
 if(d.tech){TECH=d.tech;research();return}
 if(d.fund){const r=S.toggleFund(st,d.fund);if(r)toast(r);FC.sig='';render();return}
 if(d.labs){const[i,n]=d.labs.split(':'),r=S.setLabs(st,i,+n);if(r)toast(r);FC.sig='';render();return}
 if(d.tipgo){tipWhere(d.tipgo);return}
 if(d.tipr){const[i,k]=d.tipr.split(':');tipAnswer(i,k);return}
 if(d.rule){const[id,l]=d.rule.split(':');S.setRule(st,id,+l);render();return}
 if(d.choice){S.resolve(st,d.choice);closeOverlay();after();return}
 if(d.ov){const k=d.ov;if(k==='new'){pNewGame();return}if(k==='continue'||k==='close'){closeOverlay();if(G)render();if(!G)intro();return}if(k==='help'){help();return}if(k==='log'){logView();return}if(k==='board'){closeOverlay();showTab('board');return}
  if(k==='copy'){const txt=`Half a Degree grey-box run (seed ${G.seed})\n`+st.log.map(l=>`${l.y} ${l.t}`).join('\n');(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>$('copied').textContent='Copied.',()=>$('copied').textContent='Copying is blocked here.');return}}});
document.addEventListener('mousemove',e=>{const r=e.target.closest&&e.target.closest('#tipsvg [data-tip],#tipsvg [data-tev]');if(!r){if(e.target.closest&&e.target.closest('#tipsvg'))tipHide();return}
 if(r.dataset.tev!=null){const v=G.evlog[+r.dataset.tev];tipShow(e,`<b>${v.y} · at ${f2(v.T)} °C</b><br>${esc(v.t)}`);return}
 tipRowTip(e,+r.dataset.tip)});
document.addEventListener('mousemove',e=>{const r=e.target.closest&&e.target.closest('#roadsvg [data-road]');if(!r){if(e.target.closest&&e.target.closest('#roadsvg'))tipHide();return}tipRowTip(e,+r.dataset.road)});
function tipRowTip(ev,i){const st=G.st,e=S.TIPEL[i],[lo,c,hi]=S.tipRange(st,e),s=tipStat(st,e,st.T),at=st.tip.at[e.id],q=plan().tips&&plan().tips[e.id];
 tipShow(ev,`<b>${esc(e.name)}: ${esc(e.what)}</b><br>Possible from ${lo.toFixed(1)} °C, likely past ${c.toFixed(1)} °C (range to ${hi.toFixed(1)} °C)<br><span style="color:${TIPSC[s]}">${s===3?(e.id==='coral'?'Already tipping when the game began':`Tipped in ${at}, at ${f2(st.tip.real[e.id])} °C`):s===2?'Likely at today\'s warming':s===1?'Possible at today\'s warming':'Not yet reached'}</span>${s<3&&q?`<br>On your plan: tips in ${Math.round(q.p*8)} of 8 runs, around ${q.y}`:''}`)}
orbitInit();
$('gdec').addEventListener('input',e=>{if(DECPLAY){clearInterval(DECPLAY);DECPLAY=null}setDec(+e.target.value)});
$('gpins').addEventListener('mousemove',e=>{const g=e.target.closest('[data-pin]');if(!g||!REV){tipHide();return}const p=REV.pins[+g.dataset.pin];tipShow(e,`<b>${PINN[p.k]}</b><br>${esc(p.t)}`)});$('gpins').addEventListener('mouseleave',tipHide);
document.addEventListener('keydown',e=>{if(e.target.closest('select,input,textarea'))return;const k=e.key;
 if(k==='Escape'){if(!$('ov').hidden&&!(G&&G.st.pending)&&G){g('close');return}if(SHEET){showTab(TAB);return}if(PLACE){if(SEL!=null){SEL=null;selDraw();placeCallout()}else placeCancel();return}if(TAB==='tile'){showTab('board');return}if(SEL!=null){SEL=null;selDraw();placeCallout();return}return}
 if(!$('ov').hidden||!G)return;
 if(TAB==='planet'&&!SHEET&&tourAt()&&(k==='n'||k==='N'||k===' ')){e.preventDefault();tourNext();return}
 if(k==='b'||k==='B')showTab(TAB==='board'?'planet':'board');
 else if(k==='c'||k==='C')showTab(TAB==='budget'?'planet':'budget');
 else if(TAB==='planet'&&!SHEET&&/^Arrow(Left|Right|Up|Down)$/.test(k)){e.preventDefault();GIDLE=performance.now();orbit(k==='ArrowLeft'?-12:k==='ArrowRight'?12:0,k==='ArrowUp'?10:k==='ArrowDown'?-10:0)}
 else if(TAB==='board'&&/^[1-7]$/.test(k)&&lensList()[+k-1]){LENS=lensList()[+k-1];boardDraw()}
 else if(TAB==='board'&&(k==='Enter')&&SEL!=null)openTile(SEL);
 else if(TAB==='board'&&(k==='+'||k==='='))zoomAt(VIEW.x+VIEW.w/2,VIEW.y+VIEW.h/2,1/1.4);else if(TAB==='board'&&(k==='-'||k==='_'))zoomAt(VIEW.x+VIEW.w/2,VIEW.y+VIEW.h/2,1.4)});
// switching between the planet and the board is only ever the Board / Planet buttons (and B): scrolling just zooms the board
addEventListener('resize',()=>{if(TAB==='planet'&&G)stripes()});
function frame(t){if(G&&TAB==='planet'&&!REV&&!GDRAG&&performance.now()-GIDLE>4000&&!document.hidden&&t-lastT>110){lastT=t;lon0=(lon0+359.4)%360;drawGlobe()}requestAnimationFrame(frame)}
function boot(data){globe=new GFX.Globe(128,58,{rim:true});gcan=document.createElement('canvas');gcan.width=gcan.height=128;
 applyCol();if(data&&data.st&&data.st.proj){G=data;G.did=G.did||{};G.step=G.step||'rules';render();showTab('board')}else intro();requestAnimationFrame(frame)}
window.__gb={afterTips,ending,pChapter,endYear,G:()=>G,render:()=>{FC.sig='';render()},tipMoment:()=>tipMoment()};   // for the headless browser checks
window.claude?.hot?.snapshot?.(()=>G);
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??null);
}
