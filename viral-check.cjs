const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const V=require("./viral.js");
const feed=JSON.parse(fs.readFileSync(path.join(__dirname,"viral.json"),"utf8"));
const day=process.argv[2]||V.today();
assert.deepEqual(V.validate(feed),[]);
assert.equal(feed.updated,day);
class E{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.events={}}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,v){this.events[k]=v}}
const els=Object.fromEntries(["viral-grid","viral-filters","viral-date"].map(k=>[k,new E("div")]));
const doc={getElementById:k=>els[k],createElement:t=>new E(t)};
assert.equal(V.render(doc,feed,day),feed.clips.length);
assert.equal(els["viral-filters"].children.length,6);
const walk=e=>[e,...e.children.flatMap(walk)];
const player=walk(els["viral-grid"]).find(e=>e.className==="viral-play");if(player){player.events.click();assert(walk(els["viral-grid"]).some(e=>e.tag==="iframe"&&e.src.startsWith("https://www.youtube-nocookie.com/embed/")))}
els["viral-filters"].children[3].events.click();assert.equal(els["viral-filters"].children[3].attrs["aria-pressed"],"true");
assert.equal(V.fresh({date:"2026-12-20",published:"2026-12-19"},"2027-01-02"),true);
assert.equal(V.fresh({date:"2026-12-20",published:"2026-12-19"},"2027-01-03"),false);
const bad=structuredClone(feed);if(bad.clips.length){bad.clips[0].video.url="javascript:alert(1)";assert(V.validate(bad).length)}
const empty={schemaVersion:1,updated:day,clips:[]};assert.deepEqual(V.validate(empty),[]);
assert.equal(V.render(doc,empty,day),0);
console.log("PASS: viral schema, cards, filters, on-click embed, unsafe URL rejection, expiry and empty state");
