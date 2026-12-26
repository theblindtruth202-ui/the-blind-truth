/* TBT Viral: mandatory inline players, with an optional recovery link to the verified original. */
(function(root){
"use strict";
const CATEGORIES=["Street & Culture","Celebrity Drama","Sports","Caught on Camera","Real or Fake?"];
const STATUSES={VERIFIED:"confirmed",REPORTED:"confirmed",DEVELOPING:"alleged",UNCONFIRMED:"alleged",ALLEGED:"alleged",DISPUTED:"disputed",MISLEADING:"disputed",FALSE:"disputed"};
const DAY=86400000;
function day(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const t=Date.parse(s+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t/DAY:NaN}
function today(now=new Date()){const p=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);const get=k=>p.find(a=>a.type===k).value;return get("year")+"-"+get("month")+"-"+get("day")}
function fresh(c,date){const age=day(date)-day(c.date);const clipAge=day(date)-day(c.published);return age>=0&&age<=14&&clipAge>=0&&clipAge<=14}
function urlOK(value){try{const u=new URL(value);return u.protocol==="https:"&&u.hostname.includes(".")&&!u.username&&!u.password}catch{return false}}
// Never accept raw HTML, arbitrary iframe URLs or downloaded third-party media.
function player(v){
 if(!v||typeof v.id!=="string"||typeof v.url!=="string")return null;
 if(v.provider==="youtube"&&/^[A-Za-z0-9_-]{11}$/.test(v.id)&&v.url==="https://www.youtube.com/watch?v="+v.id)
  return {src:"https://www.youtube-nocookie.com/embed/"+v.id+"?rel=0&playsinline=1",className:"youtube"};
 if(v.provider==="tiktok"&&/^\d{16,22}$/.test(v.id)&&/^https:\/\/www\.tiktok\.com\/@[A-Za-z0-9_.]+\/video\/\d{16,22}$/.test(v.url)&&v.url.endsWith("/"+v.id))
  return {src:"https://www.tiktok.com/player/v1/"+v.id+"?autoplay=0&controls=1&description=0&music_info=0",className:"portrait"};
 if(v.provider==="instagram"&&/^[A-Za-z0-9_-]{5,30}$/.test(v.id)&&(v.url==="https://www.instagram.com/reel/"+v.id+"/"||v.url==="https://www.instagram.com/p/"+v.id+"/"))
  return {src:v.url+"embed/",className:"instagram"};
 return null;
}
function validate(feed){
 const errors=[],ids=new Set(),urls=new Set(),embeds=new Set();const str=v=>typeof v==="string"&&!!v.trim();
 if(!feed||feed.schemaVersion!==2||!Number.isFinite(day(feed.updated))||!Array.isArray(feed.clips)||feed.clips.length>60)return ["Invalid viral feed"];
 for(const c of feed.clips){
 if(!c||typeof c!=="object"){errors.push("Invalid clip");continue}
 if(!/^[a-z][a-z0-9-]{1,63}$/.test(c.id||"")||ids.has(c.id))errors.push("Invalid or duplicate ID: "+c.id);ids.add(c.id);
 if(!fresh(c,feed.updated)||day(c.published)>day(c.date))errors.push("Invalid or expired clip date: "+c.id);
 if(!CATEGORIES.includes(c.category)||!Object.hasOwn(STATUSES,c.status))errors.push("Invalid category or status: "+c.id);
 for(const k of ["title","summary","verdict","attention"])if(!str(c[k]))errors.push("Missing "+k+": "+c.id);
 if(!c.video||!str(c.video.name)||!urlOK(c.video.url)||urls.has(c.video.url))errors.push("Invalid or duplicate video: "+c.id);
 else {
  urls.add(c.video.url);const p=player(c.video);const key=c.video.provider+":"+c.video.id;
  if(!p||embeds.has(key))errors.push("Missing, invalid or duplicate playable embed: "+c.id);
  embeds.add(key);
 }
 if(!Array.isArray(c.sources)||!c.sources.length||c.sources.some(s=>!s||!str(s.name)||!urlOK(s.url)))errors.push("Missing or unsafe source: "+c.id);
 }
 if(feed.featured!==undefined&&(!str(feed.featured)||!ids.has(feed.featured)))errors.push("Featured video must refer to a current clip ID");
 return errors;
}
function elem(doc,tag,cls,txt){const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function makeMedia(doc,c,eager=false){
 const p=player(c.video);
 const media=elem(doc,"div","viral-media "+p.className);
 const frame=elem(doc,"iframe");frame.title="Video: "+c.title;frame.src=p.src;
 frame.loading=eager?"eager":"lazy";frame.allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";
 media.append(frame);
 // Keep the original on-page player as the primary experience. Never substitute a link-only card.
 // Cross-origin iframe errors cannot be detected reliably, so provide an explicit, collapsed recovery control.
 const help=elem(doc,"details","viral-help");
 const summary=elem(doc,"summary","","Trouble playing this video?");
 summary.setAttribute("aria-label","Trouble playing this video? "+c.title);
 const note=elem(doc,"p","","Reload the embedded player first. If it still will not play, you can choose to open the original video in a new tab.");
 const retry=elem(doc,"button","viral-retry","Reload embedded player");retry.type="button";
 retry.setAttribute("aria-label","Reload embedded player: "+c.title);
 retry.addEventListener("click",()=>{frame.loading="eager";frame.src=p.src;});
 const provider={youtube:"YouTube",tiktok:"TikTok",instagram:"Instagram"}[c.video.provider];
 const watch=elem(doc,"a","viral-watch","Open original on "+provider+" (new tab)");
 watch.href=c.video.url;watch.target="_blank";watch.rel="noopener noreferrer";
 watch.setAttribute("aria-label","Open original on "+provider+" (new tab): "+c.title);
 help.append(summary,note,retry,watch);
 return [media,help];
}
function card(doc,c){
 const a=elem(doc,"article","story-card viral-card");a.dataset.clipId=c.id;
 const head=elem(doc,"div","category",c.category);const status=elem(doc,"span","status "+STATUSES[c.status],c.status);
 const time=elem(doc,"time","story-date","CLIP / FIRST COVERAGE: "+c.published+" • REVIEW: "+c.date);time.dateTime=c.date;
 a.append(head,status,time,elem(doc,"h3","",c.title));
 a.append(...makeMedia(doc,c));
 a.append(elem(doc,"p","",c.summary),elem(doc,"p","viral-context",c.status+": "+c.verdict),elem(doc,"p","story-date",c.attention));
 a.append(elem(doc,"p","viral-credit","Video: "+c.video.name+" • Sources: "+c.sources.map(s=>s.name).join(" · ")));return a;
}
function renderFeatured(doc,feed,active){
 const slot=doc.getElementById("featured-video");if(!slot)return;
 const c=active.find(x=>x.id===feed.featured)||active[0];
 slot.hidden=!c;slot.replaceChildren();
 if(!c)return;
 slot.append(elem(doc,"div","main-label","FEATURED VIDEO"),elem(doc,"span","status "+STATUSES[c.status],c.status),
 elem(doc,"time","story-date","PUBLISHED "+c.published+" • "+c.category.toUpperCase()),
 elem(doc,"h2","",c.title),...makeMedia(doc,c,true),elem(doc,"p","",c.summary),
 elem(doc,"p","viral-context",c.status+": "+c.verdict),
 elem(doc,"p","viral-credit","Video: "+c.video.name+" • Sources: "+c.sources.map(s=>s.name).join(" · ")));
}
function render(doc,feed,date=today()){
 const err=validate(feed);if(err.length||day(feed.updated)>day(date))throw Error(err.join("; ")||"Future feed");
 const grid=doc.getElementById("viral-grid"),filters=doc.getElementById("viral-filters"),label=doc.getElementById("viral-date");
 const active=feed.clips.filter(c=>fresh(c,date)).sort((a,b)=>b.date.localeCompare(a.date));
 renderFeatured(doc,feed,active);
 let selected="All";
 const buttons=["All",...CATEGORIES].map(c=>{const b=elem(doc,"button","viral-filter",c);b.type="button";b.addEventListener("click",()=>{selected=c;draw()});return b});
 function draw(){buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(["All",...CATEGORIES][i]===selected)));const shown=active.filter(c=>selected==="All"||c.category===selected);grid.replaceChildren(...(shown.length?shown.map(c=>card(doc,c)):[elem(doc,"p","edition-placeholder","No current clips in this category. Check back for new videos.")]))}
 filters.replaceChildren(...buttons);label.textContent="UPDATED "+feed.updated+" • CHECKED HOURLY";draw();return active.length;
}
async function start(doc=root.document,fetcher=root.fetch){try{const res=await fetcher("viral.json",{cache:"no-store"});if(!res.ok)throw Error("Viral feed HTTP "+res.status);return render(doc,await res.json())}catch(e){doc.getElementById("viral-date").textContent="VIRAL FEED TEMPORARILY UNAVAILABLE";doc.getElementById("viral-grid").replaceChildren(elem(doc,"p","edition-placeholder","Videos could not load. Other news sections remain available."));return null}}
const api={CATEGORIES,STATUSES,day,today,fresh,player,validate,render,start};if(typeof module==="object"&&module.exports)module.exports=api;if(root.document&&root.document.getElementById("viral-grid"))start();
})(typeof globalThis!=="undefined"?globalThis:this);
