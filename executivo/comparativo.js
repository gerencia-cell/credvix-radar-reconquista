window.renderReconComparison = function ({ records, snapshot, date, stores, regions }) {
  const root = document.getElementById('cycleCompare');
  if (!root) return;
  const { comparison, format } = window.ReconCycle;
  const dayField = root.querySelector('#compareDay');
  if (dayField.value !== date) dayField.value = date;
  const archive = snapshot?.archive ?? window.Recon.archived();
  const read = codes => comparison(records, archive, date, codes, snapshot?.coveredThrough);
  const all = read(stores.map(store => store.code));
  const message = !all.ordinal ? 'Selecione um dia útil do ciclo atual.'
    : !all.equivalent ? 'Novembro encerrou antes desse dia útil do ciclo.'
    : all.current === null ? 'Aguardando dados do ciclo atual para a data selecionada.'
    : all.previous === null ? 'Aguardando o histórico de novembro para a data correspondente.'
    : 'Variação no número de promessas registradas entre as duas datas.';
  root.querySelector('#comparePeriod').textContent = [
    all.ordinal && (all.ordinal + 'º dia útil'), format(date), all.equivalent && format(all.equivalent), message
  ].filter(Boolean).join(' · ');
  function addRow(parent, label, codes) {
    const row = parent.insertRow();
    const values = read(codes);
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
  for (const region of regions) {
    addRow(regionRows, region, stores.filter(store => store.region === region && store.code !== '57330').map(store => store.code));
  }
  for (const store of stores.filter(store => !selected || store.region === selected)) {
    addRow(storeRows, store.code + ' · ' + store.name, [store.code]);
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
