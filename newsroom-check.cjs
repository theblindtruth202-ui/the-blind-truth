/* Local/CI preflight: node newsroom-check.cjs YYYY-MM-DD */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const N=require("./newsroom.js");
const E=JSON.parse(fs.readFileSync(path.join(__dirname,"edition.json"),"utf8"));
const day=process.argv[2] || N.newsroomDate();
assert.deepEqual(N.validateForPublish(E,day),[]);
const count=E.articles.reduce((n,a)=>n+a.sections.length+(a.sportsType==="news"&&!a.sections.includes("sports")?1:0),0);
class Element {
  constructor(tag="",text=""){this.tagName=tag;this.textContent=text;this.children=[];this.dataset={};this.listeners={};this.attrs={};}
  append(...items){for(const item of items){this.children.push(item);if(item instanceof Element)item.parent=this;}}
  replaceChildren(...items){this.children=[];this.append(...items);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,fn){this.listeners[k]=fn;}
  showModal(){this.open=true;}
  close(){this.open=false;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
  querySelector(q){return walk(this).find(n=>"."+n.className===q);}
}
function walk(el){return [el,...el.children.filter(n=>n instanceof Element).flatMap(walk)];}
function doc(){
  const root=new Element("html"),meta=new Element("meta");
  for(const id of ["edition-date","edition-dialogs","edition-lead","edition-feature",...N.SECTIONS]){
    const el=new Element("div");el.id=id;
    if(N.SECTIONS.includes(id)){const grid=new Element("div");grid.className="story-grid";el.append(grid);}
    root.append(el);
  }
  return {documentElement:root,createElement:t=>new Element(t),createTextNode:t=>new Element("#text",t),getElementById:id=>walk(root).find(n=>n.id===id),querySelector:q=>q==='meta[name="description"]'?meta:undefined};
}
const D=doc();
const r=N.renderEdition(D,E,day);
assert.equal(r.articles,E.articles.length);
assert.equal(r.cards,count);
assert.equal(D.documentElement.dataset.editionDate,E.editionDate);
assert.equal(D.getElementById("edition-dialogs").children.length,E.articles.length);
const buttons=walk(D.documentElement).filter(x=>x.className==="read-button");
assert.equal(buttons.length,count+2);
for(const b of buttons){
  assert(b.attrs["aria-label"]&&b.attrs["aria-label"].startsWith(b.textContent.replace(" →","")+": "));
  assert.equal(b.attrs["aria-haspopup"],"dialog");
  const target=D.getElementById(b.attrs["aria-controls"]);assert(target);
  assert(b.attrs["aria-label"].endsWith(walk(target).find(n=>n.tagName==="h2").textContent));
  b.listeners.click();const dialogs=D.getElementById("edition-dialogs").children;const open=dialogs.filter(d=>d.open);assert.equal(open.length,1);const close=walk(open[0]).find(n=>n.className==="close");close.listeners.click();assert(!open[0].open);}
for(const a of E.articles){
  const dialogue=D.getElementById("news-"+a.id);
  assert(dialogue);
  assert.equal(walk(dialogue).filter(n=>n.tagName==="a").length,a.sources.length);
  assert(walk(dialogue).some(n=>n.textContent===a.title));
  if(a.score)assert(walk(dialogue).some(n=>n.textContent===N.scoreText(a.score)));
  dialogue.showModal();dialogue.listeners.click({target:dialogue});assert(!dialogue.open);
}
assert.equal(N.isActive({date:"2026-12-13"},"2026-12-27"),true);
assert.equal(N.isActive({date:"2026-12-13",ongoing:true},"2026-12-28"),false);
assert.equal(N.isActive({date:"2026-12-31"},"2026-12-20"),false);
assert.equal(N.dayNumber("2026-02-30").toString(),"NaN");
assert.equal(N.newsroomDate(new Date("2026-12-21T02:00:00Z")),"2026-12-20");
const expired=doc();
assert.equal(N.renderEdition(expired,E,new Date(Date.parse(day+"T00:00:00Z")+16*86400000).toISOString().slice(0,10)).articles,0);
assert.equal(expired.getElementById("edition-dialogs").children.length,0);
assert.equal(expired.getElementById("edition-feature").hidden,true);
const bad=structuredClone(E);bad.articles[0].sources[0].url="javascript:alert(1)";assert(N.validateEdition(bad).length);
const duplicate=structuredClone(E);duplicate.articles.push(duplicate.articles[0]);assert(N.validateEdition(duplicate).length);
const wrongScore=structuredClone(E);wrongScore.articles.find(a=>a.score).score.awayPoints=-1;assert(N.validateEdition(wrongScore).length);
const noScore=structuredClone(E);delete noScore.articles.find(a=>a.score).score;assert(N.validateEdition(noScore).length);
for(const a of E.articles.filter(a=>a.sportsType==="news")){
 const sc=walk(D.getElementById("sports")).find(n=>n.dataset.articleId===a.id);
 assert(sc,"Sports headline must cross-list");assert(!walk(sc).some(n=>n.className==="scoreline"));
 const badNews=structuredClone(E);badNews.articles.find(x=>x.id===a.id).sections.push("sports");assert(N.validateEdition(badNews).length);
 const badMarker=structuredClone(E);badMarker.articles.find(x=>x.id===a.id).sportsType="fake";assert(N.validateEdition(badMarker).length);
}
const shell=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
for(const id of ["edition-date","edition-lead","edition-feature","edition-dialogs",...N.SECTIONS]){
  assert.equal((shell.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
}
assert(shell.includes('src="newsroom.js?v=4"'));assert(shell.includes('id="featured-video"'));assert(!walk(D.getElementById("edition-lead")).some(n=>n.tagName==="img"));
assert(shell.includes('id="viral"'));assert(shell.includes('href="case-files.html"'));
const archive=fs.readFileSync(path.join(__dirname,"case-files.html"),"utf8");
for(const id of ["nineeleven","diddycase","jordan","kirk"])assert(archive.includes('id="'+id+'"'));
assert(!shell.includes('data-ongoing="true"'));
assert(!shell.includes('20261022-weekly'));
async function run(){
  const d=doc();
  const original=console.error;console.error=()=>{};
  const fail=await N.start(d,async()=>({ok:false,status:503}));console.error=original;
  assert.equal(fail,null);assert(d.getElementById("edition-date").textContent.includes("UNAVAILABLE"));
  console.log(JSON.stringify({status:"PASS",edition:day,articles:E.articles.length,sectionCards:count,sections:N.SECTIONS.length,dialogButtonsTested:buttons.length,accessibleNames:"PASS",expiry:"PASS",sourceSyntax:"PASS",failClosed:"PASS"},null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
