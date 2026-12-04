import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Script } from 'node:vm';

const origin = 'https://credvix-reconquista-executivo-15anos-hrvqn4gys-comercial25.vercel.app/';
const here = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.RECON_OUTPUT || join(here, 'public');
const period = '03/12/2026 a 06/01/2027';
const version = '20261204e';
const files = ['index.html', 'original.html', 'diaria.html', 'gestao.html', 'shared.js', 'enhance.js', 'projection.js', 'diaria.css'];
const table = (name, id) => `<div class="cv-table"><table><caption>${name}</caption><thead><tr><th scope="col">${name}</th><th scope="col">Ciclo atual</th><th scope="col">Novembro</th><th scope="col">Variação</th><th scope="col">Resultado</th></tr></thead><tbody id="${id}"></tbody></table></div>`;
const comparisonSection = `
<section id="cycleCompare" class="report-section">
  <div class="section-head"><div><h2>COMPARATIVO POR <em>DIA ÚTIL</em></h2>
  <p>Promessas do ciclo atual e de novembro na mesma posição do ciclo. O primeiro dia útil compara 03/12/2026 com 05/11/2026. Sábados, domingos e feriados nacionais ficam fora.</p></div></div>
  <div class="cv-compare-body">
    <div class="cv-share-actions"><button type="button" class="btn primary" id="copyOffendersMichel" disabled>Copiar ofensores para Michel</button></div>
    <section class="cv-first-day" id="firstDayComparison" aria-label="Primeiro dia útil dos dois ciclos"></section>
    <label>Data do ciclo atual <input id="compareDay" type="date" min="2026-12-03" max="2027-01-06"></label>
    <label>Coordenação das lojas <select id="compareCoord"><option value="">Todas</option><option>Marielen</option><option>Daielly</option><option>Maria Fernanda</option><option>Aline Campista</option></select></label>
    <p id="comparePeriod" aria-live="polite"></p>
    ${table('Coordenação', 'compareRegions')}
    ${table('Loja', 'compareStores')}
    <details><summary>Histórico de novembro/2026</summary>
      <p id="archiveStatus"></p><label>Data do fechamento <select id="archiveDay"></select></label>
      <div class="cv-table"><table><thead><tr><th>Loja</th><th>Coordenação</th><th>Promessas</th></tr></thead><tbody id="archiveStores"></tbody></table></div>
    </details>
  </div>
</section>`;

function patch(source, before, after) {
  if (!source.includes(before)) throw Error('Trecho esperado ausente: ' + before.slice(0, 120));
  return source.replace(before, after);
}

function changePeriod(source) {
  return source.replaceAll('2026-11-05', '2026-12-03').replaceAll('2026-12-02', '2027-01-06')
    .replaceAll('05/11/2026', '03/12/2026').replace(/05\/11 a 02\/12(?:\/2026)?/gi, match => match.includes(' A ') ? period.toUpperCase() : period)
    .replaceAll('até 02/12', 'até 06/01/2027').replaceAll('Dia 20/11 é feriado nacional e não conta como dia útil.', 'Natal e Ano Novo ficam fora dos dias úteis.')
    .replaceAll('20/11 ficam', 'os feriados de 25/12 e 01/01 ficam').replaceAll('exclui 20/11', 'exclui Natal e Ano Novo');
}

const goalsDigital = '<aside class="cv-digital-targets" aria-label="Metas das lojas da Aline Campista"><h3>Aline Campista · 20 reconquistas</h3><ul><li><strong>Credvix Cariacica:</strong> 10 reconquistas · referência de 15 promessas</li><li><strong>Credvix Vila Velha:</strong> 10 reconquistas · referência de 15 promessas</li></ul><small>A produção recebida em Help Digital aparece consolidada para a coordenação.</small></aside>';

function executiveGoals(source) {
  const notice = source.match(/<div class="notice">META:.*?<\/div>/)?.[0];
  source = patch(source, notice, '<div class="notice">META GERAL: <strong>330 RECONQUISTAS</strong> · MARCO MÍNIMO: <strong>310</strong> · Marielen: <strong>100</strong> · Daielly: <strong>110</strong> · Maria Fernanda: <strong>100</strong> · Aline Campista: <strong>20</strong>. Cada loja com meta tem mínimo de <strong>10 reconquistas</strong> e referência de <strong>15 promessas</strong> para ter margem. Glória segue isenta. Fonte oficial: Gestão Preditiva · PROMESSAS DIÁRIAS. Atualização automática a cada 60 segundos.</div>');
  const regionTarget = 'const regionTarget=region=>STORES.filter(s=>s.region===region).reduce((sum,s)=>sum+(storeGoal(s)||0),0);';
  source = patch(source, regionTarget, "const regionTarget=region=>region==='Aline Campista'?ReconCycle.targets.aline:STORES.filter(s=>s.region===region).reduce((sum,s)=>sum+(storeGoal(s)||0),0);");
  source = source.replaceAll("isD?' <span>Digital</span>':' <span>/'+regionTarget(reg)+'</span>'", "' <span>/'+regionTarget(reg)+'</span>'")
    .replaceAll("isD?'Acompanhamento adicional':'Faltam '+nf(missing)+' promessas'", "'Faltam '+nf(missing)+' promessas'")
    .replaceAll("isD?(value>0?100:0):value/regionTarget(reg)*100", 'value/regionTarget(reg)*100')
    .replaceAll("isD?'Conta na meta geral':pct(value,regionTarget(reg))+' da meta'", "pct(value,regionTarget(reg))+' da meta'")
    .replaceAll("reg==='Aline Campista'?'Digital · acompanhamento':'Meta '", "'Meta '")
    .replaceAll("region==='Aline Campista'?'Digital · sem meta própria':'Meta regional '+regionTarget(region)+' promessas'", "'Meta regional '+regionTarget(region)+' reconquistas'")
    .replaceAll('const goal=a.digital?null:regionTarget(a.r);', 'const goal=regionTarget(a.r);')
    .replaceAll("r.digital?' | Digital, conta na meta geral':'/'+regionTarget(r.r)+' | faltam '+nf(Math.max(0,regionTarget(r.r)-r.n))", "'/'+regionTarget(r.r)+' | faltam '+nf(Math.max(0,regionTarget(r.r)-r.n))")
    .replaceAll('Number(a.digital)-Number(b.digital)||', '')
    .replaceAll('DIGITAL · SEM META PRÓPRIA', 'DIGITAL · 2 LOJAS × 10 RECONQUISTAS')
    .replaceAll('DIGITAL SEM META PRÓPRIA', 'DIGITAL · META 20')
    .replaceAll('Digital sem meta definida', '2 lojas · 10 reconquistas por loja · produção consolidada')
    .replaceAll('Digital sem meta individual', 'Produção consolidada')
    .replaceAll('sem meta própria', 'com meta regional de 20')
    .replaceAll('31 LOJAS COM META · GLÓRIA ISENTA · DIGITAL', '33 LOJAS COM META · GLÓRIA ISENTA')
    .replaceAll('Inclui Help Digital · meta de 310', 'Inclui Help Digital · meta geral de 330')
    .replaceAll('RUMO ÀS <em>310 RECONQUISTAS', 'RUMO ÀS <em>330 RECONQUISTAS')
    .replaceAll('Meta 310</p>', 'Meta 330</p>')
    .replaceAll('>270 <span style="color:#fa8317">MARCO MÍNIMO</span> · 310 META GERAL', '>310 <span style="color:#fa8317">MARCO MÍNIMO</span> · 330 META GERAL')
    .replaceAll('270 é o marco mínimo da campanha. A meta geral é de 310 reconquistas', '310 é o marco mínimo da campanha. A meta geral é de 330 reconquistas')
    .replaceAll('MARCO MÍNIMO DE 270 PROJETADO. O objetivo final é de 310 reconquistas.', 'MARCO MÍNIMO DE 310 PROJETADO. O objetivo final é de 330 reconquistas.')
    .replaceAll('Meta geral: 310 reconquistas.', 'Meta geral: 330 reconquistas.');
  source = source.replaceAll('p>=270', 'p>=ReconCycle.targets.minimum')
    .replaceAll('actual>=270', 'actual>=ReconCycle.targets.minimum')
    .replaceAll("' / 270 promessas projetadas'", "' / '+ReconCycle.targets.minimum+' promessas projetadas'")
    .replaceAll('(270-actual)', '(ReconCycle.targets.minimum-actual)')
    .replaceAll('p/270*100', 'p/ReconCycle.targets.minimum*100')
    .replaceAll('Math.max(0,270-p)', 'Math.max(0,ReconCycle.targets.minimum-p)')
    .replaceAll("' promessas projetadas para 270.'", "' promessas projetadas para '+ReconCycle.targets.minimum+'.'")
    .replaceAll("percent=isDigital?(v?100:0):v/target*100", "percent=v/target*100")
    .replaceAll("if(!isDigital)printLine(g,'/'+target,x+97,y+163,20,'#606168',900);\n  else printLine(g,'DIGITAL',x+96,y+161,18,'#606168',900);", "printLine(g,'/'+target,x+97,y+163,20,'#606168',900);")
    .replaceAll("progress=digital?(n?1:0):Math.min(1,n/regionTarget(reg))", "progress=Math.min(1,n/regionTarget(reg))")
    .replaceAll("(digital?' PROMESSAS':' / '+regionTarget(reg))", "(' / '+regionTarget(reg))")
    .replaceAll("digital?'ACOMPANHAMENTO DIGITAL · CONTA NA META GERAL':'FALTAM '+nf(remaining)+' PROMESSAS'", "'FALTAM '+nf(remaining)+' PROMESSAS'")
    .replaceAll("digital?'DIGITAL':pct(n,regionTarget(reg))+' DA META'", "pct(n,regionTarget(reg))+' DA META'")
    .replaceAll("projRegionRows').innerHTML=GROUP.map", "projRegionRows').innerHTML=REGS.map");
  return source;
}

function executive(source) {
  // Replace the stale initial markup with an initially hidden dashboard until its first render.
  source = patch(source, '<style>', `<style>
    html.cv-cycle-loading body{visibility:hidden}
    #cycleCompare{margin:24px 0;color:#29313a}
    .cv-compare-body{background:#fff;padding:20px;border-radius:14px;border:1px solid #e7e8ea}
    .cv-compare-body label{display:inline-flex;align-items:center;gap:8px;margin:0 14px 8px 0;font-size:13px}
    .cv-compare-body input,.cv-compare-body select{max-width:100%;min-height:36px;padding:6px;color:inherit;border:1px solid #cdd1d5;border-radius:6px;background:#fff}
    .cv-compare-body p,.cv-compare-body summary{font-size:13px;margin:12px 0}
    .cv-table{overflow:auto;margin:8px 0 14px}
    .cv-table table{width:100%;min-width:490px;border-collapse:collapse;font-size:13px}
    .cv-table caption{text-align:left;font-weight:700;padding:8px 0}
    .cv-table :is(th,td){border-bottom:1px solid #e7e8ea;text-align:left;padding:9px 6px}
    .cv-table thead{background:#fff5eb}
    .cv-table [data-change=up]{color:#24704f;font-weight:700}
    .cv-table [data-change=down]{color:#a03929;font-weight:700}
    .cv-first-day{border:1px solid #f0c7a3;border-left:5px solid #e97217;background:#fff8f1;padding:16px 18px;border-radius:10px;margin:0 0 18px}
    .cv-first-day h3{margin:0 0 8px;font-size:17px}
    .cv-first-day strong{font-size:21px;color:#7c370d}
    .cv-first-day-plot{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:10px 0}
    .cv-first-day-bar{background:#f1e5d8;border-radius:5px;height:8px;margin:4px 0 0;overflow:hidden}
    .cv-first-day-bar span{background:#b56936;height:100%;display:block;border-radius:5px}
    .cv-first-day-bar[data-current] span{background:#e97217}
    .cv-first-day-regions{display:grid;grid-template-columns:repeat(auto-fit,minmax(137px,1fr));gap:8px;margin-top:12px}
    .cv-first-day-regions div{background:#fff;border:1px solid #efddcb;border-radius:6px;padding:8px;font-size:12px}
    .cv-first-day-regions b{display:block;margin-bottom:4px}
    .cv-share-actions{margin:0 0 12px}
    .cv-digital-targets{margin:16px 0;padding:14px;background:#fff8f1;border-left:4px solid #e97217;border-radius:7px}
    .cv-digital-targets h3{margin:0 0 7px}
    .cv-digital-targets ul{padding-left:20px;margin:0 0 7px}
    </style><script>document.documentElement.classList.add('cv-cycle-loading');setTimeout(()=>document.documentElement.classList.remove('cv-cycle-loading'),4000)</script><style>`);
  source = patch(source, '<script src="/shared.js?v=20261119"></script>', `<script src="/ciclo.js?v=${version}"></script><script src="/shared.js?v=${version}"></script><script src="/comparativo.js?v=${version}"></script><script src="/ofensores.js?v=${version}"></script>`);
  source = patch(source, 'VER LANÇAMENTOS ↗</a>', 'VER LANÇAMENTOS ↗</a> <a href="#cycleCompare" class="btn">COMPARAR DIAS ÚTEIS</a>');
  const section = source.match(/<section\b[^>]*\bid="lancamentos"/)?.[0];
  if (!section) throw Error('Seção de lançamentos ausente');
  source = patch(source, 'const GROUP_TARGET=GROUP.reduce((sum,r)=>sum+regionTarget(r),0);', 'const GROUP_TARGET=ReconCycle.december.goal;');
  source = patch(source, "if(day<'2026-11-05'||day>today())", "if(!ReconCycle.dayIn(day, ReconCycle.december)||day>today())");
  source = patch(source, "$('entryDate').value=today();$('entryDate').max=today();", "$('entryDate').value=projRef();$('entryDate').max=Recon.end<today()?Recon.end:today();");
  source = patch(source, 'function projBusinessDays(a,b){const days=[];let d=projDate(a),end=projDate(b);for(;d<=end;d.setUTCDate(d.getUTCDate()+1)){const iso=d.toISOString().slice(0,10),w=d.getUTCDay();if(w!==0&&w!==6&&!PROJ_HOLIDAYS.has(iso))days.push(iso)}return days}', 'const projBusinessDays=ReconCycle.businessDays;');
  source = patch(source, "const PROJ_START='2026-11-05',PROJ_END='2026-12-02',PROJ_HOLIDAYS=new Set(['2026-11-20']);\nconst projDate=d=>new Date(d+'T12:00:00Z');", 'const PROJ_START=Recon.start,PROJ_END=Recon.end;');
  source = patch(source, "function render(){renderKPI();", `let compareDate = '';
function refreshComparison() {
  renderReconComparison({ records: data, snapshot: liveSnapshot,
    date: compareDate || ReconCycle.defaultComparisonDate(data, liveSnapshot?.coveredThrough, today()), stores: STORES, regions: REGS });
  $('copyOffendersMichel').disabled = !(liveSnapshot?.archive || Recon.archived());
}
$('copyOffendersMichel').addEventListener('click', () => copyText(buildReconOffendersMessage({
  records: data, archive: liveSnapshot?.archive ?? Recon.archived(), coveredThrough: liveSnapshot?.coveredThrough,
  day: prevDay(today()), stores: STORES, commercialRegions: GROUP
})));
for (const id of ['compareDay', 'compareCoord', 'archiveDay']) {
  $(id).addEventListener('change', () => {
    if (id === 'compareDay') compareDate = $(id).value;
    refreshComparison();
  });
}
function render(){refreshComparison();document.documentElement.classList.remove('cv-cycle-loading');renderKPI();`);
  source = source.replaceAll('localStorage.setItem(MANUAL_KEY,JSON.stringify(next))', 'Recon.saveManual(next)')
    .replaceAll('localStorage.setItem(MANUAL_KEY,JSON.stringify(clean))', 'Recon.saveManual(clean)');
  source = patch(source, "const LIVE_KEY='credvix_reconquista_official_snapshot_v1';", 'const LIVE_KEY=Recon.liveKey;');
  source = patch(source, "function composeRecords(base){", "function composeRecords(base){\n base=Object.fromEntries(Object.entries(base||{}).filter(([day])=>ReconCycle.dayIn(day,ReconCycle.december)));");
  source = patch(source, "if(liveSnapshot)el.textContent+=' · última promessa: '+(liveSnapshot.coveredThrough", "if(liveSnapshot?.liveWarning)el.textContent+=' · '+liveSnapshot.liveWarning;\n if(liveSnapshot)el.textContent+=' · última promessa: '+(liveSnapshot.coveredThrough");
  source = patch(source, "el.style.color=failed?'#b45309':'';", "if(liveSnapshot?.confirmedExtractDays?.length)el.textContent+=' · extrator validado: '+liveSnapshot.confirmedExtractDays.map(ReconCycle.format).join(', ');\n el.style.color=failed?'#b45309':'';");
  return patch(changePeriod(executiveGoals(source)), section, goalsDigital + '\n' + comparisonSection + '\n' + section);
}

function shared(source) {
  source = patch(source, "const start = '2026-11-05', end = '2026-12-02', liveKey = 'credvix_reconquista_official_snapshot_v1', manualKey = 'credvix_reconquista_provisional_v1';",
    "const { december, november, businessDays, dayIn } = ReconCycle;\n  const { start, end } = december;\n  const priorKey = 'credvix_reconquista_official_snapshot_v1', liveKey = 'credvix_reconquista_official_snapshot_202612', manualKey = 'credvix_reconquista_provisional_v1';");
  source = patch(source, 'function compose(snapshot) {', `function archived() {
    try {
      const old = JSON.parse(localStorage.getItem(priorKey));
      if (old?.cycle?.start === november.start && old?.cycle?.end === november.end && old.records) return old;
    } catch {}
    return null;
  }
  function saveManual(active) {
    const prior = JSON.parse(localStorage.getItem(manualKey) || '{}');
    const history = Object.fromEntries(Object.entries(prior).filter(([day]) => !dayIn(day, december)));
    localStorage.setItem(manualKey, JSON.stringify({ ...history, ...active }));
  }
  function compose(snapshot) {`);
  source = source.replace(/function days\(\) \{[\s\S]*?\n  \}/, 'function days() { return businessDays().filter(day => day >= today()).length; }');
  source = patch(source, 'try { return validate(JSON.parse(localStorage.getItem(liveKey))); }',
    "try { const saved = JSON.parse(localStorage.getItem(liveKey)); if (saved?.cycle?.start === start && saved.cycle.end === '2026-12-31') saved.cycle.end = end; return validate(saved); }");
  source = patch(source, 'return { start, end, today, validate, cached, compose,', 'return { start, end, today, validate, cached, archived, saveManual, compose,');
  return changePeriod(source);
}

function child(source) {
  source = source.replaceAll('270 é o marco mínimo', '310 é o marco mínimo')
    .replaceAll('31 lojas × 10 · marco mínimo de 270', '33 lojas × 10 · marco mínimo de 310')
    .replaceAll('Para atingir a meta de 310', 'Para atingir a meta geral de 330')
    .replaceAll('Meta geral de 310', 'Meta geral de 330')
    .replaceAll('id="target">310<', 'id="target">330<')
    .replaceAll('totalizando <b>310</b>', 'totalizando <b>330</b>')
    .replaceAll('O consolidado soma 310 e o marco mínimo é 270.', 'O consolidado soma 330 e o marco mínimo é 310. Aline Campista tem meta de 20. A referência é de 15 promessas para entregar 10 reconquistas por loja.')
    .replaceAll('Help Digital soma na meta geral e segue sem cobrança própria.', 'Help Digital soma na meta geral e tem meta de 20 reconquistas em duas lojas.')
    .replaceAll('s.total>=270', 's.total>=ReconCycle.targets.minimum')
    .replaceAll('(270-s.total)', '(ReconCycle.targets.minimum-s.total)')
    .replaceAll('target=regions.reduce((n,r)=>n+r.target,0)', 'target=ReconCycle.december.goal')
    .replaceAll('target=group.reduce((a,r)=>a+r.target,0)', 'target=ReconCycle.december.goal');
  source = source.replace("return {rows,regions,total,commercial,digital,target,", `const alineTarget=ReconCycle.targets.aline;
 const alineMissing=Math.max(0,alineTarget-digital);
 regions.push({name:'Aline Campista',promises:digital,target:alineTarget,missing:alineMissing,daily:null,projection:ReconProjection.project(digital,alineTarget,reference,dataThrough)});
 return {rows,regions,total,commercial,digital,target,`)
    .replace("const target=ReconCycle.december.goal;return {all,ranked,group", `const target=ReconCycle.december.goal;
 const alineTarget=ReconCycle.targets.aline, alineCount=all.find(x=>x.code==='55634').count, alineMissing=Math.max(0,alineTarget-alineCount);
 group.push({name:'Aline Campista',rows:[],storeCount:ReconCycle.targets.alineStores.length,count:alineCount,target:alineTarget,missing:alineMissing,daily:Math.ceil(alineMissing/d),pct:Math.round(100*alineCount/alineTarget)});
 return {all,ranked,group`)
    .replace("g.rows.length+' LOJAS", "(g.storeCount??g.rows.length)+' LOJAS")
    .replace('</main>', goalsDigital + '</main>');
  return changePeriod(patch(source, '<script src="/shared.js?v=20261119"></script>',
    `<script src="/ciclo.js?v=${version}"></script><script src="/shared.js?v=${version}"></script>`))
    .replaceAll('/projection.js?v=20261119-projecao', '/projection.js?v=' + version);
}

function enhance(source) {
  source = patch(source, "const SHEET_KEY = 'credvix_reconquista_official_snapshot_v1';", "const SHEET_KEY = 'credvix_reconquista_official_snapshot_202612';");
  source = source.replace(/const remainingWorkdays = \(\) => \{[\s\S]*?\n  \};/, 'const remainingWorkdays = () => ReconCycle.businessDays().filter(day => day >= today()).length;');
  source = patch(source, 'allStores.length*10-total', 'ReconCycle.december.goal-total');
  source = patch(source, "if(!p||!p.records||typeof p.records!=='object'||!p.cycle||!Number.isSafeInteger(p.count))", "if(!p||!p.records||p.cycle?.start!==ReconCycle.december.start||p.cycle?.end!==ReconCycle.december.end||!Number.isSafeInteger(p.count))");
  return source;
}

function project(source) {
  return source.replace(/const START=.*?;\n[\s\S]*?\n  function calendar/, 'const { december, businessDays } = root.ReconCycle;\n  const { start: START, end: END } = december;\n  function calendar');
}

const changes = {
  'original.html': executive, 'diaria.html': child, 'gestao.html': child, 'shared.js': shared, 'enhance.js': enhance, 'projection.js': project,
  'index.html': source => patch(patch(patch(source, '<script defer src="/enhance.js"></script>', `<script src="/ciclo.js?v=${version}"></script><script defer src="/enhance.js?v=${version}"></script>`),
    'Painel Executivo · Gestão Preditiva · 15 anos', 'Dezembro/2026 · ' + period + ' · Gestão Preditiva'),
    '<option value="Maria Fernanda">Maria Fernanda</option></select>', '<option value="Maria Fernanda">Maria Fernanda</option><option value="Aline Campista">Aline Campista</option></select>')
};

async function readBase(file) {
  if (process.env.RECON_BASE) return readFile(join(process.env.RECON_BASE, file), 'utf8');
  const response = await fetch(new URL(file, origin), { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error(file + ': HTTP ' + response.status);
  return response.text();
}

await mkdir(output, { recursive: true });
await Promise.all(files.map(async file => {
  const base = await readBase(file);
  const source = changes[file] ? changes[file](base) : base;
  if (file.endsWith('.js')) new Script(source, { filename: file });
  if (file.endsWith('.html')) for (const match of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc=|application\/json/i.test(match[1])) new Script(match[2], { filename: file });
  }
  await writeFile(join(output, file), source);
}));
await Promise.all(['ciclo.js', 'comparativo.js', 'ofensores.js'].map(file => copyFile(join(here, file), join(output, file))));
