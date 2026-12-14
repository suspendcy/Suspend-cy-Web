// Router skill PICEL. node router.mjs "permintaan desain" [--json]
import {readFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
const R=JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)),"..","routing.json"),'utf8'));
export function route(text){const t=String(text||'').toLowerCase();
  const hits=R.routes.filter(r=>r.id!=='general'&&new RegExp(r.match,'i').test(t)).map(r=>r.id);
  const order=R.precedence;hits.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
  const main=R.routes.find(r=>r.id===(hits[0]||'general'));
  const also=hits.slice(1);
  const skills=[...R.always.gate,...main.primary,...main.support,...R.always.support,...R.always.qc].filter((s,i,a)=>a.indexOf(s)===i&&!R.hold.includes(s));
  return {route:main.id,name:main.name,primary:main.primary,also,skills,tools:main.tools||[],studio:main.studio,produce:main.produce,hold:R.hold}}
if(process.argv[1]&&process.argv[1].endsWith('router.mjs')&&process.argv[2]){const r=route(process.argv[2]);console.log(process.argv.includes('--json')?JSON.stringify(r,null,1):`${r.route} (${r.name}) → primer: ${r.primary.join(', ')||'-'} · skill: ${r.skills.join(', ')}`)}
