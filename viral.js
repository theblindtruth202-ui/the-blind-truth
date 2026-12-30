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
function clipDetails(doc,c){
 const a=elem(doc,"article","viral-now");a.dataset.clipId=c.id;
 a.append(...makeMedia(doc,c,true));
 const meta=elem(doc,"div","viral-now-meta");
 const time=elem(doc,"time","story-date",c.published+" • "+c.category);time.dateTime=c.published;
 meta.append(elem(doc,"span","status "+STATUSES[c.status],c.status),time);
 const title=elem(doc,"h3","viral-now-title",c.title);title.tabIndex=-1;
 a.append(meta,title,elem(doc,"p","",c.summary),elem(doc,"p","viral-context",c.status+": "+c.verdict),elem(doc,"p","story-date",c.attention));
 a.append(elem(doc,"p","viral-credit","Video: "+c.video.name+" • Sources: "+c.sources.map(s=>s.name).join(" · ")));
 return a;
}
function queueItem(doc,c,isCurrent,onSelect){
 const item=elem(doc,"button","viral-queue-item");item.type="button";item.dataset.clipId=c.id;
 item.setAttribute("aria-current",String(isCurrent));
 item.setAttribute("aria-label",(isCurrent?"Currently selected: ":"Select video: ")+c.title);
 const thumb=elem(doc,"span","viral-thumb");thumb.setAttribute("aria-hidden","true");
 if(c.video.provider==="youtube"){
  const img=elem(doc,"img");img.alt="";img.loading="lazy";img.src="https://i.ytimg.com/vi/"+c.video.id+"/mqdefault.jpg";img.referrerPolicy="no-referrer";
  img.addEventListener("error",()=>{img.hidden=true});thumb.append(img);
 }
 thumb.append(elem(doc,"span","viral-thumb-play","▶"));
 const info=elem(doc,"span","viral-queue-info");
 info.append(elem(doc,"strong","",c.title),elem(doc,"span","viral-queue-meta",c.category+" • "+c.published),elem(doc,"span","viral-queue-status",c.status+(isCurrent?" · SELECTED":"")));
 item.append(thumb,info);item.addEventListener("click",()=>onSelect(c.id));return item;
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
 let selected="All", query="", current=active.find(c=>c.id===feed.featured)?.id||active[0]?.id;
 const folders=elem(doc,"div","viral-folder-grid");
 const categories=["All",...CATEGORIES];
 const buttons=categories.map(category=>{
  const count=active.filter(c=>category==="All"||c.category===category).length;
  const b=elem(doc,"button","viral-filter");b.type="button";
  const icon=elem(doc,"span","viral-folder-icon",category==="All"?"▤":"▰");icon.setAttribute("aria-hidden","true");
  b.append(icon,elem(doc,"span","viral-folder-name",category==="All"?"All videos":category),elem(doc,"span","viral-folder-count",count+" "+(count===1?"video":"videos")));
  b.addEventListener("click",()=>{selected=category;draw()});return b;
 });
 folders.append(...buttons);
 const folderHead=elem(doc,"h3","viral-subhead","Video playlists");
 const search=elem(doc,"input","viral-search");search.type="search";search.placeholder="Search videos";search.id="viral-search";
 const searchLabel=elem(doc,"label","viral-search-label","Search videos");searchLabel.setAttribute("for","viral-search");
 const searchWrap=elem(doc,"div","viral-search-wrap");searchWrap.append(searchLabel,search);
 const playerPanel=elem(doc,"div","viral-player-panel");
 const queuePanel=elem(doc,"section","viral-queue-panel");queuePanel.setAttribute("aria-labelledby","viral-queue-heading");
 const queueHeading=elem(doc,"h3","viral-subhead","Up next");queueHeading.id="viral-queue-heading";
 const countLabel=elem(doc,"p","viral-queue-count");countLabel.setAttribute("aria-live","polite");
 const queue=elem(doc,"div","viral-queue-list");
 queuePanel.append(queueHeading,countLabel,queue);
 const layout=elem(doc,"div","viral-hub");layout.append(playerPanel,queuePanel);
 const announcement=elem(doc,"p","viral-sr-only");announcement.setAttribute("role","status");announcement.setAttribute("aria-live","polite");
 grid.replaceChildren(layout,announcement);
 filters.replaceChildren(folderHead,folders,searchWrap);
 search.addEventListener("input",()=>{query=search.value.trim().toLowerCase();draw()});
 label.textContent="UPDATED "+feed.updated+" • CHECKED HOURLY";
 function visible(){return active.filter(c=>(selected==="All"||c.category===selected)&&(!query||[c.title,c.category,c.video.name,c.summary,c.status].join(" ").toLowerCase().includes(query)))}
 let renderedId=null;
 function select(id){current=id;draw(true)}
 function draw(focusTitle=false){
  buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(categories[i]===selected)));
  const shown=visible();
  if(!shown.some(c=>c.id===current))current=shown[0]?.id;
  const index=shown.findIndex(c=>c.id===current);
  const clip=shown[index];
  countLabel.textContent=(selected==="All"?"All videos":selected)+" · "+shown.length+" "+(shown.length===1?"video":"videos");
  queue.replaceChildren(...shown.map(c=>queueItem(doc,c,c.id===current,select)));
  if(!shown.length)queue.append(elem(doc,"p","edition-placeholder","No videos match this playlist or search."));
  if(!clip){
   playerPanel.replaceChildren(elem(doc,"p","edition-placeholder","No current videos to play."));renderedId=null;return;
  }
  if(renderedId!==clip.id){
   const details=clipDetails(doc,clip);playerPanel.replaceChildren(details);
   announcement.textContent="Selected video: "+clip.title;renderedId=clip.id;
  }
  // Keep the current iframe loaded when filtering without changing the selection.
  const details=playerPanel.firstElementChild;
  if(details){
   let controls=details.querySelector(".viral-nav-controls");
   if(!controls){controls=elem(doc,"div","viral-nav-controls");details.append(controls)}
   const previous=elem(doc,"button","viral-nav-button","‹ Previous video");previous.type="button";previous.disabled=index<=0;
   const next=elem(doc,"button","viral-nav-button","Next video ›");next.type="button";next.disabled=index>=shown.length-1;
   previous.addEventListener("click",()=>{if(index>0)select(shown[index-1].id)});
   next.addEventListener("click",()=>{if(index<shown.length-1)select(shown[index+1].id)});
   controls.replaceChildren(previous,elem(doc,"span","viral-nav-position",(index+1)+" of "+shown.length),next);
   if(focusTitle){details.querySelector(".viral-now-title")?.focus({preventScroll:true});playerPanel.scrollIntoView?.({block:"start",behavior:"auto"})}
  }
 }
 draw();return active.length;
}
async function start(doc=root.document,fetcher=root.fetch){try{const res=await fetcher("viral.json",{cache:"no-store"});if(!res.ok)throw Error("Viral feed HTTP "+res.status);return render(doc,await res.json())}catch(e){doc.getElementById("viral-date").textContent="VIRAL FEED TEMPORARILY UNAVAILABLE";doc.getElementById("viral-grid").replaceChildren(elem(doc,"p","edition-placeholder","Videos could not load. Other news sections remain available."));return null}}
const api={CATEGORIES,STATUSES,day,today,fresh,player,validate,render,start};if(typeof module==="object"&&module.exports)module.exports=api;if(root.document&&root.document.getElementById("viral-grid"))start();
})(typeof globalThis!=="undefined"?globalThis:this);
