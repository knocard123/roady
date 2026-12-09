/* ===== Intent, actions, events, boot ===== */
let SAMPLE=null,DICT=null,TTS=null,SR=null,LT={text:'',partial:'',target:''};
const say=t=>{if(S.voiceOn&&TTS){try{TTS.speak(t).catch(()=>{})}catch(e){}}};
const NAVRE=/(waze|google maps|apple maps|google|apple)/;
const appKey=s=>/waze/.test(s)?'waze':/apple/.test(s)?'apple':'google';
function addMsg(r,t,cards){const m={r,t,cards:cards||[]};convo.push(m);if(cur().s==='chat')render();else if(ASKOPEN)paintLayer();return m}
function openAsk(){LAYER='';ASK={start:convo.length};ASKOPEN=true}

/* ---- finding places in My Places ---- */
const STOPW=new Set('the a an to me take go navigate navigation directions drive that place spot in near my our please using with on at and of for is it do they what time when does open close closes closing until tonight today up im i want need lets let us get bring head there here then like liked'.split(' '));
const toks=s=>String(s||'').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w&&!STOPW.has(w));
function scorePlace(x,tk,raw){
  const nm=new Set(toks(x.name)),al=new Set(toks((x.aliases||[]).join(' '))),ot=new Set(toks([x.cat,x.area,x.note].join(' ')));
  let s=0;const hit=[];
  for(const w of tk){const st=w.replace(/s$/,'');
    if(nm.has(w)||nm.has(st)){s+=3;hit.push(w)}else if(al.has(w)||al.has(st)){s+=2;hit.push(w)}else if(ot.has(w)||ot.has(st)){s+=1;hit.push(w)}}
  const rl=raw.toLowerCase().replace(/[’]/g,"'");
  for(const a of x.aliases||[]){if(a.length>3&&rl.includes(a.toLowerCase()))s+=4}
  return {x,s,hit};
}
function findPlaces(text){
  const tk=toks(text);if(!tk.length)return[];
  return S.favs.map(x=>scorePlace(x,tk,text)).filter(r=>r.s>0).sort((a,b)=>b.s-a.s);
}
function pickHot(text){
  const l=toks(text);
  return S.hot.find(h=>{const n=toks(h.name);return n.length&&n.every(w=>l.includes(w))})||(l.includes('rv')||l.includes('camper')||l.includes('rig')?S.hot.find(h=>h.id==='rv'):null)||null;
}

/* "Can you show me the closest Five Below near me?" -> "Five Below" */
function cleanQuery(text){
  return String(text||'').replace(/[?.!]+\s*$/,'').trim()
    .replace(/^(hey |ok |okay )?(roady[,]?\s*)?/i,'')
    .replace(/^(can you|could you|would you|will you|please|i need to|i want to|i'd like to)\s+/i,'').replace(/^please\s+/i,'')
    .replace(/^(show me|find( me)?|get me|search for|look for|where('s| is)|take me to|go to|navigate to|directions to|get me to)\s+/i,'')
    .replace(/^(a|an|the|any)\s+/i,'').replace(/^(closest|nearest)\s+/i,'').replace(/^(one|a|an|the)\s+/i,'')
    .replace(/\s+(near me|nearby|around here|close to me|close by|near here|to me|ahead|along (the )?route|on my route|at the next exit)$/i,'').trim();
}

/* ---- local intent parsing (fast, works without Claude) ---- */
function localIntent(raw){
  const t=raw.trim(),l=t.toLowerCase().replace(/[’]/g,"'");
  let m;
  if((m=t.match(/\bestate sales?\b(?:.*?\b(?:in|near|around)\s+(.{2,60}?))?[?.! ]*$/i)))return{type:'estate',place:m[1]&&!/^(me|here|my area|this area)$/i.test(m[1].trim())?m[1].trim():''};
  if(/^(?:(?:hey |ok |okay )?(?:roady[, ]*)?)?(?:(?:can you |could you |please )?(?:show|give|get|tell) me |what'?s |how'?s |check )?(?:the |today'?s )?(?:weather|forecast|temperature)(?:\s+(?:like|forecast|today|now|outside|right now))?(?:\s+(?:in|for|at|near|around)\s+(.{2,60}?))?[?.! ]*$/.test(l)){
    m=t.match(/\b(?:in|for|at|near|around)\s+(.{2,60}?)[?.! ]*$/i);return{type:'weather',place:m&&!/^(here|me|my area|this area)$/i.test(m[1])?m[1].trim():''}}
  if(/\b(dog\s*(stops?|parks?|friendly\s*parks?)|find.*dogs?|parks?\s*(for\s*)?dogs?)\b/i.test(l))return{type:'catpick',cat:'dog'};
  if(/\b(rest\s*(stop|area|station)|truck\s*stop|highway\s*rest|place\s*to\s*(rest|sleep|pull\s*over))\b/i.test(l))return{type:'stops',q:'rest area truck stop'};
  if(/\b(leisure\s*drive|scenic\s*(drive|route)|nice\s*(drive|ride)|beautiful\s*drive|leisurely\s*(drive|ride)|go\s*for\s*a\s*(drive|ride))\b/i.test(l)){
    const mins=(/\b(90|ninety)[- ]?min/i.test(l)?90:/\b(30|thirty)[- ]?min/i.test(l)?30:60);
    return{type:'leisure',mins};
  }
  if((m=l.match(/\b(make|set|change)\b.*\b(waze|google maps|apple maps)\b.*\b(default|preferred|main)/)))return{type:'setting',k:'nav',v:appKey(m[2])};
  if(/\b(turn on|enable|start|use|switch to|activate)\b.*drive mode|^drive mode( on)?$/.test(l))return{type:'setting',k:'drive',v:true};
  if(/\b(turn off|disable|exit|stop|leave)\b.*drive mode|drive mode off/.test(l))return{type:'setting',k:'drive',v:false};
  if(/\b(dark mode|night mode)\b/.test(l))return{type:'setting',k:'theme',v:/\b(off|disable)\b/.test(l)?'light':'dark'};
  if(/\blight mode\b|\bday mode\b/.test(l))return{type:'setting',k:'theme',v:'light'};
  if((m=l.match(/\b(app grid|classic|minimal)\b/))&&/template|layout|use the|switch/.test(l))return{type:'setting',k:'template',v:m[1].replace(' ','')};
  if(/avoid highways/.test(l))return{type:'setting',k:'avoid',v:!/\b(off|stop|don't|do not|disable)\b/.test(l)};
  if(/\b(i parked|i'm parked|im parked|parked here|park here|save my parking|remember where i parked)\b/.test(l))return{type:'park'};
  if(/\b(back to my car|find my car|where('s| is) my car|where did i park|take me to my car)\b/.test(l))return{type:'backcar'};
  let m2;
  if((m2=t.match(/\b(?:set|update|change)\b.{0,20}\b(home|work|kids?|family|school)\b.{0,10}\bto\b\s+(.+)/i))){
    const slot={home:'h',work:'w',rv:'rv',camper:'rv',rig:'rv'}[m2[1].toLowerCase()]||'h';
    const addr=m2[2].trim().replace(/[.?!]+$/,'');
    if(addr.length>3)return{type:'setaddr',slot,addr};
  }
  if((m2=t.match(/^(?:my|our)\s+(home|house|work|office|kids?|family)\b.{0,15}(?:is|are)\s+(?:at\b|on\b|in\b)?\s*(.+)/i))){
    const slot={home:'h',house:'h',work:'w',office:'w',rv:'rv',camper:'rv',rig:'rv'}[m2[1].toLowerCase()]||'h';
    const addr=m2[2].trim().replace(/[.?!]+$/,'');
    if(addr.length>3)return{type:'setaddr',slot,addr};
  }
  const addrs=findAddresses(t);
  if(addrs.length&&(t.length>48||addrs.length>1))return{type:'paste',text:t};
  let app=null;const ov=l.match(/\b(?:using|in|with|via|on)\s+(waze|google maps|apple maps)\b/);
  if(ov){app=appKey(ov[1])}
  const clean=t.replace(/\b(?:using|in|with|via|on)\s+(waze|google maps|apple maps)\b/i,'').replace(/\s+there\b/i,'').trim();
  if(/\b(briefing|brief me|when should i leave|what time should i leave)\b/.test(l))return{type:'brief',text:clean};
  if(/(find|nearest|closest|get me|show me|any)\b.*\b(near me|nearby|ahead|along|on my route|next exit)|^(gas|coffee|food|restrooms?)\s+near me/.test(l)){
    const q=cleanQuery(clean);
    return{type:'stops',q:q?q.replace(/\b\w/g,c=>c.toUpperCase()):'Gas'}}
  const navVerb=/\b(take me|go to|navigate|directions|drive me|head to|get me to|bring me|let's go|lets go|route to)\b/.test(l)||(!!app&&/\b(there|to)\b/.test(l));
  if(/\b(book|reserve|reservation|table for)\b/.test(l))return{type:'book',text:clean};
  if(/\b(order|takeout|take out|pickup order|usual)\b/.test(l)&&!navVerb)return{type:'order',text:clean};
  const info=/\b(open|close|closes|closing|hours|what time|until when|how late)\b/.test(l)&&!/\btake me\b/.test(l);
  if(addrs.length&&!info)return{type:'navaddr',addr:addrs[0],app};
  if(info){
    const hits=findPlaces(clean);const known=hits.length&&hits[0].s>=3?hits[0].x:null;
    return{type:'info',place:known||ctx.place,text:clean}}
  const hot=pickHot(clean),hits=findPlaces(clean);
  const top=hits[0],sec=hits[1];
  if(hot&&(!top||top.s<4))return{type:'nav',dest:{name:hot.name,addr:hot.addr,area:''},emoji:hot.emoji,hot,app,navVerb:true};
  if(top&&top.s>=3){
    if(sec&&sec.s>=3&&sec.s>=top.s*.8&&!/pizza|ice cream/.test(l)){return{type:'ambig',ids:hits.filter(h=>h.s>=top.s*.8).map(h=>h.x.id),q:toks(clean).join(' '),navVerb,app}}
    return{type:navVerb?'nav':'open',place:top.x,app,navVerb,inferred:top.s>=5&&!new RegExp(top.x.name.split(' ')[0].toLowerCase()).test(l)};
  }
  return null;
}

async function claudeIntent(text){
  if(!SAMPLE)return null;
  const list=S.favs.map(x=>`${x.id}|${x.name}|${x.cat}|${x.area}|${x.note}|${(x.aliases||[]).join('/')}`).join('\n');
  const prompt=`You route a driver's request inside a navigation companion called Roady. Saved places (id|name|category|area|note|aliases):\n${list}\nActive place: ${ctx.place?ctx.place.name:'none'}\nRequest: "${text}"\nDecide. Reply as JSON only: {"intent":"navigate"|"find"|"stops"|"info"|"chat","placeId":string|null,"place":string|null,"app":"waze"|"google"|"apple"|null,"stopQuery":string|null,"reply":string}.\nRules: navigate only if the driver clearly wants directions; match placeId only when sure, otherwise null. "info" and "chat" replies are one or two sentences from general knowledge, and must never state opening hours, prices, ratings or phone numbers (say you can't check live data). Never invent a place that is not saved: for an unsaved place put its name in "place".`;
  try{return await SAMPLE.json(prompt,{modelTier:'quick',cache:false})}catch(e){return null}
}
function mapClaude(c){
  if(!c)return null;
  const p=c.placeId?fav(c.placeId):null;
  if(c.intent==='stops'&&c.stopQuery)return{type:'stops',q:c.stopQuery};
  if(c.intent==='navigate'){if(p)return{type:'nav',place:p,app:c.app,navVerb:true};if(c.place)return{type:'nav',dest:{name:c.place,addr:'',area:''},app:c.app,navVerb:true}}
  if(c.intent==='find'&&p)return{type:'open',place:p,app:c.app};
  if(c.reply)return{type:'say',text:c.reply};
  return null;
}

/* ---- Google Places API (New) helpers ---- */
let LAST_PLACES=[];
const photoUrl=(p,w)=>GAPI_KEY&&p&&p.photos&&p.photos[0]?`https://places.googleapis.com/v1/${p.photos[0].name}/media?maxWidthPx=${w}&key=${GAPI_KEY}`:'';
async function fetchPlaceDetails(placeId){
  if(!GAPI_KEY)return null;
  try{
    const r=await fetch(`https://places.googleapis.com/v1/places/${placeId}`,{
      headers:{'X-Goog-Api-Key':GAPI_KEY,
        'X-Goog-FieldMask':'id,displayName,formattedAddress,location,nationalPhoneNumber,regularOpeningHours,rating,userRatingCount,businessStatus,websiteUri,photos,primaryTypeDisplayName'}
    });
    return await r.json();
  }catch(e){return null}
}
/* saved favorites don't carry a Google id yet: find it by name and area, then load the same live details */
async function lookupPlace(p){
  if(!GAPI_KEY)return null;
  try{
    const pos=await getPos();
    const body={textQuery:[p.name,p.addr||p.area].filter(Boolean).join(' '),maxResultCount:1};
    if(pos)body.locationBias={circle:{center:{latitude:pos.lat,longitude:pos.lng},radius:50000}};
    const r=await fetch('https://places.googleapis.com/v1/places:searchText',{method:'POST',
      headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY,'X-Goog-FieldMask':'places.id'},body:JSON.stringify(body)});
    const d=await r.json();
    const id=d.places&&d.places[0]&&d.places[0].id;
    return id?fetchPlaceDetails(id):null;
  }catch(e){return null}
}
function searchHandoff(query,reply){
  const app=sessionNav||S.nav;
  addMsg('a',reply||`I’ll pull up ${query} near you in ${NAVS[app].name}.`,[{k:'link',href:searchUrl(app,query+' near me'),label:`Show ${query} near me in ${NAVS[app].name}`}]);
}
const BEST_RE=/\b(best|top|top[- ]rated|highest[- ]rated|highly[- ]rated|good|great|popular|recommended|favorite|famous)\b/i;
/* ---- your saved places come first in any search ---- */
function savedMatches(query){
  const kw=cleanQuery(query||'').toLowerCase().replace(/\b(restaurants?|places?|stores?|shops?|spots?|near me|nearby|around here)\b/g,' ').replace(/\s+/g,' ').trim();
  if(kw.length<3)return[];
  const sing=kw.replace(/s$/,''),pos=LASTPOS||(WX?{lat:WX.lat,lng:WX.lng}:null);
  return S.favs.filter(x=>{const h=[x.name,x.cat,(x.aliases||[]).join(' ')].join(' ').toLowerCase();return h.includes(kw)||(sing.length>2&&h.includes(sing))})
    .map(x=>({x,mi:pos&&x.lat!=null?miles(pos,{lat:x.lat,lng:x.lng}):999})).sort((a,b)=>a.mi-b.mi||a.x.name.localeCompare(b.x.name)).slice(0,6).map(o=>o.x);
}
function showSaved(query,label){
  const m=savedMatches(query);
  if(m.length){PICK={navVerb:true,app:null};addMsg('a',`⭐ Your saved ${label||query}:`,[{k:'pick',ids:m.map(x=>x.id)}])}
  return m.length;
}
/* stores with their own gas stations count as gas stops */
const FUEL_STORE_RE=/costco|sam'?s club|bj'?s|meijer|kroger|walmart|speedway|marathon|shell|\bbp\b|mobil|sunoco|exxon|chevron|citgo|circle k|7-eleven|wawa|sheetz|quiktrip|kwik|pilot|flying j|love'?s|casey/i;
function savedFuelFavs(){return S.favs.filter(x=>GAS_RE.test((x.cat||'')+' '+(x.name||''))||FUEL_STORE_RE.test(x.name||'')).slice(0,4)}
/* look up the gas station that belongs to each saved place, wherever it is, with today's prices */
async function savedStationPrices(pos){
  const favs=savedFuelFavs();if(!favs.length)return[];
  const one=async x=>{
    const near=x.lat!=null?{lat:x.lat,lng:x.lng}:null;
    const brand=String(x.name||'').replace(/\bgas( station)?\b/ig,'').trim();
    const body={textQuery:`${brand} gas station ${near?'':(x.addr||x.area||'')}`.replace(/\s+/g,' ').trim(),includedType:'gas_station',strictTypeFiltering:true,maxResultCount:1};
    const c=near||pos;if(c)body.locationBias={circle:{center:{latitude:c.lat,longitude:c.lng},radius:near?3000:50000}};
    try{
      const r=await fetch('https://places.googleapis.com/v1/places:searchText',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY,'X-Goog-FieldMask':'places.id,places.displayName,places.shortFormattedAddress,places.formattedAddress,places.location,places.fuelOptions,places.regularOpeningHours.openNow,places.primaryTypeDisplayName'},body:JSON.stringify(body)}).then(y=>y.json());
      const p=r.places&&r.places[0];if(!p)return null;
      const prices={};(p.fuelOptions&&p.fuelOptions.fuelPrices||[]).forEach(f=>{const v=money(f.price);if(v)prices[f.type]={price:v,upd:f.updateTime}});
      return{p,prices,fav:x.id,favName:x.name};
    }catch(e){return null}
  };
  return (await Promise.all(favs.map(one))).filter(Boolean);
}

async function placesSearch(query,navVerb,raw,reply,best){
  if(!GAPI_KEY){searchHandoff(query,reply);return}
  if(best===undefined)best=BEST_RE.test(raw||query);
  if(best)query=query.replace(BEST_RE,'').replace(/\s{2,}/g,' ').trim()||query;
  showSaved(raw||query);
  const busy=addMsg('a','',[]);busy.busy=true;render();
  const pos=await getPos()||(WX?{lat:WX.lat,lng:WX.lng}:null);
  const center=pos?searchCenter(pos):null;
  const body={textQuery:query,maxResultCount:best?20:(pos?8:5)};
  if(center){body.locationBias={circle:{center:{latitude:center.lat,longitude:center.lng},radius:best?16000:(onHighway()?25000:40000)}};if(!best)body.rankPreference='DISTANCE'}
  try{
    const r=await fetch('https://places.googleapis.com/v1/places:searchText',{
      method:'POST',
      headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY,
        'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.rating,places.userRatingCount,places.businessStatus,places.location,places.regularOpeningHours,places.nationalPhoneNumber,places.photos,places.primaryTypeDisplayName'},
      body:JSON.stringify(body)
    });
    const d=await r.json();
    convo.splice(convo.indexOf(busy),1);
    if(d.error)throw new Error(d.error.message||'API error');
    let places=(d.places||[]).filter(p=>p.businessStatus!=='CLOSED_PERMANENTLY');
    const far=p=>pos&&p.location?miles(pos,{lat:p.location.latitude,lng:p.location.longitude}):0;
    if(best){
      /* a 4.7 with 1,200 reviews beats a 5.0 with 6: blend each rating toward 4.0 by how few reviews it has */
      const score=p=>((p.rating||0)*(p.userRatingCount||0)+4.0*150)/((p.userRatingCount||0)+150);
      places=places.filter(p=>(p.userRatingCount||0)>=20&&(p.rating||0)>=4.0&&far(p)<=25).sort((a,b)=>score(b)-score(a)).slice(0,5);
    }else{
      if(pos)places.sort((a,b)=>far(a)-far(b));
      places=places.slice(0,5);
    }
    if(!places.length){searchHandoff(query,`I couldn’t find ${query} close by. Want to try it in ${NAVS[sessionNav||S.nav].name}?`);render();return}
    LAST_PLACES=places.map(p=>placeData(p,pos));
    const say1=reply||(best?`Here are the top-rated picks for ${query.toLowerCase()} near you.`:`Here ${places.length===1?'is the closest':'are the '+places.length+' closest'} ${query}.`);
    addMsg('a',say1,[{k:'placelist',places,navVerb,query,from:pos,best}]);say(say1);
    render();
  }catch(e){
    convo.splice(convo.indexOf(busy),1);
    searchHandoff(query,`Live search hit a snag, so here’s ${query} in ${NAVS[sessionNav||S.nav].name}.`);render();
  }
}

/* ---- live traffic (Google Routes API) ---- */
function decodePoly(str){let i=0,lat=0,lng=0;const out=[];while(i<str.length){for(let k=0;k<2;k++){let b,sh=0,r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);const d=r&1?~(r>>1):r>>1;if(k===0)lat+=d;else lng+=d}out.push([lat/1e5,lng/1e5])}return out}
async function computeRoute(dest){
  const pos=await getPos();if(!pos)return{error:'nogps'};
  const destination=dest.lat!=null&&dest.lng!=null?{location:{latLng:{latitude:dest.lat,longitude:dest.lng}}}:{address:dest.addr||[dest.name,dest.area].filter(Boolean).join(' ')};
  try{
    const r=await fetch('https://routes.googleapis.com/directions/v2:computeRoutes',{method:'POST',
      headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY,'X-Goog-FieldMask':'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals'},
      body:JSON.stringify({origin:{location:{latLng:{latitude:pos.lat,longitude:pos.lng}}},destination,travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE_OPTIMAL',extraComputations:['TRAFFIC_ON_POLYLINE'],polylineQuality:'HIGH_QUALITY',routeModifiers:{avoidHighways:!!S.avoid}})});
    const d=await r.json();
    if(d.error)return{error:d.error.status==='PERMISSION_DENIED'?'disabled':'api'};
    const rt=d.routes&&d.routes[0];if(!rt||!rt.polyline)return{error:'noroute'};
    const sec=x=>parseInt(String(x||'0'),10)||0;
    return{from:pos,pts:decodePoly(rt.polyline.encodedPolyline),dur:sec(rt.duration),base:sec(rt.staticDuration),meters:rt.distanceMeters||0,zones:(rt.travelAdvisory&&rt.travelAdvisory.speedReadingIntervals)||[]};
  }catch(e){return{error:'api'}}
}
function trafficLevel(r){const delay=Math.max(0,r.dur-r.base),pct=r.base?delay/r.base:0;return delay<180||pct<.1?{k:'light',label:'Light'}:delay<600&&pct<.3?{k:'mod',label:'Moderate'}:{k:'heavy',label:'Heavy'}}
let LEAF=null;
function loadLeaflet(){
  if(window.L)return Promise.resolve();
  if(!LEAF)LEAF=new Promise((ok,no)=>{
    const c=document.createElement('link');c.rel='stylesheet';c.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';document.head.appendChild(c);
    const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';s.onload=ok;s.onerror=()=>{LEAF=null;no()};document.head.appendChild(s)});
  return LEAF;
}
/* saved favorites: fill in the phone number (and address if missing) from Google once per session */
const LOOKED=new Set();
async function enrichFav(x){
  if(LOOKED.has(x.id))return;LOOKED.add(x.id);
  const d=await lookupPlace(x);
  const ph=$('#pf-phone');
  if(!d||d.error){if(ph)ph.textContent='';return}
  if(d.nationalPhoneNumber)x.phone=d.nationalPhoneNumber;
  if(!x.addr&&d.formattedAddress)x.addr=d.formattedAddress;
  save();
  const c=$('#pf-call');
  if(c&&x.phone){c.href=telHref(x.phone);c.removeAttribute('target')}
  if(ph)ph.textContent=x.phone?'📞 '+x.phone:'No phone number listed.';
}

/* ---- cheapest gas: Google Places reports today's posted prices for many stations ---- */
const money=m=>m?(+m.units||0)+(m.nanos||0)/1e9:null;
const agoStr=iso=>{const h=Math.round((Date.now()-new Date(iso))/36e5);return h<1?'just now':h<24?h+' h ago':Math.round(h/24)+' d ago'};
const FUELS=[['REGULAR_UNLEADED','Regular'],['MIDGRADE','Midgrade'],['PREMIUM','Premium'],['DIESEL','Diesel']];
const fuelKey=q=>{q=String(q||'').toLowerCase();return /diesel/.test(q)?'DIESEL':/premium|super|high/.test(q)?'PREMIUM':/mid|plus/.test(q)?'MIDGRADE':/regular|unleaded/.test(q)?'REGULAR_UNLEADED':null};
function fuelPick(asked,reply){
  if(!ASKOPEN&&cur().s!=='chat')openAsk();
  if(asked){logSearch(asked);addMsg('u',asked)}
  const q='What kind of gas?';addMsg('a',q,[{k:'fuelpick'}]);say(q);render();
}
async function cheapGas(asked,reply,fuel){
  if(fuel)S.fuel=fuel;if(!S.fuel)S.fuel='REGULAR_UNLEADED';
  if(!ASKOPEN)openAsk();
  if(asked){logSearch(asked);addMsg('u',asked)}
  if(!GAPI_KEY){searchHandoff('gas station',reply);return}
  const busy=addMsg('a','',[]);busy.busy=true;render();
  const pos=await getPos()||(WX?{lat:WX.lat,lng:WX.lng}:null);
  const done=()=>{const i=convo.indexOf(busy);if(i>=0)convo.splice(i,1)};
  if(!pos){done();addMsg('a','I need your location to compare gas prices. Allow location for Roady and try again.');render();return}
  try{
    const [r,saved]=await Promise.all([fetch('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',
      headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY,'X-Goog-FieldMask':'places.id,places.displayName,places.shortFormattedAddress,places.formattedAddress,places.location,places.fuelOptions,places.regularOpeningHours.openNow,places.rating,places.userRatingCount,places.photos,places.primaryTypeDisplayName'},
      body:JSON.stringify({includedTypes:['gas_station'],maxResultCount:20,rankPreference:'DISTANCE',locationRestriction:{circle:{center:{latitude:pos.lat,longitude:pos.lng},radius:8047}}})}).then(x=>x.json()),savedStationPrices(pos)]);
    done();
    if(r.error)throw new Error(r.error.message);
    const savedIds=new Set(saved.map(x=>x.p.id));
    const rows=(r.places||[]).filter(p=>!savedIds.has(p.id)).map(p=>{const prices={};(p.fuelOptions&&p.fuelOptions.fuelPrices||[]).forEach(f=>{const v=money(f.price);if(v)prices[f.type]={price:v,upd:f.updateTime}});return{p,prices}}).filter(x=>Object.keys(x.prices).length);
    if(!rows.length&&!saved.length){searchHandoff('gas station','No stations near you have posted prices right now, so here are the closest ones.');render();return}
    const best=gasRank(rows,S.fuel,pos)[0];
    const label=(FUELS.find(f=>f[0]===S.fuel)||FUELS[0])[1].toLowerCase();
    const sv=saved.filter(x=>x.prices[S.fuel]).sort((a,b)=>a.prices[S.fuel].price-b.prices[S.fuel].price)[0];
    const svTxt=sv?` Your saved ${sv.favName} is $${sv.prices[S.fuel].price.toFixed(2)}.`:saved.length?` Your saved ${saved.map(x=>x.favName).join(' and ')} ${saved.length>1?'are':'is'} at the top, but ${saved.length>1?'they don’t':'it doesn’t'} post prices to Google.`:'';
    const msg=reply||((best?`Lowest ${label} near you is $${best.price.toFixed(2)} at ${best.name}.`:`Here’s the gas near you.`)+svTxt);
    LAST_PLACES=rows.concat(saved).map(x=>placeData(x.p,pos));
    addMsg('a',msg,[{k:'gaslist',rows,saved,from:pos}]);say(msg);save();render();
  }catch(e){done();searchHandoff('gas station','Gas prices aren’t available right now, so here are stations near you.');render()}
}
/* stations that posted a price for this fuel, cheapest first (ties go to the closer one) */
function gasRank(rows,fuel,from){
  return rows.filter(x=>x.prices[fuel]).map(x=>{const d=placeData(x.p,from);return{...d,raw:x.p,price:x.prices[fuel].price,upd:x.prices[fuel].upd}}).sort((a,b)=>a.price-b.price||(a.mi??99)-(b.mi??99)).slice(0,5);
}
/* the trip you're on: the last one started in Roady within the past 6 hours */
const activeTrip=()=>{const t=S.recents[0];return t&&Date.now()-new Date(t.t)<6*36e5?t:null};

/* ---- pasted addresses: ask Google to confirm the spot ---- */
async function geocodePaste(addr){
  try{
    const pos=LASTPOS||(WX?{lat:WX.lat,lng:WX.lng}:null);
    const body={textQuery:addr,maxResultCount:1};
    if(pos)body.locationBias={circle:{center:{latitude:pos.lat,longitude:pos.lng},radius:50000}};
    const r=await fetch('https://places.googleapis.com/v1/places:searchText',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY,'X-Goog-FieldMask':'places.formattedAddress,places.location,places.displayName'},body:JSON.stringify(body)}).then(x=>x.json());
    const p=r.places&&r.places[0];
    if(!p||(PASTE.edit||PASTE.addrs[PASTE.sel])!==addr)return;
    PASTE.geo={addr:p.formattedAddress,lat:p.location.latitude,lng:p.location.longitude,name:''};
    pasteSheet(PASTE.text,true);
  }catch(e){const m=$('#pmap');if(m)m.innerHTML='<div class="tmsg cap">Couldn’t check this address on the map.</div>'}
}
function customersFolder(){let f=S.folders.find(x=>/^customers$/i.test(x.name));if(!f){f={id:uid(),name:'Customers',emoji:'👥',items:[]};S.folders.push(f)}return f}

/* ---- Claude router: a Netlify function turns what you said into one app action ---- */
let AI_OK=true;
async function aiRoute(text){
  if(!AI_OK||!/^https?:/.test(location.protocol))return null;
  const hist=convo.filter(m=>!m.busy&&m.t).slice(-9,-1).map(m=>({r:m.r,t:m.t}));
  try{
    const r=await fetch('/.netlify/functions/ask',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+AUTH.token},body:JSON.stringify({
      text,history:hist,nav:sessionNav||S.nav,active:ctx.place?ctx.place.name:'',
      here:LASTPOS||WX?`${WX&&WX.city?WX.city+' ':''}(${(LASTPOS||WX).lat.toFixed(3)}, ${(LASTPOS||WX).lng.toFixed(3)})`:'',
      drive:LASTPOS&&LASTPOS.speed!=null?{mph:Math.round(LASTPOS.speed*2.237),heading:LASTPOS.heading!=null?Math.round(LASTPOS.heading):null,highway:onHighway()}:null,
      dest:activeDest()?activeDest().name:null,
      saved:S.favs.map(x=>({id:x.id,name:x.name,cat:x.cat,area:x.area,note:x.note,aliases:x.aliases,mi:favMiles(x)})),
      hot:S.hot.map(h=>({id:h.id,name:h.name,addr:h.addr})),
      results:LAST_PLACES.map(p=>({name:p.name,addr:p.addr}))})});
    if([404,405,501,503].includes(r.status)){AI_OK=false;aiTrouble(r.status);return null}
    if(!r.ok){aiTrouble(r.status);return null}
    const o=await r.json();
    return o&&o.action?o:null;
  }catch(e){aiTrouble('offline');return null}
}
async function runAI(o,text){
  const app=o.app||null,reply=o.reply||'';
  switch(o.action){
  case'search_places':return placesSearch(o.query||cleanQuery(text)||text,o.navigate,text,reply,o.ranking==='best'||undefined);
  case'open_saved':case'navigate_saved':{const p=fav(o.place_id);if(p)return runIntent({type:o.action==='navigate_saved'?'nav':'open',place:p,app,navVerb:o.action==='navigate_saved'},text);return placesSearch(cleanQuery(text)||text,false,text)}
  case'navigate_hot':{const h=S.hot.find(x=>x.id===o.slot);if(!h)break;
    if(!h.addr){addMsg('a',`I don’t have an address for ${h.name} yet. Say “set my ${h.name.toLowerCase()} to” and the address.`);return}
    return runIntent({type:'nav',dest:{name:h.name,addr:h.addr,area:''},emoji:h.emoji,hot:h,app,navVerb:true},text)}
  case'navigate_address':if(o.address)return runIntent({type:'navaddr',addr:o.address,app},text);break;
  case'pick_result':{const p=LAST_PLACES[(o.result_index||1)-1];if(!p){addMsg('a','Which place? Search for it first and I’ll list the closest ones.');return}
    if(o.navigate){const a2=app||sessionNav||S.nav;confirmNav(destOf(p),a2,{note:o.app?'Just for this trip':''});return}
    addMsg('a',reply||`Here’s ${p.name}.`);resultSheet(p);return}
  case'set_address':if(o.slot&&o.address)return runIntent({type:'setaddr',slot:o.slot,addr:o.address},text);break;
  case'save_place':{const p=o.result_index?LAST_PLACES[o.result_index-1]:ctx.place;if(p){if(S.favs.some(f=>f.name===p.name&&f.addr&&f.addr===p.addr)){addMsg('a',`${p.name} is already in your favorites.`);say(`${p.name} is already saved.`);render();return}const x={id:uid(),name:p.name,cat:p.cat||'',emoji:catEmoji(p.cat||''),area:p.area||'',addr:p.addr||'',lat:p.lat,lng:p.lng,note:'',aliases:[],saved:today(),visited:null,visits:[],usual:''};S.favs.push(x);moveTo(x.id,guessFolder(x.cat,x.name));save();render();if(p.thumb){x.photoUrl=p.thumb;save();fetchThumb(p.thumb).then(d=>{if(d){x.thumb=d;x.photoUrl=null;save()}})}addMsg('a',`⭐ Done — ${p.name} is saved to your favorites.`);say(`${p.name} saved to favorites.`);return}break}
  case'setting':{const k=o.setting_key,v=String(o.setting_value||'').toLowerCase();
    if(k==='nav'&&NAVS[v])return runIntent({type:'setting',k:'nav',v},text);
    if(k==='theme')return runIntent({type:'setting',k:'theme',v:v==='dark'?'dark':'light'},text);
    if(k==='drive'||k==='avoid')return runIntent({type:'setting',k,v:!/off|false|no|disable/.test(v)},text);
    break}
  case'cheap_gas':{const f=fuelKey(o.query)||fuelKey(text);return f?cheapGas('',reply,f):fuelPick('',reply)}
  case'check_traffic':{
    const hs=S.hot.find(x=>x.id===o.slot&&x.addr),hc=commuteHot(),pr=o.result_index&&LAST_PLACES[o.result_index-1];
    const d=hs?{name:hs.name,addr:hs.addr}
      :o.place_id&&fav(o.place_id)?destOf(fav(o.place_id))
      :pr?destOf(pr)
      :o.address?{name:o.address,addr:o.address}
      :o.query?{name:o.query,addr:o.query}
      :ctx.place?destOf(ctx.place)
      :hc?{name:hc.name,addr:hc.addr}:null;
    if(!d){addMsg('a','Where to? Say “traffic to work” or name a place.');return}
    addMsg('a',reply||`Checking traffic to ${d.name}.`);say(reply||`Checking traffic to ${d.name}.`);trafficSheet(d);return}
  case'weather':return showWeather(o.query||'',reply);
  case'leisure_drive':return leisureDrive(o.minutes||60);
  case'park':return runIntent({type:'park'},text);
  case'find_car':return runIntent({type:'backcar'},text);
  }
  addMsg('a',reply||'I’m not sure what you meant. Try “Find a Five Below” or “Take me home”.');say(reply);
}

/* ---- run an intent ---- */
const INSTANT=a=>a&&(['setting','park','backcar','setaddr','paste','navaddr','weather','estate','leisure','catpick'].includes(a.type)||(a.type==='nav'&&a.hot));
/* search history: what you asked, when, and the city you were in */
function searchLabel(q){
  const c=cleanQuery(q);if(!c)return q.slice(0,40);
  return c.replace(/\b\w/g,ch=>ch.toUpperCase()).slice(0,40);
}
function logSearch(q){
  q=String(q||'').trim();if(!q)return;
  S.searches.unshift({id:uid(),q,label:searchLabel(q),t:today(),city:WX&&WX.city&&WX.city!=='Near you'?WX.city:'',lat:LASTPOS?LASTPOS.lat:null,lng:LASTPOS?LASTPOS.lng:null});
  S.searches=S.searches.slice(0,100);save();
}
async function handle(text){
  if(PEND){
    const l=text.trim().toLowerCase(),c=openCard('confirm');
    if(/^(yes|yeah|yep|yup|sure|ok|okay|go|do it|let'?s go|correct|right|please)\b/.test(l)){const p=PEND;PEND=null;if(c)c.done='yes';addMsg('u',text);go('handoff',p);return}
    if(/^(no|nope|cancel|stop|never ?mind|don'?t|wrong)\b/.test(l)){PEND=null;if(c)c.done='no';addMsg('u',text);addMsg('a','Okay, I won’t open it. Where to instead?');say('Okay. Where to instead?');render();return}
    PEND=null;if(c)c.done='no';
  }
  logSearch(text);
  if(cur().s==='chat')LAYER='';
  else if(!ASKOPEN)openAsk();
  addMsg('u',text);
  let a=localIntent(text);
  if(!INSTANT(a)){
    const b=addMsg('a','',[]);b.busy=true;render();
    const o=await aiRoute(text);
    convo.splice(convo.indexOf(b),1);
    if(o){await runAI(o,text);save();render();return}
    if(!a&&SAMPLE){const b2=addMsg('a','',[]);b2.busy=true;render();a=mapClaude(await claudeIntent(text));convo.splice(convo.indexOf(b2),1)}
  }
  if(!a){
    const navV=/\b(take me|go to|navigate|directions)\b/i.test(text);
    await placesSearch(cleanQuery(text)||text,navV,text);
    return;
  }
  await runIntent(a,text);
}
function appFor(a){return a.app||sessionNav||S.nav}
/* ask before leaving for another app: a Yes/No card, also answerable by voice */
let PEND=null,ACTIVE_DEST=null;
let ACTIVE_DEST_T=0;
function confirmNav(dest,app,o={}){
  PEND={dest,app,id:o.id||'',note:o.note||''};
  /* Remember destination so highway searches bias toward it */
  ACTIVE_DEST={name:dest.name,addr:dest.addr};ACTIVE_DEST_T=Date.now();
  const q=`Open ${NAVS[app].name} to ${dest.name}?`;
  addMsg('a',(o.pre||'')+q,[{k:'confirm',dest,app,id:o.id||'',emoji:o.emoji||'📍',note:o.note||''}]);
  say(q);
}
/* Active destination expires after 4 hours of non-use */
const activeDest=()=>ACTIVE_DEST&&(Date.now()-ACTIVE_DEST_T)<4*3600*1000?ACTIVE_DEST:null;
const openCard=k=>{for(let i=convo.length-1;i>=0;i--){const c=(convo[i].cards||[]).find(c=>c.k===k&&!c.done);if(c)return c}return null};
async function runIntent(a,text){
  switch(a.type){
  case'setting':{
    if(a.k==='nav'){S.nav=a.v;addMsg('a',`Done. ${NAVS[a.v].name} is now your default.`)}
    if(a.k==='drive'){S.drive=a.v;addMsg('a',a.v?'Drive Mode is on.':'Drive Mode is off.')}
    if(a.k==='theme'){S.theme=a.v;addMsg('a',a.v==='dark'?'Dark Mode is on.':'Light mode is on.')}
    if(a.k==='template'){S.template=a.v;addMsg('a',`Switched to the ${TMPL[a.v]} template.`)}
    if(a.k==='avoid'){S.avoid=a.v;addMsg('a',`Avoid highways is ${a.v?'on. Google Maps honors it fully, Waze and Apple Maps only partly.':'off.'}`)}
    save();render();say(convo[convo.length-1].t);break}
  case'setaddr':{
    const h=S.hot.find(x=>x.id===a.slot)||(a.slot==='rv'?S.hot.find(x=>x.id==='rv'):null);
    if(!h){addMsg('a','I couldn\'t match that to Home, Work, or RV. Tap a hot button to edit it directly.');break}
    h.addr=a.addr;save();
    addMsg('a',`Got it — ${esc(h.name)} is now set to ${esc(a.addr)}.`);
    say(`${h.name} updated.`);render();break}
  case'park':return doPark();
  case'weather':return showWeather(a.place,'');
  case'estate':return estateSales(a.place);
  case'leisure':return leisureDrive(a.mins||60);
  case'catpick':{const cat=a.cat||'dog';const l=cat==='food'?'Restaurants':cat==='dog'?'Dog Stops':'Shopping';if(!ASKOPEN&&cur().s!=='chat')openAsk();logSearch(l+' near me');addMsg('u',l+' near me');const q=cat==='food'?'What are you in the mood for?':cat==='dog'?'What kind of stop?':'What kind of shopping?';addMsg('a',q,[{k:'catpick',cat}]);say(q);render();return}
  case'backcar':{
    const p=S.parked;
    if(p&&p.lat!=null){addMsg('a','Starting a walk back to your car.');go('handoff',{dest:{name:'My parked car',lat:p.lat,lng:p.lng},app:S.nav,walk:true,note:'Walking directions'})}
    else if(p)addMsg('a',`You parked at ${fmtTime(p.t)}${p.note?` (${p.note})`:''}. I couldn’t capture GPS here, so I can’t navigate to the spot.`);
    else addMsg('a','I don’t have a parked car saved. Say “I parked here” when you leave it.');
    break}
  case'paste':addMsg('a','I found an address in that.',[{k:'paste'}]);pasteSheet(a.text);break;
  case'navaddr':{const app=appFor(a);confirmNav({name:a.addr,addr:a.addr,area:''},app,{note:a.app?'Just for this trip':''});break}
  case'brief':{const hot=pickHot(a.text||''),hits=findPlaces(a.text||'');const x=hits[0]&&hits[0].s>=3?hits[0].x:null;const name=x?x.name:hot?hot.name:(ctx.place?ctx.place.name:'your trip');addMsg('a',`Here’s a briefing for ${name}.`);go('brief',{name,id:x?x.id:'',arrive:'',mins:''});break}
  case'stops':if(GAPI_KEY)return placesSearch(a.q,false,text);addMsg('a',`Looking for ${a.q} along your route.`);go('stops',{q:a.q});break;
  case'info':{
    const p=a.place;
    if(p){ctx.place=p;addMsg('a',`I can’t read live hours in this preview, so I won’t guess for ${p.name}. Check them live here.`,[{k:'link',href:hoursUrl(p),label:`Check ${p.name} hours`}])}
    else addMsg('a','Which place do you mean? Name it and I’ll point you to its live hours.');
    break}
  case'book':case'order':{
    const hits=findPlaces(a.text||'');const x=hits[0]&&hits[0].s>=3?hits[0].x:ctx.place&&ctx.place.id?fav(ctx.place.id):null;
    if(!x){addMsg('a','Which restaurant? Say its name, for example La Marsa.');break}
    ctx.place=x;
    if(a.type==='book'){const b=parseBooking(text);openBook(x.id,x.name,b);addMsg('a',`Setting up a table at ${x.name}.`)}
    else{addMsg('a',`Here’s how you can get food from ${x.name}.`,[{k:'actions',id:x.id}])}
    break}
  case'ambig':{
    addMsg('a',`Two places match “${a.q}”. Which one?`,[{k:'pick',ids:a.ids}]);PICK={navVerb:a.navVerb,app:a.app};
    go('match',{ids:a.ids,q:a.q.replace(/\b\w/g,c=>c.toUpperCase())});say('Which one?');break}
  case'nav':case'open':{
    const x=a.place||null;const dest=x?destOf(x):a.dest;const emoji=x?x.emoji:(a.emoji||'📍');
    if(x)ctx.place=x;else ctx.place={name:dest.name,addr:dest.addr,area:dest.area,emoji,cat:''};
    if(a.type==='nav'||a.navVerb){
      const app=appFor(a);
      confirmNav(dest,app,{id:x?x.id:'',emoji,note:a.app?'Just for this trip':'',pre:a.inferred?`That sounds like ${dest.name}. `:''});
    }else{
      addMsg('a',`${a.inferred?`That sounds like ${dest.name}. `:''}Here’s ${dest.name}.`,[{k:'go',dest,emoji,id:x?x.id:'',app:S.nav,note:x?[x.cat,x.area].filter(Boolean).join(' · '):''}]);
      resultSheet(x||{name:dest.name,cat:'',area:'',emoji,addr:dest.addr});
    }
    break}
  case'say':addMsg('a',a.text);say(a.text);break;
  default:addMsg('a','I’m not sure what you meant. Try “Take me to work” or name a place.');
  }
  save();
}
let PICK={navVerb:true,app:null};

/* ---- booking helpers ---- */
function openBook(id,name,b={}){
  const d=new Date();
  BK={id:id||'',name,party:b.party||2,date:b.date||d.toISOString().slice(0,10),time:b.time||'19:00'};
  go('book',{});
}
function openOrder(id,name){OR={id:id||'',name,items:[],pn:S.name,pt:''};go('order',{})}

/* ---- park and pin ---- */
let LASTPOS=null;
function getPos(){return new Promise(res=>{try{if(!navigator.geolocation)return res(null);navigator.geolocation.getCurrentPosition(p=>{LASTPOS={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy,speed:p.coords.speed,heading:p.coords.heading};res(LASTPOS)},()=>res(null),{timeout:8000,maximumAge:60000,enableHighAccuracy:true})}catch(e){res(null)}})}
/* Return true when the driver appears to be on a highway (≥18 m/s ≈ 40 mph) */
const onHighway=()=>LASTPOS&&LASTPOS.speed!=null&&LASTPOS.speed>=18;
/* Given a point, bearing (deg), and distance (metres), return the point that far ahead */
function forwardPoint(pos,bearing,metres){
  const R=6371000,lat1=pos.lat*Math.PI/180,lng1=pos.lng*Math.PI/180,b=bearing*Math.PI/180,d=metres/R;
  const lat2=Math.asin(Math.sin(lat1)*Math.cos(d)+Math.cos(lat1)*Math.sin(d)*Math.cos(b));
  const lng2=lng1+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(lat1),Math.cos(d)-Math.sin(lat1)*Math.sin(lat2));
  return{lat:lat2*180/Math.PI,lng:lng2*180/Math.PI};
}
/* Search centre when on a highway: 12 km ahead in heading direction; falls back to current pos */
function searchCenter(pos){
  if(onHighway()&&pos.heading!=null&&!isNaN(pos.heading))return forwardPoint(pos,pos.heading,12000);
  return pos;
}
async function doPark(){
  toast('Saving your spot…');
  const pos=await getPos();
  S.parked={t:today(),note:'',lat:pos?pos.lat:null,lng:pos?pos.lng:null};save();
  if(cur().s==='chat')addMsg('a',pos?'Saved. I’ll take you back when you ask.':'Saved the time. GPS isn’t available in this preview, so the exact spot wasn’t captured.');
  render();
  sheet(`<h2 class="h2">🚗 Parked ${esc(fmtTime(S.parked.t))}</h2><p class="cap" style="margin:4px 0 12px">${pos?'Exact spot saved.':'GPS wasn’t available here, so only the time and note are saved. On your phone with location allowed, it saves the exact spot.'}</p>
  <form class="stack" data-form="parknote"><input class="input" id="pk-n" name="note" placeholder="Level 3, row F" aria-label="Parking note"><button class="btn primary block">Save note</button><button type="button" class="btn secondary block" data-act="closesheet">Skip</button></form>`);
}

/* ---- voice ---- */
function startListen(target){
  LT={text:'',partial:'',target:target||''};
  const paint=()=>{
    const tx=(LT.text+' '+LT.partial).trim();
    LISTEN=`<div class="listenbar" role="dialog" aria-label="Listening">${waveHtml('live big')}<div class="transcript" id="tr">${tx?esc(tx):'<span class="lhint"><span class="recdot"></span>Listening… try “Five Below near me”</span>'}</div><div class="row" style="gap:12px;width:100%"><button class="btn secondary grow" data-act="cancellisten">Cancel</button><button class="btn primary grow" data-act="donelisten">Done</button></div></div>`;
    paintLayer();const aq=$('#askq');if(aq)aq.value=tx};
  LT.paint=paint;
  if(DICT){paint();DICT.start().catch(e=>{LISTEN=null;paintLayer();if(e&&e.code==='not_granted')toast('Microphone is off. Type instead.');else toast('Couldn’t start the microphone. Tap the mic to try again.')});return}
  const SRC=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(SRC){try{SR=new SRC();SR.lang='en-US';SR.interimResults=true;SR.continuous=false;
    SR.onresult=e=>{let f='',p='';for(const r of e.results){(r.isFinal?(f+=r[0].transcript):(p+=r[0].transcript))}LT.text=f;LT.partial=p;LT.paint()};
    SR.onend=()=>{if(LISTEN)finishListen()};SR.onerror=()=>{LISTEN=null;paintLayer();toast('Voice input isn’t available here. Type instead.')};
    paint();SR.start();return}catch(e){}}
  toast('Voice input isn’t available in this browser. Type instead.');
  const q=$('#askq')||$('#q')||$('#rq');if(q)q.focus();
}
function stopListen(){try{if(DICT)DICT.stop().catch(()=>{})}catch(e){}try{if(SR)SR.abort()}catch(e){}}
function finishListen(){
  if(!LISTEN)return;
  const text=(LT.text+' '+LT.partial).trim(),target=LT.target;
  LISTEN=null;paintLayer();stopListen();
  if(!text)return;
  if(target==='recall'){recall(text);return}
  if(target==='book'){const b=parseBooking(text);Object.assign(BK,{party:b.party||BK.party,date:b.date||BK.date,time:b.time||BK.time});render();toast('Filled in. Check the details.');return}
  handle(text);
}

/* ---- recall by meaning (17) ---- */
async function recall(q){
  const hits=findPlaces(q).slice(0,6);
  const res=hits.map(h=>({id:h.x.id,why:[h.x.cat,h.x.area,'saved '+fmtDate(h.x.saved)].filter(Boolean).join(' · ')}));
  if(cur().s!=='favs'){tab='home';stack=[{s:'home',p:{}},{s:'favs',p:{}}]}
  const p=cur().p;p.q=q;p.res=res;p.note=SAMPLE?'Ranking with Claude…':'';render();
  if(SAMPLE){
    const list=S.favs.map(x=>`${x.id}|${x.name}|${x.cat}|${x.area}|${x.note}|${(x.aliases||[]).join('/')}|saved ${fmtDate(x.saved)}`).join('\n');
    try{const r=await SAMPLE.json(`A driver is trying to recall a saved place by meaning. Saved places (id|name|category|area|note|aliases|saved):\n${list}\nThey said: "${q}"\nReturn up to 5 best matches as JSON: {"matches":[{"id":"...","why":"short reason like Ice cream · Ohio · saved Aug 2026"}]}. Only use ids from the list.`,{modelTier:'quick',cache:false});
      if(cur().s==='favs'&&Array.isArray(r.matches)){const ok=r.matches.filter(m=>fav(m.id));if(ok.length){cur().p.res=ok.map(m=>({id:m.id,why:String(m.why||'')}))}cur().p.note='';render()}}
    catch(e){if(cur().s==='favs'){cur().p.note='';render()}}
  }
}

/* ---- call simulation ---- */
function startCallSim(){
  const c=CALL;c.step=0;c.caps=[];c.timers=[];
  const at=(ms,fn)=>c.timers.push(setTimeout(()=>{if(CALL!==c)return;fn();if(cur().s==='calllive')render()},ms));
  const book=c.kind==='book';
  at(1500,()=>{c.step=1;c.caps.push({r:'ai',t:`Hi, I’m an AI assistant calling on behalf of ${S.name}. ${book?'I’d like to reserve a table.':'I’d like to place a pickup order.'}`})});
  at(3600,()=>c.caps.push({r:'host',t:book?'Sure, how many and what time?':'Sure, go ahead.'}));
  at(5400,()=>c.caps.push({r:'ai',t:c.summary+'.'}));
  at(7600,()=>{
    c.step=2;const b=BK;
    const alt=book&&b&&b.party>=6;
    if(book){
      const when=t12(timeAdd(b.time,0)),ds=b.date.replace(/-/g,''),st=b.time.replace(':','')+'00',en=String(Math.min(23,+b.time.slice(0,2)+2)).padStart(2,'0')+b.time.slice(3)+'00';
      const cal=`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Dinner at '+c.name)}&dates=${ds}T${st}/${ds}T${en}`;
      c.result=alt?{title:`No ${when} available`,sub:`They offered ${t12(timeAdd(b.time,45))}. Accept?`,alt:t12(timeAdd(b.time,45)),cal}:{title:`Booked: ${when}, party of ${b.party}, under ${S.name}`,sub:'Simulated confirmation. A real call would read this back to you.',cal};
    }else c.result={title:`Order accepted for pickup${OR&&OR.pt?' at '+t12(timeAdd(OR.pt,0)):''}`,sub:`Under ${OR?OR.pn:S.name}. Simulated. Price would be confirmed by the restaurant.`,cal:''};
    c.caps.push({r:'host',t:book?(alt?'We’re full then, but I can do a little later.':'You’re all set.'):'Got it, we’ll have it ready.'});
    setTimeout(()=>{if(CALL===c&&cur().s==='calllive'){stack[stack.length-1]={s:'callresult',p:{}};render();say(c.result.title)}},1400);
  });
}

/* ---- sheets built from forms ---- */
async function fetchThumb(url){try{const r=await fetch(url);const blob=await r.blob();const img=await createImageBitmap(blob,{resizeWidth:72,resizeHeight:72,resizeQuality:'medium'});const c=document.createElement('canvas');c.width=c.height=72;c.getContext('2d').drawImage(img,0,0);return c.toDataURL('image/jpeg',0.5)}catch{return null}}
const FOOD_RE=/restaurant|pizza|cafe|coffee|food|grill|diner|steak|sushi|bbq|kitchen|bistro|eatery|taco|burger|bakery|breakfast|italian|mexican|asian|american|seafood/i;
const HOTEL_RE=/hotel|motel|inn|lodge|suites?|resort|marriott|hilton|hyatt|hampton|best western|comfort inn|drury|courtyard|fairfield/i;
const GAS_RE=/gas station|gas stop|shell|bp |chevron|exxon|mobil|sunoco|speedway|marathon|meijer gas|kwik trip|pilot travel|flying j|loves travel|casey/i;
const DOG_RE=/dog park|bark park|dog stop|dog friendly|leash free|pet park|barkway/i;
function foodFavs(){return S.favs.filter(x=>FOOD_RE.test((x.cat||'')+(x.name||''))).sort((a,b)=>a.name.localeCompare(b.name))}
function showCatSheet(label,re,searchBtn,defaultEmoji){
  const saved=S.favs.filter(x=>re.test((x.cat||'')+(x.name||''))).sort((a,b)=>a.name.localeCompare(b.name));
  const savedNames=new Set(saved.map(x=>x.name));
  const recent=S.recents.filter(r=>!savedNames.has(r.name)&&re.test((r.cat||'')+(r.name||'')+(r.area||''))).slice(0,6);
  if(!saved.length&&!recent.length)return false;
  const tImg=x=>x.thumb||x.photoUrl?`<img src="${x.thumb||x.photoUrl}" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px" crossorigin="anonymous">`:`<span class="ico emoji" style="background:var(--tint)">${esc(x.emoji)}</span>`;
  const tileHtml=x=>x.addr?goLink(destOf(x),'app',`${tImg(x)}<span class="nm">${esc(x.name)}</span>`,{id:x.id,extra:`data-lp data-id="${x.id}"`}):`<button class="app" data-act="profile" data-id="${x.id}" data-lp>${tImg(x)}<span class="nm">${esc(x.name)}</span></button>`;
  sheet(`<h2 class="h2" style="margin-bottom:4px">My ${label}</h2>${saved.length?`<p class="cap" style="margin:0 0 14px">${saved.length} saved · tap any to go</p><div class="places" style="grid-template-columns:repeat(3,1fr);gap:10px;margin:0">${saved.map(tileHtml).join('')}</div>`:''}${recent.length?`<div class="shead" style="margin:${saved.length?'20px':0} 0 10px">Recently visited</div><div class="rows">${recent.map(r=>`<div class="lrow"><span class="circle emoji">${esc(r.emoji||defaultEmoji||'📍')}</span><div class="grow"><div class="t ell">${esc(r.name)}</div><div class="s ell">${esc(r.area||'')}</div></div>${r.addr?goLink({name:r.name,addr:r.addr,area:r.area,cat:r.cat},'pill go','GO',{id:r.id||''}):''}${!S.favs.some(f=>f.name===r.name)?`<button class="pill" style="margin-left:4px" data-act="saverecentcat" data-name="${esc(r.name)}" data-addr="${esc(r.addr||'')}" data-area="${esc(r.area||'')}" data-cat="${esc(r.cat||'')}">⭐</button>`:''}</div>`).join('')}</div>`:''}${searchBtn||''}`);
  return true;
}
function showFoodFavs(){return showCatSheet('Restaurants',FOOD_RE,`<button class="btn secondary block" style="margin-top:20px" data-act="searchmorefood" data-closesheet="1">🔍 Search for more nearby</button>`,'🍽️')}
function savePlaceSheet(pre){
  pre=pre||{};
  const ll=pre.lat!=null?`<input type="hidden" name="lat" value="${esc(pre.lat)}"><input type="hidden" name="lng" value="${esc(pre.lng)}">`:'';
  sheet(`<h2 class="h2">Save to favorites</h2><form class="stack" data-form="savenew" style="margin-top:12px">${placeFields(pre)}${ll}<div class="field"><label class="lbl" for="sv-f">Put it in</label><select class="input" id="sv-f" name="folder">${folderOpts(guessFolder(pre.cat,pre.name))}</select></div><button class="btn primary block">Save</button></form>`);
}
function hotSheet(id){
  const h=S.hot.find(x=>x.id===id);if(!h)return;
  sheet(`<h2 class="h2">Edit ${esc(h.name)}</h2><form class="stack" data-form="savehot" data-id="${id}" style="margin-top:12px"><div class="row"><input class="input" style="width:72px;text-align:center" name="emoji" value="${esc(h.emoji)}" maxlength="4" aria-label="Emoji"><input class="input grow" name="name" value="${esc(h.name)}" aria-label="Name"></div><input class="input" name="addr" value="${esc(h.addr)}" placeholder="Address" aria-label="Address"><input class="input" name="mins" type="number" min="1" value="${esc(h.mins)}" placeholder="Typical drive minutes (optional)" aria-label="Typical drive minutes"><button class="btn primary block">Save</button></form>`);
}
function confirmSheet(title,body,act,id,label){
  sheet(`<h2 class="h2">${esc(title)}</h2><p style="margin:6px 0 16px">${esc(body)}</p><div class="stack"><button class="btn danger block" data-act="${act}" data-id="${esc(id||'')}">${esc(label)}</button><button class="btn secondary block" data-act="closesheet">Cancel</button></div>`);
}
const moveTo=(id,dest)=>{S.folders.forEach(f=>f.items=f.items.filter(x=>x!==id));S.shortcuts=S.shortcuts.filter(x=>x!==id);if(dest){const f=S.folders.find(x=>x.id===dest);if(f)f.items.push(id)}else S.shortcuts.push(id)};
const swap=(arr,i,d)=>{const j=i+d;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]]};

/* ---- click actions ---- */
const ACT={
  back:()=>back(),
  tab:el=>setTab(el.dataset.t),
  listen:el=>startListen(el.dataset.target),
  cancellisten:()=>{LISTEN=null;paintLayer();stopListen();const aq=$('#askq');if(aq)aq.value=''},
  closeask:()=>{ASKOPEN=false;paintLayer();const aq=$('#askq');if(aq)aq.value=''},
  nearby:el=>{
    const q=el.dataset.q,label=el.dataset.label||q;
    if(/^hotel$/i.test(q)&&showCatSheet('Hotels',HOTEL_RE,`<button class="btn secondary block" style="margin-top:20px" data-act="nearby" data-q="hotels" data-label="Hotels" data-closesheet="1">🔍 Search for more nearby</button>`,'🏨'))return;
    openAsk();logSearch(`${label} near me`);addMsg('u',`${label} near me`);placesSearch(q,false,q);
  },
  wx:()=>{if(!WX){loadWx(true);return}weatherSheet();if(Date.now()-(WX.at||0)>10*6e4)loadWx(false)},
  traffic:el=>{let d=null;try{d=JSON.parse(el.dataset.dest)}catch(e){}if(d)trafficSheet(d)},
  traffichome:async()=>{
    const h=commuteHot();if(h){trafficSheet({name:h.name,addr:h.addr});return}
    const pos=WX||await getPos();const app=sessionNav||S.nav;
    if(pos)window.open(trafficMapUrl(`${pos.lat},${pos.lng}`,app),'_blank','noopener');
    toast('Set your Home or Work address to see your commute traffic here.')},
  markplace:async()=>{
    toast('Getting your location…');
    const pos=await getPos();TOAST=null;clearTimeout(toastT);
    if(!pos){sheet(`<h2 class="h2">📍 Mark this place</h2><p style="margin:8px 0 14px">Roady needs your location to mark this spot. Allow location for this site in your phone’s settings, then try again.</p><button class="btn primary block" data-act="markplace">Try again</button>`);return}
    sheet(`<h2 class="h2">📍 Mark this place</h2><p class="cap" style="margin:4px 0 12px;font-size:14px">Saves the exact spot you’re standing at so Roady can take you back later, even with no address.</p>
    <form class="stack" data-form="markplace" data-lat="${pos.lat}" data-lng="${pos.lng}"><div class="row"><input class="input" style="width:72px;text-align:center" name="emoji" value="📍" maxlength="4" aria-label="Emoji"><input class="input grow" name="name" placeholder="Name it, like “Trailhead lot”" aria-label="Name"></div>
    <input class="input" name="note" placeholder="Note (optional)" aria-label="Note"><select class="input" name="folder" aria-label="Folder">${folderOpts('')}</select>
    <button class="btn primary block">Save this place</button><div class="cap" style="text-align:center">${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}</div></form>`)},
  menudrive:()=>{S.drive=!S.drive;save();LAYER='';render();toast(S.drive?'Drive Mode is on. Bigger buttons, fewer distractions.':'Drive Mode is off.')},
  menuplans:()=>setTab('trips'),
  cheapgas:()=>{if(showCatSheet('Gas Stations',GAS_RE,`<button class="btn secondary block" style="margin-top:20px" data-act="gasnearby" data-closesheet="1">⛽ Find cheapest gas nearby</button>`,'⛽'))return;fuelPick('Lowest gas near me')},
  gasnearby:()=>fuelPick('Lowest gas near me'),
  catpick:el=>{const cat=el.dataset.k;if(cat==='food'&&showFoodFavs())return;if(cat==='dog'&&showCatSheet('Dog Stops',DOG_RE,`<button class="btn secondary block" style="margin-top:20px" data-act="nearby" data-q="dog park" data-label="Dog Stops" data-closesheet="1">🔍 Search for more nearby</button>`,'🐕'))return;const l=cat==='food'?'Restaurants':cat==='dog'?'Dog Stops':'Shopping';if(!ASKOPEN&&cur().s!=='chat')openAsk();logSearch(l+' near me');addMsg('u',l+' near me');const q=cat==='food'?'What are you in the mood for?':cat==='dog'?'What kind of stop?':'What kind of shopping?';addMsg('a',q,[{k:'catpick',cat}]);say(q);render()},
  catmode:el=>{CATMODE=el.dataset.v;try{localStorage.setItem('roady.catmode',CATMODE)}catch(e){}paintLayer();if(cur().s==='chat')render()},
  catgo:el=>{const cat=el.dataset.cat,[l,q]=CATS[cat][+el.dataset.i],c=openCard('catpick');if(c)c.done=true;addMsg('u',l);if(q==='__estate'){estateSales('');return}
    placesSearch(q,false,l,'',cat==='food'&&CATMODE==='best')},
  leisuredrive:()=>{
    if(!ASKOPEN&&cur().s!=='chat')openAsk();
    logSearch('Leisure drive');addMsg('u','Leisure drive');
    const q='How long do you want to drive?';
    addMsg('a',q,[{k:'ldpick'}]);say(q);render();
  },
  ldgo:el=>{const c=openCard('ldpick');if(c)c.done=true;leisureDrive(+el.dataset.mins)},
  fuelgo:el=>{const c=openCard('fuelpick');if(c)c.done=true;const k=el.dataset.k;addMsg('u',(FUELS.find(f=>f[0]===k)||FUELS[0])[1]);cheapGas('','',k)},
  cfno:()=>{const c=openCard('confirm');if(c)c.done='no';PEND=null;addMsg('a','Okay, I won’t open it. Where to instead?');say('Okay. Where to instead?');render()},
  gasfuel:el=>{S.fuel=el.dataset.k;save();paintLayer()},
  donelisten:()=>{finishListen()},
  drawer:()=>openDrawer(),
  closesheet:()=>closeSheet(),
  navsheet:()=>chooserSheet(null),
  setnav:el=>{S.nav=el.dataset.k;save();if(LAYER.includes('navopt')&&!CH.dest){CH.app=S.nav;paintChooser()}else if(LAYER.includes('drawer'))refreshDrawer();else render()},
  navtrip:el=>{sessionNav=el.dataset.k;closeSheet();toast(`Using ${NAVS[el.dataset.k].name} until you close the app.`)},
  navdefault:el=>{S.nav=el.dataset.k;sessionNav=null;save();closeSheet();toast(`${NAVS[el.dataset.k].name} is now your default.`)},
  toggledrive:()=>{S.drive=!S.drive;save();render();refreshDrawer()},
  toggledark:()=>{S.theme=S.theme==='dark'?'light':'dark';save();render();refreshDrawer()},
  toggleavoid:()=>{S.avoid=!S.avoid;save();render()},
  togglevoice:()=>{S.voiceOn=!S.voiceOn;save();render()},
  settemplate:el=>{S.template=el.dataset.t;save();render();if(el.dataset.keep)tmplSheet();else refreshDrawer()},
  tmplsheet:()=>tmplSheet(),
  gome:()=>setTab('me'),
  try:el=>handle(el.dataset.q),
  openfolder:el=>folderSheet(el.dataset.id),
  customize:()=>{LAYER='';go('customize')},
  toggleedit:()=>{editMode=!editMode;render()},
  delfolder:el=>{S.folders=S.folders.filter(f=>f.id!==el.dataset.id);save();render();toast('Folder removed. Its places are still in your favorites.')},
  unshortcut:el=>{S.shortcuts=S.shortcuts.filter(x=>x!==el.dataset.id);save();render()},
  edithot:el=>hotSheet(el.dataset.id),
  saverecentcat:el=>{const{name,addr,area,cat}=el.dataset;if(S.favs.some(f=>f.name===name&&f.addr===addr)){toast(`${name} is already saved.`);return}const x={id:uid(),name,cat:cat||'',emoji:catEmoji(cat),area:area||'',addr:addr||'',note:'',aliases:[],saved:today(),visited:null,visits:[],usual:''};S.favs.push(x);moveTo(x.id,guessFolder(cat,name));save();render();toast(`⭐ ${name} saved to favorites.`)},
  saverecentfood:el=>ACT.saverecentcat(el),
  searchmorefood:()=>{if(!ASKOPEN&&cur().s!=='chat')openAsk();logSearch('Restaurants near me');addMsg('u','Restaurants near me');addMsg('a','What are you in the mood for?',[{k:'catpick',cat:'food'}]);say('What are you in the mood for?');render()},
  rvmenu:()=>{sheet(`<h2 class="h2" style="margin-bottom:16px">🚐 RV Quick Menu</h2><div class="tiles" style="grid-template-columns:repeat(3,1fr);gap:10px">${[['☕','Coffee','nearby','coffee'],['🍽️','Food','catpick','food'],['🐕','Dog Stops','catpick','dog'],['🚻','Rest Stops','nearby','rest area truck stop'],['🏨','Hotels','nearby','hotel']].map(([ic,lbl,act,k])=>`<button class="tile" data-act="${act}" ${act==='catpick'?`data-k="${k}"`:`data-q="${k}" data-label="${lbl}"`} data-closesheet="1">${ic}<span>${lbl}</span></button>`).join('')}</div>`)},
  mvup:el=>moveItem(el,-1),mvdn:el=>moveItem(el,1),
  rmplace:el=>{const w=el.dataset.w;if(w==='top')S.shortcuts=S.shortcuts.filter(x=>x!==el.dataset.id);else{const f=S.folders.find(x=>x.id===w);if(f)f.items=f.items.filter(x=>x!==el.dataset.id)}save();render()},
  addshort:el=>{S.shortcuts.push(el.dataset.id);save();render()},
  showplace:el=>{if(!el.dataset.place)return;try{const p=JSON.parse(el.dataset.place);LAYER='';resultSheet(p)}catch(e){}},
  profile:el=>{if(el.dataset.id){LAYER='';go('profile',{id:el.dataset.id})}},
  visited:el=>{const x=fav(el.dataset.id);if(x){x.visits=x.visits||[];x.visits.push(today());x.visited=today();save();render();toast('Visit saved.')}},
  delplace:el=>confirmSheet('Delete this favorite?','It’s removed from every folder and can’t be undone.','confirmdel',el.dataset.id,'Delete'),
  confirmdel:el=>{const id=el.dataset.id;S.favs=S.favs.filter(x=>x.id!==id);S.folders.forEach(f=>f.items=f.items.filter(x=>x!==id));S.shortcuts=S.shortcuts.filter(x=>x!==id);save();LAYER='';stack=[{s:'favs',p:{}}];tab='favs';render()},
  pastesheet:()=>pasteSheet(''),
  findaddr:()=>{const t=$('#pastebox');if(t)pasteSheet(t.value)},
  pickaddr:el=>{PASTE.sel=+el.dataset.i;PASTE.geo=null;PASTE.edit='';pasteSheet(PASTE.text,true)},
  checkaddr:()=>{const v=(($('#paddr')||{}).value||'').trim();if(!v)return;PASTE.edit=v;PASTE.geo=null;pasteSheet(PASTE.text,true)},
  custform:el=>{const f=$('#custform');if(f){f.innerHTML=custFormHtml();el.remove();const n=f.querySelector('input');if(n)n.focus()}},
  pasteclip:async()=>{let t='';try{t=await navigator.clipboard.readText()}catch(e){}pasteSheet((t||'').trim());if(!t)setTimeout(()=>{const b=$('#pastebox');if(b)b.focus()},50)},
  saveaddr:()=>{const a=($('#paddr')||{}).value||PASTE.addrs[PASTE.sel]||'';savePlaceSheet({addr:a,emoji:'📍',name:'',cat:'',area:''})},
  savefound:el=>{let p=null;try{p=JSON.parse(el.dataset.place)}catch(e){}if(!p)return;if(S.favs.some(f=>f.name===p.name&&f.addr&&f.addr===p.addr)){toast(`${p.name} is already in your favorites.`);return}const x={id:uid(),name:p.name,cat:p.cat||'',emoji:catEmoji(p.cat),area:p.area||'',addr:p.addr||'',lat:p.lat,lng:p.lng,note:'',aliases:[],saved:today(),visited:null,visits:[],usual:''};S.favs.push(x);moveTo(x.id,guessFolder(x.cat,x.name));save();render();toast(`⭐ ${p.name} saved to favorites.`);if(p.thumb){x.photoUrl=p.thumb;save();fetchThumb(p.thumb).then(d=>{if(d){x.thumb=d;x.photoUrl=null;save()}})}},
  typeask:()=>{openAsk();paintLayer();const i=$('.askfoot input');if(i)i.focus()},
  savepl:()=>{const p=ctx.place;if(p)savePlaceSheet({name:p.name,cat:p.cat,area:p.area,addr:p.addr,emoji:p.emoji||'📍'})},
  resultid:el=>{const x=fav(el.dataset.id);if(x)resultSheet(x)},
  chooser:el=>{let d=null;try{d=JSON.parse(el.dataset.dest)}catch(e){}chooserSheet(d,el.dataset.id)},
  chpick:el=>{CH.app=el.dataset.k;paintChooser()},
  chmake:()=>{CH.make=!CH.make;paintChooser()},
  pickgo:el=>{const x=fav(el.dataset.id);if(!x)return;ctx.place=x;LAYER='';
    if(PICK.navVerb!==false){stack.pop();const app=PICK.app||S.nav;go('handoff',{dest:destOf(x),app,id:x.id,note:''})}else{back();resultSheet(x)}},
  brief:el=>{const id=el.dataset.id;LAYER='';go('brief',{name:el.dataset.name,id:id||'',arrive:'',mins:''})},
  hear:()=>{if(TTS){try{TTS.speak(BRIEF).catch(()=>toast('Couldn’t play audio just now.'))}catch(e){}}else toast('Spoken summaries aren’t available in this browser. The card has everything.')},
  planner:el=>{const ex=el.dataset.id?S.planned.find(t=>t.id===el.dataset.id):null;PLAN=ex?JSON.parse(JSON.stringify(ex)):{id:uid(),name:'My trip',stops:[]};go('planner')},
  pmv:el=>{swap(PLAN.stops,+el.dataset.i,+el.dataset.d);render()},
  prm:el=>{PLAN.stops.splice(+el.dataset.i,1);render()},
  saveplan:()=>{const n=$('#pl-name');if(n)PLAN.name=n.value||'My trip';const i=S.planned.findIndex(t=>t.id===PLAN.id);if(i>=0)S.planned[i]=PLAN;else S.planned.push(PLAN);save();toast('Trip saved.')},
  delplan:el=>{S.planned=S.planned.filter(t=>t.id!==el.dataset.id);save();render()},
  stops:el=>go('stops',{q:el.dataset.q}),
  clearresume:()=>{S.resume=null;save();LAYER='';render()},
  book:el=>{LAYER='';const x=el.dataset.id?fav(el.dataset.id):null;openBook(x?x.id:'',x?x.name:el.dataset.name)},
  party:el=>{BK.party=Math.max(1,Math.min(20,BK.party+ +el.dataset.d));render()},
  order:el=>{LAYER='';const x=el.dataset.id?fav(el.dataset.id):null;openOrder(x?x.id:'',x?x.name:el.dataset.name)},
  rmitem:el=>{OR.items.splice(+el.dataset.i,1);render()},
  useusual:()=>{const x=fav(OR.id);if(x&&x.usual){OR.items=x.usual.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>({name:s,qty:1,mods:''}));render()}},
  saveusual:()=>{const x=fav(OR.id);if(x){x.usual=OR.items.map(i=>`${i.qty>1?i.qty+' × ':''}${i.name}${i.mods?' ('+i.mods+')':''}`).join('\n');save();toast('Saved as your usual order.')}else toast('Save this place to favorites first.')},
  callconfirm:el=>{
    const k=el.dataset.kind;let summary='',name='',id='';
    if(k==='book'){const ds=BK.date?new Date(BK.date+'T12:00').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}):'';summary=`Table for ${BK.party}, ${ds} at ${t12(timeAdd(BK.time,0))}, under ${S.name}`;name=BK.name;id=BK.id}
    else{summary='Pickup order: '+OR.items.map(i=>`${i.qty} ${i.name}${i.mods?' ('+i.mods+')':''}`).join(', ')+`, under ${OR.pn}`;name=OR.name;id=OR.id}
    CALL={kind:k,name,id,summary,phone:''};LAYER='';go('callconfirm')},
  startcall:()=>{const ph=($('#c-ph')||{}).value||'';if(!ph.trim()){toast('Add the restaurant’s phone number first.');return}CALL.phone=ph;startCallSim();go('calllive')},
  hangup:()=>{(CALL.timers||[]).forEach(clearTimeout);CALL=null;setTab('home');toast('Call ended.')},
  acceptalt:()=>{const r=CALL.result;CALL.result={title:`Booked: ${r.alt}, party of ${BK.party}, under ${S.name}`,sub:'Simulated confirmation.',cal:r.cal};render();say(CALL.result.title)},
  declinealt:()=>{CALL.result={title:'Not booked',sub:'Nothing was reserved.',cal:''};render()},
  park:()=>doPark(),
  parkinfo:()=>sheet(`<h2 class="h2">🚗 Parked ${esc(fmtTime(S.parked.t))}</h2><p style="margin:8px 0 14px">${esc(S.parked.note||'No note')}. GPS wasn’t captured, so Roady can’t navigate to the spot.</p><button class="btn primary block" data-act="closesheet">OK</button>`),
  clearpark:()=>{S.parked=null;save();render()},
  clearrecall:()=>{cur().p.q='';cur().p.res=null;cur().p.note='';render()},
  addhot:()=>{if(S.hot.length<4){S.hot.push({id:uid(),name:'Gym',emoji:'🏋️',addr:'',mins:''});save();render()}},
  rmhot:el=>{if(S.hot.length>3){S.hot.splice(+el.dataset.i,1);save();render()}},
  clearrecents:()=>{S.recents=[];save();render();toast('Recent trips cleared.')},
  delsearch:el=>{S.searches=S.searches.filter(x=>x.id!==el.dataset.id);save();render()},
  deltrip:el=>{S.recents.splice(+el.dataset.i,1);save();render()},
  clearsearches:()=>confirmSheet('Clear search history?','Every search in your history is removed from this phone.','confirmclearsearches','','Clear all'),
  confirmclearsearches:()=>{S.searches=[];save();LAYER='';render();toast('Search history cleared.')},
  wipe:()=>confirmSheet('Delete all Roady data?','Favorites, folders, trips and settings in this browser are erased and can’t be recovered.','confirmwipe','','Delete everything'),
  confirmwipe:()=>{try{localStorage.removeItem(KEY)}catch(e){}S=seed();LAYER='';convo=[];ctx.place=null;OB={step:0};setTab('home')},
  redo:()=>{S.onboarded=false;OB={step:0};render()},
  obnext:()=>{if(OB.step<2){OB.step++;render()}else{S.onboarded=true;save();render()}},
  obskip:()=>{S.onboarded=true;save();render()}
};
function moveItem(el,d){
  const id=el.dataset.id,w=el.dataset.w;
  if(w==='folder'){const i=S.folders.findIndex(f=>f.id===id);swap(S.folders,i,d)}
  else if(w==='top'){const i=S.shortcuts.indexOf(id);swap(S.shortcuts,i,d)}
  else{const f=S.folders.find(x=>x.id===w);if(f){const i=f.items.indexOf(id);swap(f.items,i,d)}}
  save();render();
}

/* ---- swipe a history row left to reveal Delete ---- */
let SW=null,swipeJust=false;const SWX=88;
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('.swdel'))return;
  const c=e.target.closest('.swc');
  document.querySelectorAll('.swc.open').forEach(o=>{if(o!==c){o.classList.remove('open');o.style.transform=''}});
  if(!c)return;SW={c,x:e.clientX,y:e.clientY,dx:c.classList.contains('open')?-SWX:0,base:c.classList.contains('open')?-SWX:0,moved:false,vert:false}});
document.addEventListener('pointermove',e=>{
  if(!SW||SW.vert)return;const dx=e.clientX-SW.x,dy=e.clientY-SW.y;
  if(!SW.moved){if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){SW.vert=true;return}if(Math.abs(dx)<8)return;SW.moved=true}
  SW.dx=Math.max(-SWX,Math.min(0,SW.base+dx));SW.c.style.transition='none';SW.c.style.transform=`translateX(${SW.dx}px)`});
const swEnd=()=>{if(!SW)return;const c=SW.c;c.style.transition='';
  const open=SW.moved?SW.dx<-SWX/2:false;
  if(SW.moved||SW.base<0)swipeJust=true;
  c.classList.toggle('open',open);c.style.transform=open?`translateX(-${SWX}px)`:'';SW=null};
document.addEventListener('pointerup',swEnd);document.addEventListener('pointercancel',()=>{if(SW){SW.moved=false;swEnd();swipeJust=false}});

function placeMgrSheet(id){
  const x=fav(id);if(!x)return;
  sheet(`<div style="text-align:center;margin-bottom:16px">${x.thumb?`<img src="${x.thumb}" style="width:64px;height:64px;border-radius:50%;object-fit:cover;margin:0 auto 8px;display:block">`:`<div style="font-size:40px;margin-bottom:8px">${esc(x.emoji)}</div>`}<div class="t" style="font-weight:600">${esc(x.name)}</div>${x.area?`<div class="s">${esc(x.area)}</div>`:''}</div><div class="stack"><button class="btn secondary block" data-act="profile" data-id="${id}" data-closesheet="1">✏️ Edit details</button><button class="btn danger block" data-act="delplace" data-id="${id}" data-closesheet="1">🗑️ Remove from favorites</button><button class="btn secondary block" data-act="closesheet">Cancel</button></div>`);
}

/* ---- delegated events ---- */
let lpFlag=false,lpTimer=null;
document.addEventListener('pointerdown',e=>{lpFlag=false;const el=e.target.closest('[data-lp]');if(!el)return;clearTimeout(lpTimer);lpTimer=setTimeout(()=>{
  if(el.dataset.id){lpFlag=true;placeMgrSheet(el.dataset.id);return}
  const nm=(el.querySelector('small')?el.textContent:'');const i=[...document.querySelectorAll('[data-lp]')].indexOf(el);const h=hotN()[i];if(h){lpFlag=true;hotSheet(h.id)}},650)},true);
['pointerup','pointercancel','pointerleave','scroll'].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(lpTimer),true));
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-lp]'))e.preventDefault()});
document.addEventListener('click',e=>{
  if(lpFlag){lpFlag=false;e.preventDefault();return}
  if(swipeJust&&!e.target.closest('.swdel')){swipeJust=false;e.preventDefault();return}
  swipeJust=false;
  const a=e.target.closest('a[data-trip]');
  if(a){let t=null;try{t=JSON.parse(a.dataset.trip)}catch(x){}
    if(t){recordTrip(t);if(a.dataset.ch&&CH.make){S.nav=CH.app;save()}}
    setTimeout(()=>{if(!LAYER.includes('class="listen"')){LAYER=a.dataset.ch?'':LAYER;render()}},500);return}
  const s=e.target.closest('a[data-stop]');
  if(s){const lt=activeTrip();if(lt&&lt.name!==s.dataset.stop){S.resume={stop:s.dataset.stop,name:lt.name,addr:lt.addr,area:lt.area,id:lt.id};save()}setTimeout(()=>{resumeSheet()},500);return}
  const el=e.target.closest('[data-act]');
  if(el&&ACT[el.dataset.act]){if(el.tagName==='A')return;if(el.dataset.closesheet)closeSheet();ACT[el.dataset.act](el,e)}
});
document.addEventListener('submit',e=>{
  const f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();
  const fd=Object.fromEntries(new FormData(f).entries());
  switch(f.dataset.form){
  case'ask':{const q=(fd.q||'').trim();if(q){f.reset();handle(q)}break}
  case'recall':{const q=(fd.q||'').trim();if(q)recall(q);break}
  case'addfolder':S.folders.push({id:uid(),name:fd.name.trim(),emoji:fd.emoji||'📁',items:[]});save();render();toast('Folder added.');break;
  case'addplace':case'savenew':{
    const x={id:uid(),name:fd.name.trim(),cat:fd.cat||'',emoji:fd.emoji||'📍',area:fd.area||'',addr:fd.addr||'',note:fd.note||'',aliases:[],saved:today(),visited:null,visits:[],usual:''};
    if(fd.lat&&fd.lng){x.lat=+fd.lat;x.lng=+fd.lng}
    if(!x.name&&x.addr)x.name=x.addr.split(',')[0];if(!x.name)break;
    S.favs.push(x);moveTo(x.id,fd.folder||'');save();LAYER='';render();toast(`${x.name} saved.`);break}
  case'saveprofile':{const x=fav(f.dataset.id);if(x){Object.assign(x,{name:fd.name,cat:fd.cat,emoji:fd.emoji||'📍',area:fd.area,addr:fd.addr,note:fd.note,usual:fd.usual,aliases:(fd.aliases||'').split(',').map(s=>s.trim()).filter(Boolean),sample:false});save();render();toast('Saved.')}break}
  case'brief':{const p=cur().p;p.arrive=fd.arrive;p.mins=fd.mins;render();break}
  case'addstop':{let s=null;if(fd.fav){const x=fav(fd.fav);if(x)s={name:x.name,addr:x.addr||[x.name,x.area].filter(Boolean).join(' ')}}else if((fd.addr||'').trim())s={name:fd.addr.trim(),addr:fd.addr.trim()};if(s){PLAN.stops.push(s);const n=$('#pl-name');if(n)PLAN.name=n.value;render()}break}
  case'bkvoice':{const b=parseBooking(fd.say||'');Object.assign(BK,{party:b.party||BK.party,date:b.date||BK.date,time:b.time||BK.time});render();break}
  case'additem':OR.items.push({name:fd.name.trim(),qty:Math.max(1,+fd.qty||1),mods:(fd.mods||'').trim()});render();break;
  case'orderpick':OR.pn=fd.pn||S.name;OR.pt=fd.pt||'';orderReview();break;
  case'savehot':{const h=S.hot.find(x=>x.id===f.dataset.id);if(h){Object.assign(h,{name:fd.name||h.name,emoji:fd.emoji||h.emoji,addr:fd.addr||'',mins:fd.mins||''});save();LAYER='';render()}break}
  case'markplace':{const x={id:uid(),name:(fd.name||'').trim()||'Marked '+fmtTime(today()),cat:'Marked place',emoji:fd.emoji||'📍',area:'',addr:'',lat:+f.dataset.lat,lng:+f.dataset.lng,note:(fd.note||'').trim(),aliases:[],saved:today(),visited:null,visits:[],usual:''};
    S.favs.push(x);moveTo(x.id,fd.folder||'');save();LAYER='';render();toast(`${x.name} saved to your places.`);break}
  case'savecustomer':{
    const g=PASTE.geo,addr=(g&&g.addr)||PASTE.edit||PASTE.addrs[PASTE.sel]||'';const name=(fd.name||'').trim();if(!name)break;
    const x={id:uid(),name,cat:'Customer',emoji:'👤',area:'',addr,lat:g?g.lat:undefined,lng:g?g.lng:undefined,phone:(fd.phone||'').trim(),note:(fd.note||'').trim(),aliases:[],saved:today(),visited:null,visits:[],usual:''};
    S.favs.push(x);customersFolder().items.push(x.id);save();toast(`${name} saved to Customers.`);pasteSheet(PASTE.text,true);break}
  case'parknote':if(S.parked){S.parked.note=(fd.note||'').trim();save()}LAYER='';render();break;
  }
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='bk-d'||t.id==='bk-t'){BK.date=($('#bk-d')||{}).value||BK.date;BK.time=($('#bk-t')||{}).value||BK.time;render();return}
  const k=t.dataset.chg;if(!k)return;
  if(k==='move'){moveTo(t.dataset.id,t.value);save();render()}
  else if(k==='renamefolder'){const f=S.folders.find(x=>x.id===t.dataset.id);if(f&&t.value.trim()){f.name=t.value.trim();save()}}
  else if(k==='hot'){const h=S.hot[+t.dataset.i];if(h){h[t.dataset.f]=t.value;save()}}
  else if(k==='name'){S.name=t.value.trim()||'Rob';save()}
  else if(k==='budget'){S.budget=Math.max(0,+t.value||0);save()}
});
document.addEventListener('input',e=>{if(e.target.id==='pl-name'&&PLAN)PLAN.name=e.target.value});
document.addEventListener('paste',e=>{
  const t=e.target;
  if(t.id==='q'||t.id==='askq'){const txt=(e.clipboardData||window.clipboardData).getData('text')||'';if(findAddresses(txt).length){e.preventDefault();pasteSheet(txt)}}
  else if(t.id==='pastebox'){setTimeout(()=>pasteSheet(t.value),0)}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(LISTEN){ACT.cancellisten();return}if(LAYER||ASKOPEN)closeSheet()}});

/* ---- boot ---- */
/* weather banner: Open-Meteo (no key) + city name. Loads on open; the phone asks once for location. */
const placeName=g=>{const a=(g&&g.address)||{};return a.city||a.town||a.village||a.hamlet||a.suburb||a.municipality||a.county||'Near you'};
const wxUrl=(lat,lng)=>`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&forecast_hours=24&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto&temperature_unit=fahrenheit`;
const wxPack=(w,lat,lng,city,exact)=>({lat,lng,t:Math.round(w.current.temperature_2m),desc:WMO(w.current.weather_code,w.current.is_day),code:w.current.weather_code,day:w.current.is_day,city,exact,at:Date.now(),hourly:w.hourly||null,daily:w.daily||null});
async function wxFor(lat,lng,city,exact){
  const [w,g]=await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&forecast_hours=24&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto&temperature_unit=fahrenheit`).then(r=>r.json()),
    city?Promise.resolve(null):fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&format=jsonv2&zoom=10&addressdetails=1`).then(r=>r.json()).catch(()=>({}))
  ]);
  if(!exact&&WX&&WX.exact)return;
  WX=wxPack(w,lat,lng,city||placeName(g),exact);
  WX_ERR=false;if(cur().s==='home')render();if(LAYER.includes('wxsheet')&&!LAYER.includes('wxother'))weatherSheet();
}
/* weather shows the moment the app opens: first for your approximate area (from your connection),
   then for your exact spot once the phone shares GPS */
async function loadWx(tapped){
  if(tapped)toast('Getting local weather…');
  const approx=fetch('/.netlify/functions/geo').then(r=>r.ok?r.json():null).then(g=>{if(g&&g.lat!=null)return wxFor(g.lat,g.lng,g.city,false)}).catch(()=>{});
  try{
    const pos=await getPos();
    if(pos){await wxFor(pos.lat,pos.lng,'',true);return}
  }catch(e){}
  await approx;
  if(!WX){WX_ERR=true;if(cur().s==='home')render();if(tapped)toast('Weather isn’t available right now.')}
  else if(tapped&&!WX.exact)toast('Showing weather for your area. Allow location for your exact spot.');
}
/* links like ?paste=<text message> or ?q=<question> open Roady with that text ready */
function openFromLink(){
  try{
    const u=new URLSearchParams(location.search);
    const pasted=['paste','text','title','url'].map(k=>u.get(k)).filter(Boolean).join(' ').trim(),q=(u.get('q')||'').trim();
    if(!pasted&&!q)return;
    history.replaceState(null,'',location.pathname);
    if(pasted)pasteSheet(pasted);else handle(q);
  }catch(e){}
}
async function boot(){
  render();authStart();loadWx(false);openFromLink();
  if(window.claude&&claude.use){
    claude.use('sample').then(s=>{SAMPLE=s}).catch(()=>{});
    claude.use('tts').then(t=>{TTS=t}).catch(()=>{});
    claude.use('dictation').then(d=>{DICT=d;if(!d)return;
      d.onPartial(({text})=>{LT.partial=text||'';if(LISTEN&&LT.paint)LT.paint()});
      d.onFinal(({text})=>{LT.text=((LT.text?LT.text+' ':'')+(text||'')).trim();LT.partial='';if(LISTEN&&LT.paint)LT.paint()});
      d.onState(({state})=>{if(state==='idle'&&LISTEN)setTimeout(finishListen,150)});
    }).catch(()=>{});
  }
}

/* ---- address autocomplete: Google Places suggestions under any address field ---- */
const AC_SEL='input[name="addr"],#paddr,input[data-f="addr"]';
let acBox=null,acTimer=null,acSeq=0,acInput=null;
function acHide(){if(acBox){acBox.remove();acBox=null}acInput=null}
function acShow(inp,items){
  acHide();if(!items.length)return;
  acInput=inp;acBox=document.createElement('div');acBox.className='acbox';acBox.setAttribute('role','listbox');
  const r=inp.getBoundingClientRect();
  acBox.style.cssText=`left:${r.left}px;top:${r.bottom+4}px;width:${r.width}px`;
  acBox.innerHTML=items.map(t=>`<button type="button" role="option" class="acopt">${ic('mark')}<span>${esc(t)}</span></button>`).join('');
  acBox.addEventListener('pointerdown',e=>{
    const b=e.target.closest('.acopt');if(!b)return;e.preventDefault();
    inp.value=b.textContent.trim();
    inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));
    acHide();
  });
  document.body.appendChild(acBox);
}
document.addEventListener('input',e=>{
  const t=e.target;if(!GAPI_KEY||!t.matches||!t.matches(AC_SEL))return;
  clearTimeout(acTimer);const q=t.value.trim();
  if(q.length<3){acHide();return}
  acTimer=setTimeout(async()=>{
    const my=++acSeq;
    try{
      const body={input:q,includedPrimaryTypes:[],languageCode:'en'};
      if(LASTPOS)body.locationBias={circle:{center:{latitude:LASTPOS.lat,longitude:LASTPOS.lng},radius:50000}};
      const r=await fetch('https://places.googleapis.com/v1/places:autocomplete',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY},body:JSON.stringify(body)}).then(x=>x.json());
      if(my!==acSeq||document.activeElement!==t)return;
      acShow(t,(r.suggestions||[]).map(s=>s.placePrediction&&s.placePrediction.text&&s.placePrediction.text.text).filter(Boolean).slice(0,5));
    }catch(err){}
  },300);
});
document.addEventListener('focusout',e=>{if(e.target===acInput)setTimeout(acHide,150)});
document.addEventListener('scroll',acHide,true);

document.addEventListener('click',e=>{if(e.target.closest('a[data-cf]')){const c=openCard('confirm');PEND=null;if(c)setTimeout(()=>{c.done='yes';if(ASKOPEN)paintLayer();else render()},400)}});

/* ---- sign-in, 4-digit PIN lock and Face ID ---- */
const errText=e=>(e&&(e.message||e.error_description))||String(e||'unknown error');
const gateFail=e=>{AUTH.entry='';AUTH.msg='Something went wrong: '+errText(e);paintGate()};
const PIN_LS='roady.pin',FID_LS='roady.fid',UNLOCKED_LS='roady.unlockedAt',RELOCK_LS='roady.relock',LOCK_AFTER=5*60*1000;
const DAY=864e5;
/* how long Roady stays open after a Face ID / PIN unlock. 0 = every time you open it */
const RELOCK_OPTS=[[0,'Every time'],[DAY,'Once a day'],[7*DAY,'Every 7 days'],[30*DAY,'Every 30 days']];
const relockMs=()=>{const v=lsGet(RELOCK_LS);return v===''?30*DAY:+v};
function needsLock(awayMs){
  const r=relockMs();
  if(r===0)return awayMs==null||awayMs>LOCK_AFTER;
  return Date.now()-(+lsGet(UNLOCKED_LS)||0)>r;
}
const lsGet=k=>{try{return localStorage.getItem(k)||''}catch(e){return''}};
const lsSet=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}};
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))),unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const FACE_SVG='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16c1.6 1.2 4.4 1.2 6 0"/></svg>';
const DEL_SVG='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z"/><path d="M12 10l4 4M16 10l-4 4"/></svg>';
const PIN_VIEWS={pin:'Enter your PIN',oldpin:'Enter your current PIN',setpin:'Create a 4-digit PIN',setpin2:'Enter the same PIN again'};
let hiddenAt=0;

async function pinHashOf(pin){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(AUTH.user.id+':'+pin));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function gate(view,msg){AUTH.view=view;AUTH.msg=msg||'';AUTH.entry='';paintGate()}
function unlock(){lsSet(UNLOCKED_LS,String(Date.now()));AUTH.view=null;AUTH.entry='';AUTH.fails=0;AUTH.changing=false;paintGate();render()}
function lockScreen(){gate('pin');if(lsGet(FID_LS))faceUnlock(true)}

async function authStart(){
  gate('loading');
  if(!sbClient){gate('signin','Can’t reach Roady’s server. Check your connection and reload.');return}
  sbClient.auth.onAuthStateChange((ev,session)=>{if(session){AUTH.token=session.access_token;AUTH.user=session.user}if(ev==='PASSWORD_RECOVERY'&&!AUTH.recovering){AUTH.recovering=true;history.replaceState(null,'',location.pathname);gate('newpw')}});
  let session=null;try{session=(await sbClient.auth.getSession()).data.session}catch(e){}
  if(!session){gate('signin');return}
  await afterSignIn(session,false);
}
async function afterSignIn(session,fresh){
  AUTH.user=session.user;AUTH.token=session.access_token;AUTH.email=session.user.email||'';
  if(AUTH.recovering&&!fresh){gate('newpw');return}
  AUTH.recovering=false;
  let ph=lsGet(PIN_LS);
  try{ph=await cloudLoad();lsSet(PIN_LS,ph)}catch(e){}
  AUTH.pinHash=ph;render();setTimeout(locateFavs,4000);
  if(!ph){gate('setpin');return}
  if(fresh||!needsLock(null)){unlock();return}
  lockScreen();
}
async function doSignIn(email,pw){
  AUTH.email=email;AUTH.msg='Signing in…';paintGate();
  try{
    const{data,error}=await sbClient.auth.signInWithPassword({email,password:pw});
    if(error){gate('signin',/invalid/i.test(error.message)?'Email or password is wrong.':error.message);return}
    await afterSignIn(data.session,true);
  }catch(e){gate('signin','Couldn’t sign in: '+errText(e))}
}
async function signOut(msg){
  try{await sbClient.auth.signOut()}catch(e){}
  AUTH.user=null;AUTH.token='';AUTH.pinHash='';lsSet(PIN_LS,'');gate('signin',msg||'');
}
async function faceUnlock(auto){
  const id=lsGet(FID_LS);if(!id||!window.PublicKeyCredential)return;
  try{
    await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:unb64(id)}],userVerification:'required',timeout:60000}});
    unlock();
  }catch(e){if(!auto){AUTH.msg='Face ID didn’t work. Enter your PIN.';paintGate()}}
}
async function faceEnroll(){
  if(!window.PublicKeyCredential){toast('Face ID isn’t available in this browser.');return}
  try{
    const c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Roady',id:location.hostname},
      user:{id:new TextEncoder().encode(AUTH.user.id),name:AUTH.user.email||'Roady',displayName:S.name||'Roady'},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:60000}});
    lsSet(FID_LS,b64(c.rawId));toast('Face ID is on.');
  }catch(e){toast('Face ID wasn’t turned on.')}
  render();
}
async function pinKey(k){
  if(!PIN_VIEWS[AUTH.view])return;
  if(k==='del'){AUTH.entry=AUTH.entry.slice(0,-1);paintGate();return}
  if(AUTH.entry.length>=4)return;
  AUTH.entry+=k;AUTH.msg='';paintGate();
  if(AUTH.entry.length<4)return;
  const pin=AUTH.entry;await new Promise(r=>setTimeout(r,150));
  if(AUTH.view==='pin'){
    if(await pinHashOf(pin)===AUTH.pinHash){unlock();return}
    AUTH.fails++;
    if(AUTH.fails>=5){await signOut('Too many wrong PINs. Sign in with your password.');return}
    AUTH.entry='';AUTH.msg=`Wrong PIN. ${5-AUTH.fails} ${5-AUTH.fails===1?'try':'tries'} left.`;paintGate();return}
  if(AUTH.view==='oldpin'){if(await pinHashOf(pin)===AUTH.pinHash)gate('setpin');else{AUTH.entry='';AUTH.msg='That’s not your current PIN.';paintGate()}return}
  if(AUTH.view==='setpin'){AUTH.first=pin;gate('setpin2');return}
  if(AUTH.view==='setpin2'){
    if(pin!==AUTH.first){AUTH.first='';gate('setpin','Those didn’t match. Try again.');return}
    const h=await pinHashOf(pin);AUTH.first='';
    try{const r=await sbClient.from('roady_user_state').upsert({user_id:AUTH.user.id,pin_hash:h},{onConflict:'user_id'});if(r.error)throw r.error}
    catch(e){gate('setpin','Couldn’t save your PIN: '+errText(e));return}
    AUTH.pinHash=h;lsSet(PIN_LS,h);toast('PIN saved.');unlock();
  }
}
function paintGate(){
  const g=$('#gate');if(!g)return;
  const v=AUTH.view;document.body.classList.toggle('gated',!!v);
  if(!v){g.innerHTML='';return}
  const hero=`<div class="gatehero"><img src="${UI.hero}" alt="Roady"></div>`;
  const msg=AUTH.msg?`<div class="pinmsg ${/…$/.test(AUTH.msg)?'info':''}" role="alert">${esc(AUTH.msg)}</div>`:'<div class="pinmsg"></div>';
  if(v==='loading'){g.innerHTML=hero;return}
  if(v==='signin'){
    g.innerHTML=hero+`<form class="gatebody stack" data-form="signin"><div class="pintitle">Sign in to Roady</div>${msg}
    <input class="input" name="email" type="email" autocomplete="username" inputmode="email" placeholder="Email" aria-label="Email" value="${esc(AUTH.email)}" required>
    <input class="input" name="password" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password" required>
    <button class="btn primary block">Sign in</button><button type="button" class="gatelink" data-ga="forgot">Forgot password?</button></form>`;return}
  if(v==='newpw'){
    g.innerHTML=hero+`<form class="gatebody stack" data-form="newpw"><div class="pintitle">Set a new password</div>${msg}
    <input type="hidden" name="email" autocomplete="username" value="${esc(AUTH.email)}">
    <input class="input" name="pw" type="password" autocomplete="new-password" minlength="8" placeholder="New password (8+ characters)" aria-label="New password" required>
    <input class="input" name="pw2" type="password" autocomplete="new-password" minlength="8" placeholder="Type it again" aria-label="Confirm new password" required>
    <button class="btn primary block">Save password</button><button type="button" class="gatelink" data-ga="cancelnewpw">Sign in instead</button></form>`;return}
  const fid=v==='pin'&&lsGet(FID_LS)&&window.PublicKeyCredential;
  const keys=['1','2','3','4','5','6','7','8','9'].map(n=>`<button data-gk="${n}">${n}</button>`).join('')
    +(fid?`<button class="ghost" data-ga="face" aria-label="Unlock with Face ID">${FACE_SVG}</button>`:'<span></span>')
    +`<button data-gk="0">0</button><button class="ghost" data-gk="del" aria-label="Delete">${DEL_SVG}</button>`;
  const link=v==='pin'?`<button class="gatelink" data-ga="usepw">Sign in with password instead</button>`
    :AUTH.changing?`<button class="gatelink" data-ga="cancelpin">Cancel</button>`:'';
  g.innerHTML=hero+`<div class="gatebody"><div class="pintitle">${PIN_VIEWS[v]}</div>
  <div class="pindots" aria-label="${AUTH.entry.length} of 4 digits entered">${[0,1,2,3].map(i=>`<i class="${i<AUTH.entry.length?'on':''}"></i>`).join('')}</div>${msg}
  <div class="pinpad">${keys}</div>${link}</div>`;
}
function securityCard(){
  if(!AUTH.user)return '';
  const fid=!!lsGet(FID_LS),can=!!window.PublicKeyCredential;
  return `<div class="card stack"><h3 class="h3">Sign-in and security</h3><div class="cap">Signed in as ${esc(AUTH.user.email||'')}</div>
  <button class="row between" style="width:100%;min-height:56px;text-align:left" data-ga="fid" role="switch" aria-checked="${fid}"><div><div class="h3">Unlock with Face ID</div><div class="cap">${can?'Opens Roady with your face instead of the PIN screen. The PIN still works as a backup.':'Not available in this browser.'}</div></div><span class="toggle ${fid?'on':''}"></span></button>
  <div><div class="h3" style="margin-bottom:8px">Ask for Face ID or PIN</div><div class="seg relockseg">${RELOCK_OPTS.map(([ms,l])=>`<button class="${relockMs()===ms?'on':''}" data-ga="relock" data-v="${ms}">${l}</button>`).join('')}</div><div class="cap" style="margin-top:6px">Your phone’s own lock still protects Roady in between. Signing out always asks for your password.</div></div>
  <button class="btn secondary block" data-ga="chpin">Change PIN</button>
  <button class="btn secondary block" data-ga="chpw">Change password</button>
  <button class="btn secondary block" data-ga="lock">Lock Roady now</button>
  <button class="btn danger block" data-ga="signout">Sign out</button></div>`;
}
document.addEventListener('click',e=>{
  const k=e.target.closest('[data-gk]');if(k){pinKey(k.dataset.gk).catch(gateFail);return}
  const a=e.target.closest('[data-ga]');if(!a)return;
  switch(a.dataset.ga){
  case'face':faceUnlock(false);break;
  case'forgot':{
    const em=String(($('#gate input[name=email]')||{}).value||AUTH.email||'').trim();
    if(!em){AUTH.msg='Type your email first, then tap Forgot password.';paintGate();break}
    AUTH.email=em;AUTH.msg='Sending reset email…';paintGate();
    sbClient.auth.resetPasswordForEmail(em,{redirectTo:location.origin+'/'})
      .then(({error})=>{AUTH.msg=error?'Couldn’t send the email: '+error.message:'Check your email for a reset link. It opens Roady.';paintGate()})
      .catch(e=>{AUTH.msg='Couldn’t send the email: '+errText(e);paintGate()});
    break}
  case'cancelnewpw':AUTH.recovering=false;gate('signin');break;
  case'usepw':signOut('');break;
  case'cancelpin':unlock();break;
  case'fid':if(lsGet(FID_LS)){lsSet(FID_LS,'');toast('Face ID is off.');render()}else faceEnroll();break;
  case'chpin':AUTH.changing=true;gate('oldpin');break;
  case'lock':lsSet(UNLOCKED_LS,'');lockScreen();break;
  case'relock':lsSet(RELOCK_LS,a.dataset.v);render();break;
  case'signout':signOut('');break;
  case'chpw':sheet(`<h2 class="h2">Change password</h2><form class="stack" data-form="chpw" style="margin-top:12px"><input class="input" name="pw" type="password" autocomplete="new-password" minlength="8" placeholder="New password (8+ characters)" aria-label="New password" required><input class="input" name="pw2" type="password" autocomplete="new-password" minlength="8" placeholder="Type it again" aria-label="Confirm new password" required><button class="btn primary block">Save password</button></form>`);break;
  }
});
window.addEventListener('submit',async e=>{
  const sf=e.target.closest('[data-form="catsearch"],[data-form="estatecity"]');
  if(sf){e.preventDefault();e.stopPropagation();const q=String(new FormData(sf).get('q')||'').trim();if(!q)return;
    if(sf.dataset.form==='estatecity'){addMsg('u','Estate sales near '+q);estateSales(q);return}
    const cat=sf.dataset.cat,c=openCard('catpick');if(c)c.done=true;addMsg('u',q);logSearch(q);
    placesSearch(cat==='food'&&!/restaurant|food|diner|grill|bar|cafe|bakery|pizza|steak|sushi|bbq|taco|burger/i.test(q)?q+' restaurant':q,false,q,'',cat==='food'&&CATMODE==='best');return}
  const f=e.target.closest('[data-form="signin"],[data-form="chpw"],[data-form="newpw"]');if(!f)return;
  e.preventDefault();e.stopPropagation();
  const fd=Object.fromEntries(new FormData(f).entries()),kind=f.dataset.form;
  if(kind==='signin'){doSignIn(String(fd.email||'').trim(),String(fd.password||''));return}
  const fail=m=>{if(kind==='newpw'){AUTH.msg=m;paintGate()}else toast(m)};
  if(fd.pw!==fd.pw2){fail('Those passwords didn’t match.');return}
  if(kind==='newpw'){AUTH.msg='Saving…';paintGate()}
  try{
    const{error}=await sbClient.auth.updateUser({password:fd.pw});
    if(error){fail('Couldn’t save the password: '+error.message);return}
  }catch(err){fail('Couldn’t save the password: '+errText(err));return}
  if(kind==='chpw'){closeSheet();toast('Password changed.');return}
  AUTH.recovering=false;toast('Password saved.');
  const{data}=await sbClient.auth.getSession();
  if(data&&data.session)afterSignIn(data.session,true).catch(e=>gate('signin','Couldn’t finish signing in: '+errText(e)));else gate('signin','Password saved. Sign in with it now.');
},true);
document.addEventListener('keydown',e=>{
  if(!PIN_VIEWS[AUTH.view]||e.target.matches('input'))return;
  if(/^[0-9]$/.test(e.key))pinKey(e.key).catch(gateFail);else if(e.key==='Backspace')pinKey('del').catch(gateFail);
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenAt=Date.now();return}
  if(AUTH.user&&!AUTH.view&&AUTH.pinHash&&hiddenAt&&needsLock(Date.now()-hiddenAt))lockScreen();
});

/* ---- weather panel: next 24 hours and 7-day highs/lows (Open-Meteo, free, no key) ---- */
const wxEmoji=(c,day=1)=>c===0?(day?'☀️':'🌙'):c<=2?(day?'⛅':'☁️'):c===3?'☁️':c<=48?'🌫️':c<=67?'🌧️':c<=77?'🌨️':c<=82?'🌦️':'⛈️';
const hrLabel=(s,i)=>i===0?'Now':new Date(s).toLocaleTimeString('en-US',{hour:'numeric'});
const dayLabel=(s,i)=>{if(i===0)return 'Today';const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-US',{weekday:'short'})};
function weatherSheet(w=WX){
  const h=w.hourly,d=w.daily,other=w!==WX;
  const hi=d?Math.round(d.temperature_2m_max[0]):null,lo=d?Math.round(d.temperature_2m_min[0]):null;
  const hours=h?h.time.map((s,i)=>{const p=h.precipitation_probability?h.precipitation_probability[i]:0;
    const now=i===0;return `<div class="wxh"><span class="wxht">${hrLabel(s,i)}</span><span class="wxhe">${now?wxEmoji(w.code??0,w.day??1):wxEmoji(h.weather_code[i],h.is_day[i])}</span>${p>=20?`<span class="wxhp">${p}%</span>`:'<span class="wxhp"></span>'}<b>${now?w.t:Math.round(h.temperature_2m[i])}°</b></div>`}).join(''):'';
  let days='';
  if(d){
    const mn=Math.min(...d.temperature_2m_min),mx=Math.max(...d.temperature_2m_max),span=Math.max(1,mx-mn);
    days=d.time.map((s,i)=>{const l=d.temperature_2m_min[i],x=d.temperature_2m_max[i],p=d.precipitation_probability_max?d.precipitation_probability_max[i]:0;
      return `<div class="wxd"><span class="wxdn">${dayLabel(s,i)}</span><span class="wxde">${wxEmoji(d.weather_code[i],1)}</span><span class="wxdp">${p>=20?p+'%':''}</span><span class="wxdl">${Math.round(l)}°</span><span class="wxbarr"><i style="left:${(l-mn)/span*100}%;width:${Math.max(6,(x-l)/span*100)}%"></i></span><span class="wxdh">${Math.round(x)}°</span></div>`}).join('');
  }
  const mins=Math.round((Date.now()-(w.at||Date.now()))/6e4);
  sheet(`<div class="wxsheet${other?' wxother':''}"><div class="wxnow"><span class="wxbig">${wxEmoji(w.code??0,w.day??1)}</span><div class="grow"><div class="wxtemp">${w.t}°</div><div class="h3">${esc(w.desc)}</div><div class="cap">${esc(w.city)}${hi!=null?` · H ${hi}° L ${lo}°`:''}</div></div></div>
  ${hours?`<div class="wxsec">Next 24 hours</div><div class="wxhours">${hours}</div>`:''}
  ${days?`<div class="wxsec">7-day forecast</div><div class="wxdays">${days}</div>`:''}
  <div class="cap" style="text-align:center;margin-top:10px">${mins<1?'Updated just now':`Updated ${mins} min ago`} · Open-Meteo${w.exact?'':' · approximate location'}</div></div>`);
}
/* keep the weather current while Roady stays open */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!WX||Date.now()-(WX.at||0)>10*6e4))loadWx(false)});
setInterval(()=>{if(!document.hidden)loadWx(false)},15*6e4);

/* "show me the weather" (here) or "weather in Northfield, Ohio" (anywhere) -> forecast panel + a spoken summary */
const wxSay=(w,where)=>{const d=w.daily;return `It’s ${w.t} degrees and ${w.desc.toLowerCase()} ${where}.${d?` High of ${Math.round(d.temperature_2m_max[0])}, low of ${Math.round(d.temperature_2m_min[0])}.`:''}`};
async function showWeather(place,reply){
  place=String(place||'').trim();
  if(!place){
    if(!WX||!WX.daily||Date.now()-(WX.at||0)>10*6e4)await loadWx(false);
    if(!WX){addMsg('a','I couldn’t get the weather right now. Try again in a minute.');say('I couldn’t get the weather right now.');render();return}
    say(wxSay(WX,WX.exact?'here':'in '+WX.city));weatherSheet();return;
  }
  const busy=addMsg('a','',[]);busy.busy=true;render();
  const done=()=>{const i=convo.indexOf(busy);if(i>=0)convo.splice(i,1)};
  try{
    const g=(await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=jsonv2&limit=1&addressdetails=1`).then(r=>r.json()))[0];
    if(!g){done();addMsg('a',`I couldn’t find “${place}”. Try the town and state, like Northfield, Ohio.`);say('I couldn’t find that town.');render();return}
    const a=g.address||{},town=a.city||a.town||a.village||a.hamlet||a.municipality||a.county||String(g.display_name||place).split(',')[0];
    const region=a.state||a.country||'';
    const w=await fetch(wxUrl(+g.lat,+g.lon)).then(r=>r.json());
    done();
    const pack=wxPack(w,+g.lat,+g.lon,region?`${town}, ${region}`:town,true);
    addMsg('a',reply||`Here’s the weather in ${pack.city}.`);
    say(wxSay(pack,'in '+town));weatherSheet(pack);
  }catch(e){done();addMsg('a','I couldn’t get that forecast right now. Try again in a minute.');say('I couldn’t get that forecast.');render()}
}

/* ---- where saved places are, so Roady doesn't offer Cleveland favorites while you're in Livonia ---- */
function favMiles(x){const at=LASTPOS||(WX?{lat:WX.lat,lng:WX.lng}:null);return at&&x.lat!=null?Math.round(miles(at,{lat:x.lat,lng:x.lng})):null}
let favGeoBusy=false;
async function locateFavs(){
  if(favGeoBusy)return;favGeoBusy=true;let changed=false;
  for(const x of S.favs){
    if(x.lat!=null||x.geoTried)continue;
    const q=x.addr||(/,/.test(x.area||'')?`${x.name}, ${x.area}`:'');
    x.geoTried=true;if(!q)continue;
    try{const g=(await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=1`).then(r=>r.json()))[0];
      if(!g&&!x.addr&&x.area){const g2=(await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(x.area)}&format=jsonv2&limit=1`).then(r=>r.json()))[0];if(g2){x.lat=+g2.lat;x.lng=+g2.lon;changed=true}}
      else if(g){x.lat=+g.lat;x.lng=+g.lon;changed=true}}catch(e){}
    await new Promise(r=>setTimeout(r,1100));
  }
  favGeoBusy=false;if(changed)save();
}
const catEmoji=c=>{c=String(c||'').toLowerCase();return /pizza/.test(c)?'🍕':/coffee|cafe|café/.test(c)?'☕':/ice cream|dessert/.test(c)?'🍦':/bar|pub/.test(c)?'🍺':/restaurant|grill|diner|food|steak|sushi|bbq|kitchen|bistro|eatery|taco|burger|bakery|breakfast/.test(c)?'🍽️':/gas/.test(c)?'⛽':/store|shop|market|grocery|mall/.test(c)?'🛒':/hotel|inn|motel/.test(c)?'🏨':'📍'};
function guessFolder(cat,name){
  const s=(String(cat||'')+' '+String(name||'')).toLowerCase(),f=n=>(S.folders.find(x=>new RegExp(n,'i').test(x.name))||{}).id||'';
  if(/coffee|cafe|café/.test(s))return f('coffee');
  if(/restaurant|pizza|grill|diner|food|steak|sushi|bbq|kitchen|bistro|eatery|taco|burger|bakery|breakfast|bar\b|pub/.test(s))return f('restaurant|food|eat');
  if(/store|shop|market|grocery|mall|costco|target|walmart/.test(s))return f('errand|shop');
  return '';
}
/* if Claude can't be reached, say so once instead of quietly getting dumber */
let aiWarned=false;
function aiTrouble(why){
  if(aiWarned)return;aiWarned=true;
  toast(why===401?'Roady’s AI needs you signed in again. Using basic mode.':why==='offline'?'No connection to Roady’s AI. Using basic mode.':`Roady’s AI isn’t responding (${why}). Using basic mode.`);
}

/* ---- Restaurants and Shopping pickers ---- */
let CATMODE=(()=>{try{return localStorage.getItem('roady.catmode')||'near'}catch(e){return 'near'}})();
const CATS={
  food:[['All restaurants','restaurants'],['Italian','Italian restaurant'],['Fast food','fast food'],['Mexican','Mexican restaurant'],['Asian','Asian restaurant'],['American','American restaurant'],['Breakfast','breakfast restaurant'],['Seafood','seafood restaurant'],['Steakhouse','steakhouse'],['BBQ','BBQ restaurant']],
  shop:[['All shopping','shopping'],['Estate sales','__estate'],['Antiques','antique store'],['Outlets','outlet mall'],['Small-town Main Street','historic downtown shopping district'],['Thrift & resale','thrift store'],['Malls','shopping mall'],['Home & furniture','furniture store']],
  dog:[['🐕 Dog Parks','dog park'],['🌳 Parks','park'],['🏫 Schools','school athletic field']]
};

/* ---- leisure drive: find scenic spots within a chosen drive radius ---- */
const LD_RADIUS={30:12000,60:24000,90:40000};
async function leisureDrive(mins){
  if(!ASKOPEN&&cur().s!=='chat')openAsk();
  const c=openCard('ldpick');if(c)c.done=true;
  addMsg('u',`${mins}-minute leisure drive`);
  const busy=addMsg('a','',[]);busy.busy=true;render();
  const pos=await getPos()||(WX?{lat:WX.lat,lng:WX.lng}:null);
  if(!pos||!GAPI_KEY){
    convo.splice(convo.indexOf(busy),1);
    addMsg('a','I need your location to plan a leisure drive. Allow location, then try again.');render();return;
  }
  const radius=LD_RADIUS[mins]||LD_RADIUS[60];
  const flds='places.id,places.displayName,places.shortFormattedAddress,places.rating,places.userRatingCount,places.location,places.primaryTypeDisplayName';
  let all=[];
  for(const q of['scenic park nature arboretum garden waterfront lake preserve','historic downtown charming boutique shopping small town']){
    try{
      const r=await fetch('https://places.googleapis.com/v1/places:searchText',{method:'POST',
        headers:{'Content-Type':'application/json','X-Goog-Api-Key':GAPI_KEY,'X-Goog-FieldMask':flds},
        body:JSON.stringify({textQuery:q,maxResultCount:10,locationBias:{circle:{center:{latitude:pos.lat,longitude:pos.lng},radius}}})});
      const d=await r.json();if(d.places)all.push(...d.places);
    }catch(e){}
  }
  /* dedupe by name, filter to radius, bayesian sort, top 4 */
  const seen=new Set();
  all=all.filter(p=>{
    const n=(p.displayName&&p.displayName.text)||'';
    if(seen.has(n))return false;seen.add(n);
    return p.location&&miles(pos,{lat:p.location.latitude,lng:p.location.longitude})<=(radius/1609.34)&&(p.rating||0)>=3.8&&(p.userRatingCount||0)>=10;
  });
  all.sort((a,b)=>{const sc=p=>((p.rating||0)*(p.userRatingCount||0)+4*50)/((p.userRatingCount||0)+50);return sc(b)-sc(a)});
  all=all.slice(0,4);
  convo.splice(convo.indexOf(busy),1);
  if(!all.length){addMsg('a',`No scenic spots found within a ${mins}-minute drive. Try 60 or 90 minutes.`);render();return}
  const spots=all.map(p=>({
    name:(p.displayName&&p.displayName.text)||'',
    addr:p.shortFormattedAddress||'',
    lat:p.location&&p.location.latitude,
    lng:p.location&&p.location.longitude,
    rating:p.rating||0,
    reviews:p.userRatingCount||0,
    type:(p.primaryTypeDisplayName&&p.primaryTypeDisplayName.text)||''
  }));
  const reply=`Here are ${spots.length} scenic ${spots.length===1?'stop':'stops'} for a ${mins}-minute loop near you.`;
  addMsg('a',reply,[{k:'ldroute',spots,mins}]);say(reply);render();
}

/* ---- estate sales: EstateSales.NET has no public feed and doesn't allow collecting its listings,
   so Roady opens its page for your ZIP (about 30 miles) or for a city you name ---- */
async function estateWhere(q){
  let g=null;
  if(!q){
    const at=await getPos()||(WX?{lat:WX.lat,lng:WX.lng}:null);if(!at)return null;
    g=await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${at.lat.toFixed(5)}&lon=${at.lng.toFixed(5)}&format=jsonv2&zoom=18&addressdetails=1`).then(r=>r.json());
  }else{
    g=(await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&countrycodes=us&format=jsonv2&limit=1&addressdetails=1`).then(r=>r.json()))[0];
    /* a town search usually has no ZIP; look one up at the town's center so EstateSales.NET shows ~30 miles around it, not the whole metro */
    if(g&&g.address&&!/^\d{5}/.test(g.address.postcode||'')){
      const r=await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${(+g.lat).toFixed(5)}&lon=${(+g.lon).toFixed(5)}&format=jsonv2&zoom=18&addressdetails=1`).then(x=>x.json()).catch(()=>null);
      if(r&&r.address&&/^\d{5}/.test(r.address.postcode||''))g.address.postcode=r.address.postcode;
    }
  }
  const a=(g&&g.address)||{},st=String(a['ISO3166-2-lvl4']||'').replace(/^US-/,''),city=a.city||a.town||a.village||a.hamlet||a.municipality||'';
  if(!/^[A-Z]{2}$/.test(st)||!city)return null;
  const zip=/^\d{5}/.test(a.postcode||'')?a.postcode.slice(0,5):'';
  return{label:`${city}, ${st}${zip?' '+zip:''}`,zip,url:`https://www.estatesales.net/${st}/${encodeURIComponent(city.trim().replace(/\s+/g,'-'))}${zip?'/'+zip:''}`};
}
async function estateSales(place){
  place=String(place||'').trim();
  if(!ASKOPEN&&cur().s!=='chat')openAsk();
  const busy=addMsg('a','',[]);busy.busy=true;render();
  let w=null;try{w=await estateWhere(place)}catch(e){}
  const i=convo.indexOf(busy);if(i>=0)convo.splice(i,1);
  if(!w){const m=place?`I couldn’t find “${place}”. Try a city and state, like Novi, MI, or a ZIP.`:'I need your location for nearby estate sales. Type a city or ZIP instead.';addMsg('a',m,[{k:'estate',w:null}]);say(m);render();return}
  addMsg('a',`Here are estate sales around ${w.label}.`,[{k:'estate',w}]);say(`Here are estate sales around ${w.label.split(',')[0]}.`);render();
}
