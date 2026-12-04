import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Script } from 'node:vm';

const origin = 'https://credvix-reconquista-executivo-15anos-hrvqn4gys-comercial25.vercel.app/';
const here = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.RECON_OUTPUT || join(here, 'public');
const period = '03/12/2026 a 06/01/2027';
const version = '20261204c';
const files = ['index.html', 'original.html', 'diaria.html', 'gestao.html', 'shared.js', 'enhance.js', 'projection.js', 'diaria.css'];
const table = (name, id) => `<div class="cv-table"><table><caption>${name}</caption><thead><tr><th scope="col">${name}</th><th scope="col">Ciclo atual</th><th scope="col">Novembro</th><th scope="col">Variação</th><th scope="col">Resultado</th></tr></thead><tbody id="${id}"></tbody></table></div>`;
const comparisonSection = `
<section id="cycleCompare" class="report-section">
  <div class="section-head"><div><h2>COMPARATIVO POR <em>DIA ÚTIL</em></h2>
  <p>Promessas do ciclo atual e de novembro na mesma posição do ciclo. O primeiro dia útil compara 03/12/2026 com 05/11/2026. Sábados, domingos e feriados nacionais ficam fora.</p></div></div>
  <div class="cv-compare-body">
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
    </style><script>document.documentElement.classList.add('cv-cycle-loading');setTimeout(()=>document.documentElement.classList.remove('cv-cycle-loading'),4000)</script><style>`);
  source = patch(source, '<script src="/shared.js?v=20261119"></script>', `<script src="/ciclo.js?v=${version}"></script><script src="/shared.js?v=${version}"></script><script src="/comparativo.js?v=${version}"></script>`);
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
}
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
  return patch(changePeriod(source), section, comparisonSection + '\n' + section);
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
  'index.html': source => patch(patch(source, '<script defer src="/enhance.js"></script>', `<script src="/ciclo.js?v=${version}"></script><script defer src="/enhance.js?v=${version}"></script>`),
    'Painel Executivo · Gestão Preditiva · 15 anos', 'Dezembro/2026 · ' + period + ' · Gestão Preditiva')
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
await Promise.all(['ciclo.js', 'comparativo.js'].map(file => copyFile(join(here, file), join(output, file))));
