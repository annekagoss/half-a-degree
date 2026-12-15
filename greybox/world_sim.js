// ---- grey-box: local power grids, and the whole world without regions (hex rules doc, "Whole world", 10 Dec 2026).
// Every land hex sits on a power grid with a carbon intensity in g CO₂ per kWh: the value of the nearest country in
// Ember's yearly electricity data (via Our World in Data, latest year, mostly 2025; lifecycle emissions; world 458).
// Big countries get several anchor points so their whole area is covered. Hexes take the nearest anchor, so places
// with no data of their own borrow a neighbour's value: coarse on purpose, like the board.
// Clean power cuts in proportion to the grid it displaces: on India's 670 g grid a solar farm cuts about 1.5× what it
// would on the world-average grid, on France's 41 g grid almost nothing. Electric heat goes the other way: heat pumps
// save most where the grid is already clean. The value is fixed when a project is built.
// In whole-world mode (no st.coop) the three regions stay inside the sim as hidden bookkeeping, so the no-action
// calibration and co-op are unchanged, but the grid is one world pool and power-price spikes count for the world.
const GWORLD=458;
const GANCH=[
 ['United States',384,[[40,-100],[36,-118],[42,-85],[32,-88],[46,-120],[44,-72],[63,-150]]],['Canada',191,[[56,-105],[52,-73],[63,-125],[68,-95],[48,-64]]],['Mexico',474,[[23,-102],[17,-94]]],
 ['Colombia',187,[[4,-74]]],['Venezuela',86,[[7,-66]]],['Peru',238,[[-9,-75]]],['Brazil',110,[[-10,-52],[-4,-62],[-22,-46],[-28,-53]]],['Chile',289,[[-30,-71],[-45,-73]]],['Argentina',346,[[-35,-63],[-46,-68]]],
 ['United Kingdom',217,[[54,-2]]],['France',41,[[46,2]]],['Spain',154,[[40,-4]]],['Germany',330,[[51,10]]],['Poland',589,[[52,20]]],['Italy',285,[[43,13]]],['Norway',28,[[62,9]]],['Sweden',35,[[63,16]]],
 ['Ukraine',250,[[49,32]]],['Turkey',475,[[39,35],[41,29]]],['Russia',450,[[56,40],[60,60],[62,90],[63,120],[66,150],[53,85],[50,130]]],['Kazakhstan',805,[[48,68]]],['Uzbekistan',1000,[[41,63]]],['Mongolia',816,[[47,104]]],
 ['China',525,[[35,105],[30,114],[39,116],[45,126],[25,103],[33,88],[41,85]]],['South Korea',417,[[36,128]]],['Japan',477,[[36,138],[43,142]]],
 ['India',670,[[22,79],[28,77],[14,77],[19,85]]],['Pakistan',347,[[30,70]]],['Bangladesh',696,[[24,90]]],['Thailand',546,[[15,101]]],['Vietnam',461,[[16,107]]],['Philippines',588,[[12,122]]],['Malaysia',602,[[3,102]]],
 ['Indonesia',680,[[-1,113],[-3,120],[-4,136],[0,101]]],['Australia',525,[[-25,133],[-32,146],[-20,125],[-31,117]]],['New Zealand',93,[[-41,174]]],
 ['Saudi Arabia',692,[[24,45]]],['Iran',660,[[32,54]]],['Iraq',683,[[33,44]]],['Egypt',563,[[27,30]]],['Libya',827,[[27,17]]],['Algeria',633,[[28,3]]],['Morocco',596,[[32,-6]]],
 ['Nigeria',456,[[9,8]]],['Ghana',469,[[8,-1]]],['DR Congo',28,[[-3,23]]],['Angola',185,[[-12,18]]],['Zambia',120,[[-14,28]]],['Mozambique',129,[[-18,35]]],['Tanzania',345,[[-6,35]]],['Kenya',95,[[0,38]]],['Ethiopia',23,[[9,39]]],
 ['South Africa',699,[[-29,25],[-26,30]]],
 ['Afghanistan',131,[[34,66]]],['Belarus',309,[[53,28]]],['Bolivia',481,[[-17,-64]]],['Botswana',851,[[-22,24]]],['Cambodia',499,[[12,105]]],['Chad',622,[[15,19]]],['Cuba',643,[[22,-79]]],
 ['Ecuador',159,[[-1,-78]]],['Eritrea',578,[[15,39]]],['Finland',57,[[64,26]]],['Greenland',150,[[70,-40]]],['Iceland',28,[[65,-18]]],['Jordan',530,[[31,36]]],['Laos',232,[[19,103]]],
 ['Madagascar',432,[[-19,47]]],['Mali',539,[[17,-3]]],['Mauritania',512,[[20,-10]]],['Myanmar',503,[[21,96]]],['Namibia',49,[[-22,17]]],['Nepal',24,[[28,84]]],['Niger',674,[[17,9]]],
 ['Oman',544,[[21,57]]],['Papua New Guinea',514,[[-6,145]]],['Paraguay',25,[[-23,-58]]],['Somalia',512,[[6,46]]],['Sri Lanka',329,[[8,81]]],['Sudan',154,[[15,30]]],['Syria',706,[[35,38]]],
 ['Turkmenistan',1306,[[39,59]]],['United Arab Emirates',468,[[24,54]]],['Uruguay',80,[[-33,-56]]],['Yemen',592,[[15,48]]],['Zimbabwe',384,[[-19,30]]]];
// named places on the board keep their own country even where a hex centre falls nearer a neighbour's anchor
const GNAME={'Istanbul':'Turkey','Cairo':'Egypt','Bhadla solar park':'India','Telangana':'India','Jharkhand':'India','Bangkok':'Thailand','Kinshasa':'DR Congo','Mpumalanga':'South Africa','Johannesburg':'South Africa','Singapore':'Malaysia'};
const GBASE=[],GFROM=[];
HEX.forEach(h=>{if(!h.land||h.g==='icesheet')return;let best=null,bd=1e9;const cl=Math.cos(h.la*Math.PI/180);
 GANCH.forEach(([n,g,P])=>P.forEach(([la,lo])=>{let dl=Math.abs(h.lo-lo);if(dl>180)dl=360-dl;const d=(h.la-la)**2+(dl*cl)**2;if(d<bd){bd=d;best=[n,g]}}));
 if(GNAME[h.name]){const A=GANCH.find(x=>x[0]===GNAME[h.name]);best=[A[0],A[1]]}
 GBASE[h.i]=best[1];GFROM[h.i]=best[0]});
// coastal waters (where offshore wind goes) join the grid of the land next to them
HEX.forEach(h=>{if(GBASE[h.i]!=null||h.g!=='sea'||!h.reg)return;const L=h.nb.filter(j=>GBASE[j]!=null&&HEX[j].land);if(!L.length)return;
 GBASE[h.i]=Math.round(L.reduce((s,j)=>s+GBASE[j],0)/L.length);GFROM[h.i]=GFROM[L[0]]});
// the grid today: the country's value, cleaned up by rules and trends in the (hidden) region, and by what was built
// next door: each running clean plant on or next to the hex takes 15% off, each closed coal plant 30%
function gridG(st,i){const b=GBASE[i];if(b==null)return null;const h=HEX[i],near=[i,...h.nb];let f=h.reg&&st.reg[h.reg]?st.reg[h.reg].ciI:1;
 st.proj.forEach(p=>{if(p.h==null||st.year<p.done||!near.includes(p.h))return;if(CLEAN.includes(p.id))f*=0.85;else if(p.id==='retire')f*=0.7});
 return Math.max(10,Math.round(b*f))}
// how much the local grid scales a project's cut (1 = world-average grid)
function powerMult(st,pid,i){if(i==null)return 1;const g=gridG(st,i);if(g==null)return 1;const r=g/GWORLD;
 if(CLEAN.includes(pid))return clamp(r,0.05,1.8);
 if(pid==='heat')return clamp(1.8-0.8*r,0.3,1.7);
 return 1}
// whole world: one grid pool for wind and solar (the regions' slots added together; grid upgrades count anywhere)
function worldSlotsFree(st){const by=st.year+2;let slots=REGIONS.reduce((s,R)=>s+R.slots,0)+(st.tech.storage.stage>=3?2*REGIONS.length:0),vre=0;
 st.proj.forEach(p=>{const P=PJ[p.id];if(P.slots&&p.done<=by)slots+=P.slots;if(P.vre)vre++});return slots-vre}
CLEAN.forEach(id=>{PJ[id].catch+=' Cuts in step with the local grid it replaces: most on coal, little where the grid is already hydro or nuclear (Power lens).'});
PJ.heat.catch+=' Saves most where the local grid is already clean (Power lens).';
