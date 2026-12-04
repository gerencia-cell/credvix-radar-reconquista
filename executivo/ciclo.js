(function (root) {
  'use strict';
  const alineStores = ['Credvix Cariacica', 'Credvix Vila Velha'];
  const storeCounts = { Marielen: 11, Daielly: 11, 'Maria Fernanda': 10, 'Aline Campista': alineStores.length };
  const storesWithTarget = Object.values(storeCounts).reduce((sum, count) => sum + count, 0);
  const plannedStores = [{ name: 'Coronel Fabriciano', opening: '2026-12-07' }];
  const network = { storesWithTarget, plannedStores, total: storesWithTarget + plannedStores.length };
  const targets = { minimum: 310, perStore: 10, marginPercent: 20, dailyBusinessDays: 19, alineStores, storeCounts };
  targets.promisesPerStore = targets.perStore * (100 + targets.marginPercent) / 100;
  const regionTarget = region => targets.promisesPerStore * (storeCounts[region] || 0);
  const december = { label: 'Dezembro/2026', start: '2026-12-03', end: '2027-01-06',
    goal: Object.keys(storeCounts).reduce((sum, region) => sum + regionTarget(region), 0) };
  const november = { label: 'Novembro/2026', start: '2026-11-05', end: '2026-12-02' };
  const holidays = new Set(['2026-11-20', '2026-12-25', '2027-01-01']);
  const dayIn = (date, period) => date >= period.start && date <= period.end;
  const format = date => date.split('-').reverse().join('/');
  function businessDays(start = december.start, end = december.end) {
    const result = [];
    for (const day = new Date(start + 'T12:00:00Z'); day <= new Date(end + 'T12:00:00Z'); day.setUTCDate(day.getUTCDate() + 1)) {
      const iso = day.toISOString().slice(0, 10);
      if (![0, 6].includes(day.getUTCDay()) && !holidays.has(iso)) result.push(iso);
    }
    return result;
  }
  const currentDays = businessDays();
  const priorDays = businessDays(november.start, november.end);
  function defaultComparisonDate(records, coveredThrough, today) {
    const covered = currentDays.filter(day => day <= today && (day <= coveredThrough || Object.keys(records?.[day] || {}).length > 0));
    return covered.at(-1) || currentDays[0];
  }
  function comparison(records, archive, date, codes, coveredThrough) {
    const index = currentDays.indexOf(date);
    const equivalent = priorDays[index];
    const count = (rows, day) => codes.reduce((sum, code) => sum + (rows?.[day]?.[code] || 0), 0);
    const current = index >= 0 ? count(records, date) : null;
    const previous = equivalent && archive?.coveredThrough >= equivalent ? count(archive.records, equivalent) : null;
    const known = index >= 0 && (coveredThrough >= date || Object.keys(records?.[date] || {}).length > 0);
    const delta = known && previous !== null ? current - previous : null;
    const status = delta === null ? 'Sem comparação' : delta > 0 ? 'Crescimento' : delta < 0 ? 'Queda' : 'Estagnação';
    return { current: known ? current : null, previous, delta, status, equivalent, ordinal: index + 1 };
  }
  const api = { december, november, network, targets, regionTarget, dayIn, format, businessDays, defaultComparisonDate, comparison };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ReconCycle = api;
})(typeof window === 'undefined' ? this : window);
