(function (root) {
  'use strict';
  const cycle = typeof module === 'object' && module.exports ? require('./ciclo') : root.ReconCycle;
  const number = value => value.toLocaleString('pt-BR');
  const shortDate = day => cycle.format(day).slice(0, 5);

  function build({ records, archive, coveredThrough, day, stores, commercialRegions }) {
    const { december, dayIn, comparison, targets, regionTarget } = cycle;
    const monitored = stores.filter(store => commercialRegions.includes(store.region));
    const currentDates = Object.keys(records).filter(date => dayIn(date, december));
    const dayRows = dayIn(day, december) ? records[day] : undefined;
    const monthKnown = currentDates.length > 0 || Boolean(coveredThrough);
    const dayKnown = dayIn(day, december) && (Boolean(dayRows) || (coveredThrough && day <= coveredThrough));
    const monthOffenders = monthKnown
      ? monitored.filter(store => !currentDates.some(date => records[date][store.code] > 0)) : [];
    const dayOffenders = dayKnown ? monitored.filter(store => !(dayRows?.[store.code] > 0)) : [];
    const same = monthKnown && dayKnown && monthOffenders.length === dayOffenders.length &&
      monthOffenders.every((store, index) => store.code === dayOffenders[index].code);
    const first = comparison(records, archive, december.start, stores.map(store => store.code), coveredThrough);
    const lines = ['Michel, segue o radar de Reconquista.'];

    if (first.current !== null && first.previous !== null) {
      const magnitude = Math.abs(first.delta);
      const difference = magnitude === 0 ? 'mesmo volume' :
        number(magnitude) + (magnitude === 1 ? ' promessa a ' : ' promessas a ') + (first.delta > 0 ? 'mais' : 'menos');
      lines.push('', '1º dia útil — ' + number(first.previous) + ' promessas em ' + shortDate(first.equivalent) +
        ' e ' + number(first.current) + ' em ' + shortDate(december.start) + ' (' + difference + ').');
    }

    const basedOn = Object.entries(targets.storeCounts);
    const storesWithGoal = basedOn.reduce((total, [, count]) => total + count, 0);
    if (monthKnown) {
      const accumulated = selected => currentDates.reduce((total, date) =>
        total + selected.reduce((dayTotal, store) => dayTotal + (records[date][store.code] || 0), 0), 0);
      const daily = (goal, actual) => Math.ceil(Math.max(0, goal - actual) / targets.dailyBusinessDays);
      const regionalDaily = basedOn.map(([name, count]) =>
        name + ' ' + number(daily(regionTarget(name), accumulated(stores.filter(store => store.region === name)))) +
        '/dia (' + count + ' lojas)');
      lines.push('', '*Diária necessária com base em '+targets.dailyBusinessDays+' dias úteis*',
        'Grupo — *' + number(daily(december.goal, accumulated(stores))) + ' promessas por dia*.',
        regionalDaily.join(' · ') + '.', 'As diárias das coordenações foram arredondadas para cima separadamente.');
    }
    lines.push('', '*Lojas* — ' + storesWithGoal + ' com meta em dezembro. Com Coronel Fabriciano, são ' +
      (storesWithGoal + 1) + ' lojas previstas na rede. A inauguração está prevista para 07/12 e a unidade fica fora da meta do mês.');

    function list(heading, offenders, known) {
      lines.push('', '*' + heading + '*');
      if (!known) {
        lines.push('Sem fechamento confirmado para esse período.');
        return;
      }
      lines.push(offenders.length + ' de ' + monitored.length + ' lojas com apuração individual sem promessa registrada.');
      for (const region of commercialRegions) {
        const pending = offenders.filter(store => store.region === region);
        if (pending.length) lines.push(region + ' (' + pending.length + ') — ' + pending.map(store => store.name).join(', ') + '.');
      }
    }

    const previousHeading = 'Dia anterior ' + shortDate(day);
    if (same) list('Ofensores do mês e do dia anterior ' + shortDate(day), monthOffenders, true);
    else {
      list('Ofensores do mês', monthOffenders, monthKnown);
      list(previousHeading, dayOffenders, dayKnown);
    }
    const digital = stores.filter(store => store.region === 'Aline Campista')
      .reduce((total, store) => total + (dayRows?.[store.code] || 0), 0);
    if (dayKnown) lines.push('', 'Help Digital — ' + number(digital) +
      (digital === 1 ? ' promessa' : ' promessas') + ' em ' + shortDate(day) + ', com produção consolidada das duas lojas.');
    return lines.join('\n');
  }

  if (typeof module === 'object' && module.exports) module.exports = build;
  else root.buildReconOffendersMessage = build;
})(typeof window === 'undefined' ? this : window);
