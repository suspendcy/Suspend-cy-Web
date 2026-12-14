// Uji routing PICEL: node agents/picel/tests/routing.test.mjs
import {route} from '../tools/router.mjs';import {readFileSync,readdirSync} from 'node:fs';
const C=JSON.parse(readFileSync(new URL('./routing-cases.json',import.meta.url)));let ok=0;const rows=[];
for(const [q,exp] of C){const r=route(q);const pass=r.route===exp;ok+=pass;rows.push(`${pass?'LULUS':'GAGAL'} | ${q} | harap ${exp} | dapat ${r.route}${r.also.length?' (+'+r.also.join(',')+')':''} | ${r.primary.join('+')||'tanpa skill khusus'}`)}
console.log(rows.join('\n'));console.log(`\n${ok}/${C.length} lulus`);
// invariants
const R=JSON.parse(readFileSync(new URL('../routing.json',import.meta.url)));const inst=readdirSync(new URL('../.claude/skills/',import.meta.url));
const used=new Set();R.routes.forEach(r=>[...r.primary,...r.support].forEach(s=>used.add(s)));[...R.always.gate,...R.always.support,...R.always.qc,...R.hold].forEach(s=>used.add(s));
const missing=inst.filter(s=>!used.has(s)),unknown=[...used].filter(s=>!inst.includes(s));
console.log('skill terpasang yang tidak dirujuk:',missing.join(',')||'-');console.log('skill dirujuk tapi tidak terpasang:',unknown.join(',')||'-');
const holdLeak=C.some(([q])=>route(q).skills.some(s=>R.hold.includes(s)));console.log('skill berbayar ikut dipakai:',holdLeak?'YA':'tidak');
process.exit(ok===C.length&&!missing.length&&!unknown.length&&!holdLeak?0:1)
