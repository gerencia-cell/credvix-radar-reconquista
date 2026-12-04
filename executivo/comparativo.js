window.renderReconComparison = function ({ records, snapshot, date, stores, regions }) {
  const root = document.getElementById('cycleCompare');
  if (!root) return;
  const { comparison, format } = window.ReconCycle;
  const dayField = root.querySelector('#compareDay');
  if (dayField.value !== date) dayField.value = date;
  const archive = snapshot?.archive ?? window.Recon.archived();
  const read = codes => comparison(records, archive, date, codes, snapshot?.coveredThrough);
  const all = read(stores.map(store => store.code));
  const regionCodes = name => stores.filter(store => store.region === name).map(store => store.code);
  const firstDate = window.ReconCycle.december.start;
  const first = codes => comparison(records, archive, firstDate, codes, snapshot?.coveredThrough);
  const firstTotal = first(stores.map(store => store.code));
  const visual = root.querySelector('#firstDayComparison');
  visual.replaceChildren();
  const element = (type, value, parent = visual) => {
    const node = document.createElement(type);
    if (value !== null) node.textContent = value;
    parent.append(node);
    return node;
  };
  const signed = value => value > 0 ? '+' + value : String(value);
  element('h3', '1º dia útil · promessas do grupo');
  const chart = element('div', null);
  chart.className = 'cv-first-day-plot';
  const ceiling = Math.max(1, firstTotal.previous || 0, firstTotal.current || 0);
  for (const [day, value, current] of [[firstTotal.equivalent, firstTotal.previous, false], [firstDate, firstTotal.current, true]]) {
    const column = element('div', null, chart);
    element('div', format(day), column);
    element('strong', value ?? '—', column);
    const bar = element('div', null, column);
    bar.className = 'cv-first-day-bar';
    if (current) bar.dataset.current = '';
    bar.setAttribute('aria-hidden', 'true');
    element('span', null, bar).style.width = ((value ?? 0) / ceiling * 100) + '%';
  }
  const magnitude = Math.abs(firstTotal.delta);
  const difference = magnitude === 0 ? 'Mesmo volume' :
    magnitude + (magnitude === 1 ? ' promessa a ' : ' promessas a ') + (firstTotal.delta > 0 ? 'mais' : 'menos');
  element('p', firstTotal.delta === null ? 'Aguardando registros para calcular a variação.' : difference);
  const summaries = element('div', null);
  summaries.className = 'cv-first-day-regions';
  for (const region of regions) {
    const result = first(regionCodes(region));
    const card = element('div', null, summaries);
    element('b', region, card);
    element('span', (result.previous ?? '—') + ' → ' + (result.current ?? '—') + ' · ' +
      (result.delta === null ? result.status : signed(result.delta) + ' · ' + result.status), card);
  }
  element('p', 'Volume registrado em todas as lojas.');
  const message = !all.ordinal ? 'Selecione um dia útil do ciclo atual.'
    : !all.equivalent ? 'Novembro encerrou antes desse dia útil do ciclo.'
    : all.current === null ? 'Aguardando dados do ciclo atual para a data selecionada.'
    : all.previous === null ? 'Aguardando o histórico de novembro para a data correspondente.'
    : 'Variação no número de promessas registradas entre as duas datas.';
  root.querySelector('#comparePeriod').textContent = [
    all.ordinal && (all.ordinal + 'º dia útil'), format(date), all.equivalent && format(all.equivalent), message
  ].filter(Boolean).join(' · ');
  function addRow(parent, label, values) {
    const row = parent.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    row.insertCell().textContent = values.current ?? '—';
    row.insertCell().textContent = values.previous ?? '—';
    row.insertCell().textContent = values.delta === null ? '—' : (values.delta > 0 ? '+' : '') + values.delta;
    const status = row.insertCell();
    status.textContent = values.status;
    status.dataset.change = values.delta > 0 ? 'up' : values.delta < 0 ? 'down' : 'neutral';
  }
  const selected = root.querySelector('#compareCoord').value;
  const regionRows = root.querySelector('#compareRegions');
  const storeRows = root.querySelector('#compareStores');
  regionRows.replaceChildren();
  storeRows.replaceChildren();
  addRow(regionRows, 'Grupo · todas as lojas', all);
  for (const region of regions) {
    addRow(regionRows, region, read(regionCodes(region)));
  }
  const selectedResult = root.querySelector('#compareResultFilters [aria-pressed="true"]').dataset.result;
  let shown = 0;
  for (const store of stores.filter(store => !selected || store.region === selected)) {
    const result = read([store.code]);
    if (selectedResult && result.status !== selectedResult) continue;
    addRow(storeRows, store.code + ' · ' + store.name, result);
    shown++;
  }
  root.querySelector('#compareStoreCount').textContent = shown === 1 ? '1 resultado exibido' : shown + ' resultados exibidos';
  if (!shown) {
    const empty = storeRows.insertRow().insertCell();
    empty.colSpan = 5;
    empty.textContent = 'Nenhuma loja corresponde aos filtros.';
  }
  const archiveField = root.querySelector('#archiveDay');
  const archiveStatus = root.querySelector('#archiveStatus');
  const archiveRows = root.querySelector('#archiveStores');
  if (!archive) {
    archiveStatus.textContent = 'Aguardando o histórico sincronizado.';
    return;
  }
  const chosen = archiveField.value;
  const dates = Object.keys(archive.records).sort().reverse();
  if (dates.join(',') !== archiveField.dataset.dates) {
    archiveField.replaceChildren(...dates.map(day => new Option(format(day), day)));
    archiveField.dataset.dates = dates.join(',');
    if (dates.includes(chosen)) archiveField.value = chosen;
  }
  archiveStatus.textContent = archive.count + ' promessas no ciclo de 05/11 a 02/12/2026.';
  archiveRows.replaceChildren();
  for (const store of stores) {
    const total = archive.records[archiveField.value]?.[store.code] || 0;
    if (!total) continue;
    const row = archiveRows.insertRow();
    row.insertCell().textContent = store.code + ' · ' + store.name;
    row.insertCell().textContent = store.region;
    row.insertCell().textContent = total;
  }
};
