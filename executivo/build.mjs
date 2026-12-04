import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Script } from 'node:vm';
import campaign from './ciclo.js';

const origin = 'https://credvix-reconquista-executivo-15anos-hrvqn4gys-comercial25.vercel.app/';
const here = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.RECON_OUTPUT || join(here, 'public');
const period = '03/12/2026 a 06/01/2027';
const version = '20261204k';
const { network, targets, regionTarget, december } = campaign;
const files = ['index.html', 'original.html', 'diaria.html', 'gestao.html', 'shared.js', 'enhance.js', 'projection.js', 'diaria.css'];
const table = (name, id) => `<div class="cv-table"><table><caption>${name}</caption><thead><tr><th scope="col">${name}</th><th scope="col">Ciclo atual</th><th scope="col">Novembro</th><th scope="col">Variação</th><th scope="col">Resultado</th></tr></thead><tbody id="${id}"></tbody></table></div>`;
const comparisonSection = `
<section id="cycleCompare" class="report-section">
  <div class="section-head"><div><h2>COMPARATIVO POR <em>DIA ÚTIL</em></h2>
  <p>Promessas do ciclo atual e de novembro na mesma posição do ciclo. O primeiro dia útil compara 03/12/2026 com 05/11/2026. Sábados, domingos e feriados nacionais ficam fora.</p></div></div>
  <div class="cv-compare-body">
    <div class="cv-share-actions"><button type="button" class="btn primary" id="copyOffenders" disabled>Copiar ofensores para WhatsApp</button></div>
    <section class="cv-first-day" id="firstDayComparison" aria-label="Primeiro dia útil dos dois ciclos"></section>
    <label>Data do ciclo atual <input id="compareDay" type="date" min="2026-12-03" max="2027-01-06"></label>
    <label>Coordenação das lojas <select id="compareCoord"><option value="">Todas</option><option>Marielen</option><option>Daielly</option><option>Maria Fernanda</option><option>Aline Campista</option></select></label>
    <p id="comparePeriod" aria-live="polite"></p>
    ${table('Coordenação', 'compareRegions')}
    <div id="compareResultFilters" class="cv-result-filters" role="group" aria-label="Filtrar lojas por resultado">
      <button type="button" data-result="" aria-pressed="true" aria-controls="compareStores">Todas</button>
      <button type="button" data-result="Queda" aria-pressed="false" aria-controls="compareStores">Queda</button>
      <button type="button" data-result="Crescimento" aria-pressed="false" aria-controls="compareStores">Crescimento</button>
      <button type="button" data-result="Estagnação" aria-pressed="false" aria-controls="compareStores">Estagnação</button>
    </div>
    <p id="compareStoreCount" role="status"></p>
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

const goalsDigital = `<aside class="cv-digital-targets" aria-label="Metas das lojas da Aline Campista"><h3>Aline Campista · 20 efetivações · ${regionTarget('Aline Campista')} promessas planejadas</h3><ul>${targets.alineStores.map(name => `<li><strong>${name}</strong> · ${targets.perStore} efetivações · ${targets.promisesPerStore} promessas</li>`).join('')}</ul><small>A produção recebida em Help Digital aparece consolidada para a coordenação.</small></aside>`;
const networkPanel = `<aside class="cv-digital-targets" id="networkStores" aria-label="Lojas da rede"><h3>${network.total} lojas previstas na rede</h3><p>${network.storesWithTarget} lojas com meta em dezembro.</p><ul>${network.plannedStores.map(store => `<li><strong>${store.name}</strong> · inauguração prevista para ${campaign.format(store.opening)} · fora da meta de dezembro.</li>`).join('')}</ul></aside>`;

function executiveGoals(source) {
  const notice = source.match(/<div class="notice">META:.*?<\/div>/)?.[0];
  const targetsByRegion = Object.keys(targets.storeCounts).map(name => `${name} <strong>${regionTarget(name)}</strong>`).join(' · ');
  source = patch(source, notice, `<div class="notice">META DA EMPRESA · <strong>${targets.minimum} RECONQUISTAS EFETIVADAS</strong><br>META OPERACIONAL · <strong>${december.goal} PROMESSAS</strong> (+${targets.marginPercent}% sobre a meta de cada coordenação) · ${targetsByRegion}. Cada loja tem meta de <strong>${targets.perStore} efetivações</strong> e referência de <strong>${targets.promisesPerStore} promessas</strong>. Fonte oficial: Gestão Preditiva · PROMESSAS DIÁRIAS. Atualização automática a cada 60 segundos.</div>`);
  source = patch(source, 'const regionTarget=region=>STORES.filter(s=>s.region===region).reduce((sum,s)=>sum+(storeGoal(s)||0),0);', 'const regionTarget=ReconCycle.regionTarget;');
  source = patch(source, "const exemptStore=code=>code==='57330';", "const exemptStore=code=>STORES.some(store=>store.code===code&&store.name==='Coronel Fabriciano');");
  source = patch(source, 'return GROUP.includes(v.region)?10:null;', 'return GROUP.includes(v.region)?ReconCycle.targets.promisesPerStore:null;');
  source = source.replaceAll("isD?' <span>Digital</span>':' <span>/'+regionTarget(reg)+'</span>'", "' <span>/'+regionTarget(reg)+'</span>'")
    .replaceAll("isD?'Acompanhamento adicional':'Faltam '+nf(missing)+' promessas'", "'Faltam '+nf(missing)+' promessas'")
    .replaceAll("isD?(value>0?100:0):value/regionTarget(reg)*100", 'value/regionTarget(reg)*100')
    .replaceAll("isD?'Conta na meta geral':pct(value,regionTarget(reg))+' da meta'", "pct(value,regionTarget(reg))+' da meta'")
    .replaceAll("reg==='Aline Campista'?'Digital · acompanhamento':'Meta '", "'Meta '")
    .replaceAll("region==='Aline Campista'?'Digital · sem meta própria':'Meta regional '+regionTarget(region)+' promessas'", "'Meta regional '+regionTarget(region)+' promessas'")
    .replaceAll('const goal=a.digital?null:regionTarget(a.r);', 'const goal=regionTarget(a.r);')
    .replaceAll("r.digital?' | Digital, conta na meta geral':'/'+regionTarget(r.r)+' | faltam '+nf(Math.max(0,regionTarget(r.r)-r.n))", "'/'+regionTarget(r.r)+' | faltam '+nf(Math.max(0,regionTarget(r.r)-r.n))")
    .replaceAll('Number(a.digital)-Number(b.digital)||', '')
    .replaceAll('DIGITAL · SEM META PRÓPRIA', 'DIGITAL · 2 LOJAS × 12 PROMESSAS')
    .replaceAll('DIGITAL SEM META PRÓPRIA', 'DIGITAL · META 24 PROMESSAS')
    .replaceAll('Digital sem meta definida', 'produção consolidada de 2 lojas · 12 promessas por loja')
    .replaceAll('Digital sem meta individual', 'Produção consolidada')
    .replaceAll('sem meta própria', 'com meta operacional de 24')
    .replaceAll('31 LOJAS COM META · GLÓRIA ISENTA · DIGITAL', `${network.total} LOJAS PREVISTAS · ${network.storesWithTarget} COM META`)
    .replaceAll('31 LOJAS COM COBRANÇA · GLÓRIA ISENTA', '32 LOJAS COM PRODUÇÃO INDIVIDUAL')
    .replaceAll('Inclui Help Digital · meta de 310', 'Inclui Help Digital · plano de 408 promessas')
    .replaceAll('RUMO ÀS <em>310 RECONQUISTAS', 'RUMO ÀS <em>408 PROMESSAS')
    .replaceAll('Meta 310</p>', 'Meta de 408 promessas</p>')
    .replaceAll('>270 <span style="color:#fa8317">MARCO MÍNIMO</span> · 310 META GERAL', '>310 <span style="color:#fa8317">EFETIVAÇÕES · META DA EMPRESA</span> · 408 PROMESSAS')
    .replaceAll('270 é o marco mínimo da campanha. A meta geral é de 310 reconquistas, com 10 por loja com cobrança.', 'O BMG apura a meta da empresa de 310 efetivações. O plano de 408 promessas aplica 20% sobre a meta-base de cada coordenação.')
    .replaceAll('MARCO MÍNIMO DE 270 PROJETADO. O objetivo final é de 310 reconquistas.', 'A PROJEÇÃO ALCANÇOU A META OPERACIONAL DE 408 PROMESSAS.')
    .replaceAll('Glória e Digital fora da classificação comercial.', 'O ranking por loja usa produção individual. Help Digital aparece consolidado.')
    .replaceAll('Meta por loja com cobrança: 10 reconquistas · Glória isenta', 'Referência por loja · 12 promessas para 10 efetivações')
    .replaceAll('Glória não participa da cobrança. Digital acompanha separadamente.', 'Help Digital é acompanhado em conjunto.')
    .replaceAll('10 LOJAS COM COBRANÇA · 10 POR LOJA · GLÓRIA ISENTA', '11 LOJAS × 12 PROMESSAS')
    .replaceAll('11 LOJAS COM COBRANÇA · 10 POR LOJA', '11 LOJAS × 12 PROMESSAS')
    .replaceAll('10 LOJAS COM COBRANÇA · 10 POR LOJA', '10 LOJAS × 12 PROMESSAS')
    .replaceAll('10 com cobrança · 10 por loja · Glória isenta', '12 promessas por loja')
    .replaceAll('11 lojas · 10 por loja', '12 promessas por loja')
    .replaceAll('10 lojas · meta 10', '12 promessas por loja')
    .replaceAll("s.code==='57330'?'ISENTA':s.goal", 's.goal')
    .replaceAll("Glória sem cobrança. Digital em acompanhamento separado. Valores do acumulado.", "Help Digital em acompanhamento consolidado. Valores do acumulado.")
    .replaceAll("Glória isenta quando aplicável", "12 promessas por loja")
    .replaceAll("GLÓRIA ISENTA · ", "");
  source = source.replaceAll('p>=270', 'p>=GROUP_TARGET')
    .replaceAll('actual>=270', 'actual>=GROUP_TARGET')
    .replaceAll("' / 270 promessas projetadas'", "' / '+GROUP_TARGET+' promessas projetadas'")
    .replaceAll("(actual>=GROUP_TARGET?'marco mínimo alcançado em promessas':'faltam '+(270-actual)+' para o marco mínimo')", "(actual>=GROUP_TARGET?'meta operacional alcançada':'faltam '+(GROUP_TARGET-actual)+' para a meta operacional')")
    .replaceAll('p/270*100', 'p/GROUP_TARGET*100')
    .replaceAll('Math.max(0,270-p)', 'Math.max(0,GROUP_TARGET-p)')
    .replaceAll("' promessas projetadas para 270.'", "' promessas projetadas para '+GROUP_TARGET+'.'")
    .replaceAll('Projeção atingiu o marco mínimo. Meta geral: 310 reconquistas.', 'Projeção atingiu a meta operacional de promessas.')
    .replaceAll("percent=isDigital?(v?100:0):v/target*100", "percent=v/target*100")
    .replaceAll("if(!isDigital)printLine(g,'/'+target,x+97,y+163,20,'#606168',900);\n  else printLine(g,'DIGITAL',x+96,y+161,18,'#606168',900);", "printLine(g,'/'+target,x+97,y+163,20,'#606168',900);")
    .replaceAll("isDigital?'Acompanhamento adicional':'Faltam '+nf(miss)+' promessas'", "'Faltam '+nf(miss)+' promessas'")
    .replaceAll("isDigital?'CONTA NA META GERAL':pct(v,target)+' DA META'", "pct(v,target)+' DA META'")
    .replace(/let parts=\[\];\n  if\(region==='Marielen'\)[\s\S]*?else parts=\['ACOMPANHAMENTO DIGITAL','CONTA NA META GERAL'\];/,
      "const parts=[ReconCycle.targets.storeCounts[region]+' LOJAS × '+ReconCycle.targets.promisesPerStore+' PROMESSAS','META OPERACIONAL '+target];")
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
    .cv-result-filters{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0}
    .cv-result-filters button{font:inherit;font-size:13px;font-weight:700;min-height:36px;padding:6px 13px;background:#fff;color:#333b43;border:1px solid #cdd1d5;border-radius:7px;cursor:pointer}
    .cv-result-filters button[aria-pressed=true]{background:#fff1e4;border-color:#b95413;color:#833908}
    .cv-result-filters button:focus-visible{outline:2px solid #b95413;outline-offset:2px}
    #compareStoreCount{color:#535b65;margin:8px 0}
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
  $('copyOffenders').disabled = !(liveSnapshot?.archive || Recon.archived());
}
$('copyOffenders').addEventListener('click', () => copyText(buildReconOffendersMessage({
  records: data, archive: liveSnapshot?.archive ?? Recon.archived(), coveredThrough: liveSnapshot?.coveredThrough,
  day: prevDay(today()), stores: STORES, commercialRegions: GROUP
})));
$('compareResultFilters').addEventListener('click', event => {
  const button = event.target.closest('button[data-result]');
  if (!button) return;
  for (const filter of $('compareResultFilters').querySelectorAll('button')) {
    filter.setAttribute('aria-pressed', String(filter === button));
  }
  refreshComparison();
});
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
  source = patch(source, 'required=Math.max(0,Math.ceil((goal-ac)/Math.max(1,remaining)))',
    'dailyDays=ReconCycle.targets.dailyBusinessDays,required=Math.max(0,Math.ceil((goal-ac)/dailyDays))');
  source = patch(source, 'return{date,goal,ac,elapsed,remaining,prior', 'return{date,goal,ac,elapsed,remaining,dailyDays,prior');
  source = patch(source, "' | Faltam '+st.remaining+' dias úteis'", "' | Base de '+st.dailyDays+' dias úteis'");
  source = patch(source, "s.remaining+' dias úteis, incluindo a data de referência'", "s.dailyDays+' dias úteis como base de cálculo'");
  source = patch(source, "'Para chegar a 100% no prazo, distribuir o saldo em '+s.remaining+' dias úteis.", "'A diária usa o saldo dividido por '+s.dailyDays+' dias úteis.");
  return patch(changePeriod(executiveGoals(source)), section, networkPanel + '\n' + goalsDigital + '\n' + comparisonSection + '\n' + section);
}

function shared(source) {
  source = patch(source, "const start = '2026-11-05', end = '2026-12-02', liveKey = 'credvix_reconquista_official_snapshot_v1', manualKey = 'credvix_reconquista_provisional_v1';",
    "const { december, november, targets, dayIn } = ReconCycle;\n  const { start, end } = december;\n  const priorKey = 'credvix_reconquista_official_snapshot_v1', liveKey = 'credvix_reconquista_official_snapshot_202612', manualKey = 'credvix_reconquista_provisional_v1';");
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
  source = source.replace(/function days\(\) \{[\s\S]*?\n  \}/, 'function days() { return targets.dailyBusinessDays; }');
  source = patch(source, 'try { return validate(JSON.parse(localStorage.getItem(liveKey))); }',
    "try { const saved = JSON.parse(localStorage.getItem(liveKey)); if (saved?.cycle?.start === start && saved.cycle.end === '2026-12-31') saved.cycle.end = end; return validate(saved); }");
  source = patch(source, "const goal = s => { const code = s.code ?? s[0], region = s.region ?? s[2]; return code === '57330' || region === 'Aline Campista' ? 0 : 10; };",
    "const goal = s => { const name = s.name ?? s[1], region = s.region ?? s[2]; return region === 'Aline Campista' || name === 'Coronel Fabriciano' ? 0 : ReconCycle.targets.promisesPerStore; };");
  source = source.replaceAll(' Glória fora da cobrança.', ' Help Digital consolidado.');
  source = patch(source, 'return { start, end, today, validate, cached, compose,', 'return { start, end, today, validate, cached, archived, saveManual, compose,');
  return changePeriod(source);
}

function child(source) {
  source = source.replaceAll('270 é o marco mínimo', '310 é o mínimo de efetivações da empresa')
    .replaceAll('Meta de <b>10 reconquistas por loja com cobrança</b>, totalizando <b>310</b>', 'Referência de <b>12 promessas por loja para 10 efetivações</b>, totalizando <b>408 promessas</b>')
    .replaceAll('A unidade Glória está <b>fora da cobrança</b> por estar sem equipe. ', '')
    .replaceAll('31 lojas × 10 · marco mínimo de 270', '34 lojas × 12 promessas · empresa: 310 efetivações')
    .replaceAll('Para atingir a meta de 310', 'Para atingir a meta operacional de 408')
    .replaceAll('Meta geral de 310', 'Meta operacional de 408 promessas')
    .replaceAll('id="target">310<', 'id="target">408<')
    .replaceAll('Meta de 10 reconquistas por loja com cobrança. Marielen 100, Daielly 110 e Maria Fernanda 100. O consolidado soma 310 e o marco mínimo é 270. Glória isenta. Help Digital soma na meta geral e segue sem cobrança própria.', 'Meta-base de 10 efetivações por loja. Com a margem de 20%, as metas operacionais são Marielen 132, Daielly 132, Maria Fernanda 120 e Aline Campista 24. O consolidado soma 408 promessas. Help Digital aparece agrupado.')
    .replaceAll('Glória fora da cobrança; ', '')
    .replaceAll(' · Glória isenta', '')
    .replaceAll('pela meta de 10 por loja', 'pela meta operacional de 12 promessas por loja')
    .replaceAll('s.total>=270', 's.total>=ReconCycle.december.goal')
    .replaceAll('Marco atingido em promessas', 'Meta operacional de promessas atingida')
    .replaceAll('(270-s.total)', '(ReconCycle.december.goal-s.total)')
    .replaceAll('promessas para o marco mínimo', 'promessas para a meta operacional')
    .replaceAll('target=regions.reduce((n,r)=>n+r.target,0)', 'target=ReconCycle.december.goal')
    .replaceAll('target=group.reduce((a,r)=>a+r.target,0)', 'target=ReconCycle.december.goal');
  source = source.replace('function getDays(){return ReconProjection.calendar(Recon.today()).remaining}', 'function getDays(){return Recon.days()}')
    .replace("const days=()=>Math.max(1,Math.min(31,parseInt($('days').value,10)||8));", 'const days=()=>Recon.days();')
    .replace("$('days').addEventListener('change',()=>{const d=days();$('days').value=d;localStorage.setItem('credvix_reconquista_dias_v1',d);render()});", '')
    .replace('DIAS ÚTEIS RESTANTES</label>', 'BASE DA DIÁRIA (DIAS ÚTEIS)</label>')
    .replace('DIAS DE ATUAÇÃO</label>', 'BASE DA DIÁRIA (DIAS ÚTEIS)</label>')
    .replace('id="days" type="number" min="1" max="31" value="8"', 'id="days" type="number" value="19" readonly')
    .replace('id="days" type="number" min="0" max="31" value="0"', 'id="days" type="number" value="19"')
    .replace('<small id="daysHelp">até 02/12 · incluindo hoje</small>', '<small id="daysHelp">Base fixa da diária</small>')
    .replaceAll('dias úteis para atuar, incluindo hoje', 'dias úteis na base da diária')
    .replaceAll('dias úteis restantes, incluindo hoje · exclui 20/11', 'dias úteis na base da diária')
    .replace("cal.remaining+' para atuar'", "cal.remaining+' restantes no calendário'")
    .replaceAll("s.days+' dias para atuar", "s.days+' dias na base da diária");
  source = source.replace("return {rows,regions,total,commercial,digital,target,", `const alineTarget=ReconCycle.regionTarget('Aline Campista');
 const alineMissing=Math.max(0,alineTarget-digital);
 regions.push({name:'Aline Campista',promises:digital,target:alineTarget,missing:alineMissing,daily:null,projection:ReconProjection.project(digital,alineTarget,reference,dataThrough)});
 return {rows,regions,total,commercial,digital,target,`)
    .replace("const target=ReconCycle.december.goal;return {all,ranked,group", `const target=ReconCycle.december.goal;
 const alineTarget=ReconCycle.regionTarget('Aline Campista'), alineCount=all.find(x=>x.code==='55634').count, alineMissing=Math.max(0,alineTarget-alineCount);
 group.push({name:'Aline Campista',rows:[],storeCount:ReconCycle.targets.alineStores.length,count:alineCount,target:alineTarget,missing:alineMissing,daily:Math.ceil(alineMissing/d),pct:Math.round(100*alineCount/alineTarget)});
 return {all,ranked,group`)
    .replace("g.rows.length+' LOJAS", "(g.storeCount??g.rows.length)+' LOJAS")
    .replace('</main>', networkPanel + goalsDigital + '</main>');
  return changePeriod(patch(source, '<script src="/shared.js?v=20261119"></script>',
    `<script src="/ciclo.js?v=${version}"></script><script src="/shared.js?v=${version}"></script>`))
    .replaceAll('/projection.js?v=20261119-projecao', '/projection.js?v=' + version);
}

function enhance(source) {
  source = patch(source, "const SHEET_KEY = 'credvix_reconquista_official_snapshot_v1';", "const SHEET_KEY = 'credvix_reconquista_official_snapshot_202612';");
  source = source.replace(/const remainingWorkdays = \(\) => \{[\s\S]*?\n  \};/, 'const remainingWorkdays = () => today() <= ReconCycle.december.end ? ReconCycle.targets.dailyBusinessDays : 0;');
  source = patch(source, "' dias úteis restantes':'Ciclo encerrado'", "' dias úteis na base da diária':'Ciclo encerrado'");
  source = patch(source, 'allStores.length*10-total', 'ReconCycle.december.goal-total');
  source = patch(source, '56891 56892 51545', '56891 56892 57330 51545');
  source = patch(source, "if(!p||!p.records||typeof p.records!=='object'||!p.cycle||!Number.isSafeInteger(p.count))", "if(!p||!p.records||p.cycle?.start!==ReconCycle.december.start||p.cycle?.end!==ReconCycle.december.end||!Number.isSafeInteger(p.count))");
  return source;
}

function project(source) {
  source = source.replace(/const START=.*?;\n[\s\S]*?\n  function calendar/, 'const { december, businessDays, targets } = root.ReconCycle;\n  const { start: START, end: END } = december;\n  function calendar');
  return patch(source, 'daily:c.remaining?Math.ceil(missing/c.remaining):null', 'daily:c.active?Math.ceil(missing/targets.dailyBusinessDays):null');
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
