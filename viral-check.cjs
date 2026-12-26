const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const V=require("./viral.js");
const feed=JSON.parse(fs.readFileSync(path.join(__dirname,"viral.json"),"utf8"));
const day=process.argv[2]||V.today();
assert.deepEqual(V.validate(feed),[]);
assert.equal(feed.updated,day);
class E{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.events={}}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,v){this.events[k]=v}}
const els=Object.fromEntries(["viral-grid","viral-filters","viral-date","featured-video"].map(k=>[k,new E("div")]));
const doc={getElementById:k=>els[k],createElement:t=>new E(t)};
assert.equal(V.render(doc,feed,day),feed.clips.length);
assert.equal(els["viral-filters"].children.length,6);
const walk=e=>[e,...e.children.flatMap(walk)];
const hero=els["featured-video"];
assert.equal(hero.hidden,!feed.clips.length);
if(feed.clips.length){
 const preferred=feed.clips.find(c=>c.id===feed.featured)||[...feed.clips].sort((a,b)=>b.date.localeCompare(a.date))[0];
 const featuredPlayers=walk(hero).filter(e=>e.tag==="iframe");
 assert.equal(featuredPlayers.length,1);
 assert.equal(featuredPlayers[0].src,V.player(preferred.video).src);
 assert.equal(featuredPlayers[0].loading,"eager");
 const heroLinks=walk(hero).filter(e=>e.tag==="a");
 assert.equal(heroLinks.length,1);assert.equal(heroLinks[0].href,preferred.video.url);
 assert.equal(heroLinks[0].rel,"noopener noreferrer");assert.equal(heroLinks[0].target,"_blank");
 const heroHelp=walk(hero).find(e=>e.tag==="details");assert(heroHelp);assert.equal(heroHelp.open,undefined);
 assert(walk(heroHelp).includes(heroLinks[0]));
 const retry=walk(heroHelp).find(e=>e.tag==="button");assert(retry.attrs["aria-label"].includes(preferred.title));
 retry.events.click();assert.equal(featuredPlayers[0].src,V.player(preferred.video).src);

 assert(V.validate({...feed,featured:"not-a-real-clip"}).length);
 const fallback=structuredClone(feed);delete fallback.featured;
 V.render(doc,fallback,day);assert.equal(walk(hero).filter(e=>e.tag==="iframe").length,1);
 V.render(doc,feed,day);
}
const players=walk(els["viral-grid"]).filter(e=>e.tag==="iframe");
assert.equal(players.length,feed.clips.length);
assert(players.every(e=>e.allowFullscreen&&e.title&&e.src.startsWith("https://")));
assert.equal(walk(els["viral-grid"]).filter(e=>e.tag==="a").length,feed.clips.length,"Exactly one optional fallback per inline player");
for(const card of els["viral-grid"].children){
 const clip=feed.clips.find(c=>c.id===card.dataset.clipId);if(!clip)continue;
 const details=walk(card).filter(e=>e.tag==="details");assert.equal(details.length,1);
 const link=walk(details[0]).find(e=>e.tag==="a");
 assert.equal(link.href,clip.video.url);assert.equal(link.target,"_blank");assert.equal(link.rel,"noopener noreferrer");
 assert(link.attrs["aria-label"].includes(clip.title));assert.equal(walk(card).filter(e=>e.tag==="iframe").length,1);
}
const examples=[
[{provider:"youtube",id:"abcdefghijk",url:"https://www.youtube.com/watch?v=abcdefghijk"},"https://www.youtube-nocookie.com/embed/"],
[{provider:"tiktok",id:"6718335390845095173",url:"https://www.tiktok.com/@scout2015/video/6718335390845095173"},"https://www.tiktok.com/player/v1/"],
[{provider:"instagram",id:"Abc123_-",url:"https://www.instagram.com/reel/Abc123_-/"},"https://www.instagram.com/reel/"]
];
for(const [v,prefix] of examples){assert(V.player(v).src.startsWith(prefix));assert.equal(V.player({...v,url:"https://evil.example/"+v.id}),null);assert.equal(V.player({...v,id:"wrong"}),null);}
assert.equal(V.player({provider:"custom",id:"x",url:"https://evil.example/"}),null);
if(feed.clips.length){const linkOnly=structuredClone(feed);delete linkOnly.clips[0].video.provider;assert(V.validate(linkOnly).length);}
els["viral-filters"].children[3].events.click();assert.equal(els["viral-filters"].children[3].attrs["aria-pressed"],"true");
assert.equal(V.fresh({date:"2026-12-20",published:"2026-12-19"},"2027-01-02"),true);
assert.equal(V.fresh({date:"2026-12-20",published:"2026-12-19"},"2027-01-03"),false);
const bad=structuredClone(feed);if(bad.clips.length){bad.clips[0].video.url="javascript:alert(1)";assert(V.validate(bad).length)}
const empty={schemaVersion:2,updated:day,clips:[]};assert.deepEqual(V.validate(empty),[]);
assert.equal(V.render(doc,empty,day),0);assert.equal(hero.hidden,true);assert.equal(hero.children.length,0);
console.log("PASS: viral schema, cards, filters, mandatory on-page players, provider allowlist, verified optional fallback links, unsafe URL rejection, expiry and empty state");
