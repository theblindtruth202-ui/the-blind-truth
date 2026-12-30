/* The Blind Truth: permanent weekly edition renderer. Data is in edition.json. */
(function (root) {
  "use strict";
  const SECTIONS = ["breaking", "trending", "sports", "hiphop", "gossip", "entertainment", "gaming", "claims", "factchecks"];
  const STATUS = {
    VERIFIED: "confirmed", REPORTED: "confirmed", DEVELOPING: "alleged",
    ALLEGED: "alleged", UNCONFIRMED: "alleged", FALSE: "disputed",
    MISLEADING: "disputed", DISPUTED: "disputed", ESTIMATE: "alleged"
  };
  const RESERVED = new Set(["nineeleven", "diddycase", "jordan", "kirk", ...SECTIONS, "top", "newsletter", "investigations"]);
  const DAY = 86400000;
  const MAX_AGE = 14;
  function dayNumber(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
    const parsed = Date.parse(date + "T00:00:00Z");
    return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0,10) === date ? parsed / DAY : NaN;
  }
  function newsroomDate(now = new Date()) {
    const p = new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York", year:"numeric", month:"2-digit", day:"2-digit"}).formatToParts(now);
    const get = t => p.find(x => x.type === t).value;
    return get("year")+"-"+get("month")+"-"+get("day");
  }
  function displayDate(date, year = false) {
    return new Intl.DateTimeFormat("en-US", {timeZone:"UTC", month:"long", day:"numeric", ...(year ? {year:"numeric"} : {})}).format(new Date(date+"T00:00:00Z")).toUpperCase();
  }
  function isActive(a, date) {
    const age = dayNumber(date) - dayNumber(a.date);
    return Number.isFinite(age) && age >= 0 && age <= MAX_AGE;
  }
  // Explicit marker cross-lists off-court sports news while remaining compatible with older cached renderers.
  function inSection(a,s) {return a.sections.includes(s)||(s==="sports"&&a.sportsType==="news");}
  function sectionCount(a){return a.sections.length+(a.sportsType==="news"&&!a.sections.includes("sports")?1:0);}
  function validateEdition(e) {
    const errors = [];
    const fail = msg => errors.push(msg);
    const str = v => typeof v === "string" && v.trim().length > 0;
    if (!e || e.schemaVersion !== 1 || !Number.isFinite(dayNumber(e.editionDate)) || !Array.isArray(e.articles)) {
      return ["Invalid edition schema, editionDate or articles"];
    }
    if (!e.articles.length || e.articles.length > 100) fail("Edition must contain 1–100 articles");
    const ids = new Set();
    const coverage = Object.fromEntries(SECTIONS.map(s => [s,0]));
    for (const a of e.articles) {
      if (!a || typeof a !== "object") {fail("Invalid article");continue;}
      const label = String(a.id);
      if (!str(a.id) || !/^[a-z][a-z0-9-]{1,63}$/.test(a.id) || RESERVED.has(a.id) || ids.has(a.id)) fail(label + ": invalid or duplicate article ID");
      ids.add(a.id);
      if (!isActive(a,e.editionDate)) fail(label + ": invalid, future or expired story date");
      if (!Array.isArray(a.sections) || !a.sections.length || a.sections.some(s => !SECTIONS.includes(s)) || new Set(a.sections).size !== a.sections.length) fail(label+": invalid sections");
      else for (const s of a.sections) coverage[s]++;
      for (const k of ["category","title","summary","verdict"]) if (!str(a[k])) fail(label+": missing "+k);
      if (!Object.hasOwn(STATUS,a.status)) fail(label+": invalid evidence status");
      if (!Array.isArray(a.body) || !a.body.length || a.body.some(p => !str(p))) fail(label+": missing article body");
      if (!Array.isArray(a.sources) || !a.sources.length || a.sources.some(s => {
        if (!s || !str(s.name) || !str(s.url)) return true;
        try { const u = new URL(s.url); return u.protocol !== "https:" || !u.hostname.includes(".") || !!u.username || !!u.password; } catch {return true;}
      })) fail(label+": invalid or missing source links");
      if (a.video!==undefined) {
        const v=a.video;
        if (!v || v.provider!=="youtube" || typeof v.id!=="string" || !/^[A-Za-z0-9_-]{11}$/.test(v.id) || !str(v.title) || !Number.isInteger(v.start) || v.start<0 || !Number.isInteger(v.end) || v.end<=v.start) fail(label+": invalid video excerpt");
      }
      if (a.sportsType!==undefined && (a.sportsType!=="news" || a.score || !Array.isArray(a.sections) || a.sections.includes("sports"))) fail(label+": invalid off-court sports news marker");
      if (Array.isArray(a.sections) && a.sections.includes("sports")) {
        const s = a.score;
        if (!s || !str(s.away) || !str(s.home) || s.away === s.home || !Number.isInteger(s.awayPoints) || s.awayPoints < 0 || !Number.isInteger(s.homePoints) || s.homePoints < 0 || !["FINAL","FINAL/OT","FINAL/2OT","FINAL/SO"].includes(s.result)) fail(label+": invalid final sports score");
        if (a.status !== "VERIFIED") fail(label+": sports result must be verified");
      } else if (a.score) fail(label+": unexpected score outside sports");
    }
    for (const s of SECTIONS) if (!coverage[s]) fail("Empty section: "+s);
    if (!ids.has(e.lead) || !ids.has(e.feature) || e.lead === e.feature) fail("Lead and side feature must be distinct valid articles");
    return errors;
  }
  function validateForPublish(e, asOf) {
    const errors = validateEdition(e);
    if (errors.length) return errors;
    if (e.editionDate !== asOf) errors.push("Edition date does not match publication date");
    const fresh = a => dayNumber(asOf)-dayNumber(a.date) <= 7 && isActive(a,asOf);
    for (const s of SECTIONS) if (!e.articles.some(a=>a.sections.includes(s)&&fresh(a))) errors.push("No story from the past seven days in "+s);
    if (!e.articles.some(a => a.id === e.lead && fresh(a))) errors.push("Lead is not fresh");
    if (!e.articles.some(a => a.id === e.feature && fresh(a))) errors.push("Feature is not fresh");
    return errors;
  }
  function chooseActive(e, date) {
    const active = e.articles.filter(a=>isActive(a,date));
    const lead = active.find(a=>a.id===e.lead) || active[0];
    const feature = active.find(a=>a.id===e.feature && a!==lead) || active.find(a=>a!==lead);
    return {active, lead, feature};
  }
  function scoreText(s) {
    return s.result + " • " + s.away + " " + s.awayPoints + " — " + s.home + " " + s.homePoints;
  }
  function create(doc, tag, className, text) {
    const x=doc.createElement(tag);
    if (className) x.className=className;
    if (text !== undefined) x.textContent=text;
    return x;
  }
  function status(doc,a) {return create(doc,"span","status "+STATUS[a.status],a.status);}
  function cardContent(doc,a,mode) {
    const nodes=[];
    if (mode==="lead") nodes.push(create(doc,"div","main-label","MAIN STORY"));
    nodes.push(create(doc,"div","category",a.category));
    const line=create(doc,"div","status-line");line.append(status(doc,a));nodes.push(line);
    const date=create(doc,"time","story-date",displayDate(a.date,mode==="lead"));date.dateTime=a.date;
    nodes.push(date,create(doc,mode==="lead"?"h1":mode==="feature"?"h2":"h3","",a.title));
    if(a.score)nodes.push(create(doc,"div","scoreline",scoreText(a.score)));
    nodes.push(create(doc,"p","",a.summary));
    const action=a.video?"READ STORY & WATCH VIDEO":a.score?"GAME HIGHLIGHTS":mode==="lead"?"READ FULL STORY":"READ STORY";
    const read=create(doc,"button","read-button",action+" →");
    read.type="button";read.setAttribute("aria-label",action+": "+a.title);
    read.setAttribute("aria-haspopup","dialog");read.setAttribute("aria-controls","news-"+a.id);
    read.addEventListener("click",()=>{const dialog=doc.getElementById("news-"+a.id);if(dialog&&!dialog.open){dialog.showModal();const frame=dialog.querySelector("iframe[data-video-src]");if(frame&&!frame.getAttribute("src"))frame.src=frame.dataset.videoSrc;}});
    nodes.push(read);return nodes;
  }
  function articleDialog(doc,a) {
    const id="news-"+a.id;
    const dialog=create(doc,"dialog");dialog.id=id;dialog.setAttribute("aria-labelledby",id+"-title");
    const wrap=create(doc,"div","article");
    const close=create(doc,"button","close","×");close.type="button";close.setAttribute("aria-label","Close article");close.autofocus=true;
    close.addEventListener("click",()=>dialog.close());
    const title=create(doc,"h2","",a.title);title.id=id+"-title";
    wrap.append(close,create(doc,"div","category",a.category),status(doc,a),create(doc,"div","edition-dialog-date",displayDate(a.date,true)),title,create(doc,"p","article-intro",a.summary));
    const body=create(doc,"div","article-body");
    if(a.score)body.append(create(doc,"div","scoreline",scoreText(a.score)));
    if(a.video){
      const v=a.video;
      body.append(create(doc,"h3","","Watch the original podcast excerpt"));
      const media=create(doc,"div","viral-media");
      const frame=create(doc,"iframe");
      frame.title=v.title;frame.loading="lazy";frame.referrerPolicy="strict-origin-when-cross-origin";
      frame.allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share";frame.allowFullscreen=true;
      frame.dataset.videoSrc="https://www.youtube-nocookie.com/embed/"+v.id+"?start="+v.start+"&end="+v.end+"&rel=0";
      media.append(frame);body.append(media);
      const fallback=create(doc,"a","source-link","Watch the original video on YouTube →");
      fallback.href="https://www.youtube.com/watch?v="+v.id+"&t="+v.start+"s";fallback.target="_blank";fallback.rel="noopener noreferrer";
      const caption=create(doc,"p","","Original publisher's video; plays the selected excerpt. If the embed cannot load, use the source link.");
      body.append(caption,fallback);
      dialog.addEventListener("close",()=>frame.removeAttribute("src"));
    }
    for(const p of a.body)body.append(create(doc,"p","",p));
    const verdict=create(doc,"div","verdict");verdict.append(create(doc,"strong","",a.status+": "),doc.createTextNode(a.verdict));
    body.append(verdict);
    for(const s of a.sources){
      const p=create(doc,"p");
      const link=create(doc,"a","source-link","SOURCE: "+s.name+" →");link.href=s.url;link.target="_blank";link.rel="noopener noreferrer";
      p.append(link);body.append(p);
    }
    wrap.append(body);dialog.append(wrap);dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});return dialog;
  }
  function renderEdition(doc,e,date=newsroomDate()) {
    const errors=validateEdition(e);if(errors.length)throw Error(errors.join("; "));
    if(dayNumber(e.editionDate)>dayNumber(date))throw Error("Edition date is in the future");
    const {active,lead,feature}=chooseActive(e,date);
    const byId=id=>doc.getElementById(id);
    byId("edition-date").textContent="UPDATED "+displayDate(e.editionDate,true)+" • NEWSROOM REFRESH";
    byId("edition-dialogs").replaceChildren(...active.map(a=>articleDialog(doc,a)));
    const leadEl=byId("edition-lead"), featureEl=byId("edition-feature");
    leadEl.replaceChildren(...(lead?cardContent(doc,lead,"lead"):[create(doc,"h1","","THE BLIND TRUTH"),create(doc,"p","","This edition has rotated out. Check back for the next update.")]));
    featureEl.hidden=!feature;if(feature)featureEl.replaceChildren(...cardContent(doc,feature,"feature"));else featureEl.replaceChildren();
    for (const section of SECTIONS) {
      const grid=byId(section).querySelector(".story-grid");
      const cards=active.filter(a=>inSection(a,section)).map(a=>{
        const card=create(doc,"article","story-card"+(section==="sports"?" sports-card":""));
        card.dataset.storyDate=a.date;card.dataset.articleId=a.id;card.append(...cardContent(doc,a,"card"));return card;
      });
      grid.replaceChildren(...(cards.length?cards:[create(doc,"p","edition-placeholder","No current stories in this section. Check back for the next update.")]));
    }
    if(lead){
      doc.title=lead.title+" | The Blind Truth";
      const meta=doc.querySelector('meta[name="description"]');if(meta)meta.content=lead.summary;
    }
    doc.documentElement.dataset.editionDate=e.editionDate;
    return {articles:active.length,cards:active.reduce((n,a)=>n+sectionCount(a),0)};
  }
  function showError(doc) {
    doc.getElementById("edition-date").textContent="WEEKLY EDITION • TEMPORARILY UNAVAILABLE";
    doc.getElementById("edition-lead").replaceChildren(create(doc,"h1","","THE BLIND TRUTH"),create(doc,"p","","The weekly news edition could not load. Refresh to try again. Viral videos and the Case Files archive are independent."));
    doc.getElementById("edition-feature").hidden=true;
    for(const s of SECTIONS)doc.getElementById(s).querySelector(".story-grid").replaceChildren(create(doc,"p","edition-placeholder","Stories temporarily unavailable."));
  }
  async function start(doc= root.document, fetcher=root.fetch) {
    try{
      const response=await fetcher("edition.json",{cache:"no-store"});
      if(!response.ok)throw Error("Edition HTTP "+response.status);
      return renderEdition(doc,await response.json());
    }catch(error){showError(doc);console.error("TBT edition:",error.message);return null;}
  }
  const api={SECTIONS,MAX_AGE,dayNumber,newsroomDate,isActive,validateEdition,validateForPublish,chooseActive,scoreText,renderEdition,start};
  if(typeof module==="object" && module.exports)module.exports=api;
  if(root.document)start();
})(typeof globalThis!=="undefined"?globalThis:this);
