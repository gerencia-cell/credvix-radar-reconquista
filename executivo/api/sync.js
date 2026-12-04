const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { december, november, dayIn } = require('../ciclo');
const codes = new Set('53743 53744 53752 53755 53760 53764 53913 55329 56891 56892 57330 51545 51832 53742 53749 53761 53763 54465 55467 55711 56395 56620 54371 54389 54407 54415 54838 56679 56960 56961 57372 57380 55634'.split(' '));
const key = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const isoToday = now => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(now);

function asDay(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return new Date((Math.floor(value) - 25569) * 86400000).toISOString().slice(0, 10);
  const text = String(value ?? '').trim();
  const match = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  const iso = match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : text.slice(0, 10);
  const date = new Date(iso + 'T12:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso ? iso : null;
}

function snapshot(period, dateColumn, now) {
  return { cycle: { start: period.start, end: period.end }, syncedAt: now.toISOString(), records: {}, count: 0,
    convertedPromises: 0, convertedByDate: {}, coveredThrough: null, source: 'Google Sheets / PROMESSAS DIÁRIAS', dateColumn,
    criteria: 'Adesão única por ciclo, data da promessa no ciclo; inclui promessas convertidas. Elegíveis e não elegíveis.' };
}

function aggregate(rows, now = new Date()) {
  const at = rows.slice(0, 35).findIndex(row => row.map(key).includes('coadesao') && row.map(key).includes('nofranquia'));
  if (at < 0) throw Error('SCHEMA');
  const headers = rows[at].map(key);
  const col = names => names.map(name => headers.indexOf(name)).find(index => index >= 0) ?? -1;
  const date = col(['dtultimapromessa', 'dtpromessa', 'datadapromessavaleparaareconquista', 'datapromessa']);
  const store = col(['nofranquia', 'codigoloja', 'codloja']);
  const id = col(['coadesao']);
  const status = col(['statusclienteatual', 'statusatual']);
  if ([date, store, id, status].some(index => index < 0)) throw Error('SCHEMA');
  const current = snapshot(december, rows[at][date], now);
  const archive = snapshot(november, rows[at][date], now);
  const seen = new Map([[current, new Set()], [archive, new Set()]]);
  const today = isoToday(now);
  for (const row of rows.slice(at + 1)) {
    const day = asDay(row[date]);
    const code = String(row[store] ?? '').match(/\b\d{5}\b/)?.[0];
    const identity = String(row[id] ?? '').trim();
    const state = key(row[status]);
    if (!day || day > today || !codes.has(code) || !identity || !['promessa', 'fdrepromessa', 'reconquista'].includes(state)) continue;
    const target = dayIn(day, december) ? current : dayIn(day, november) ? archive : null;
    if (!target || seen.get(target).has(identity)) continue;
    seen.get(target).add(identity);
    const daily = target.records[day] ??= {};
    daily[code] = (daily[code] || 0) + 1;
    target.count++;
    if (state === 'reconquista') {
      target.convertedPromises++;
      target.convertedByDate[day] = (target.convertedByDate[day] || 0) + 1;
    }
    if (!target.coveredThrough || day > target.coveredThrough) target.coveredThrough = day;
  }
  return { ...current, archive };
}

// Pinned to the deployment that closed November, outside the production alias.
const archiveURL = 'https://credvix-reconquista-executivo-15anos-hrvqn4gys-comercial25.vercel.app/api/sync';
const extractFile = path.join(__dirname, 'extrator-validado.json');
const extract = fs.existsSync(extractFile) ? JSON.parse(fs.readFileSync(extractFile, 'utf8')) : null;
let archiveCache, token, tokenUntil = 0, cached, inFlight, loadedAt = 0;

function withValidatedExtract(live, fallback) {
  const records = { ...live.records };
  const convertedByDate = { ...live.convertedByDate };
  const confirmedExtractDays = [];
  const total = row => Object.values(row || {}).reduce((sum, n) => sum + n, 0);
  for (const [day, values] of Object.entries(fallback?.records || {})) {
    if (total(records[day]) >= total(values)) continue;
    records[day] = values;
    convertedByDate[day] = fallback.convertedByDate?.[day] || 0;
    confirmedExtractDays.push(day);
  }
  return { ...live, records, convertedByDate, confirmedExtractDays,
    count: Object.values(records).reduce((sum, row) => sum + total(row), 0),
    convertedPromises: total(convertedByDate),
    coveredThrough: Object.keys(records).sort().at(-1) || null };
}
async function archivedNovember() {
  if (archiveCache) return archiveCache;
  const archiveFile = path.join(__dirname, 'novembro.json');
  if (fs.existsSync(archiveFile)) return archiveCache = JSON.parse(fs.readFileSync(archiveFile, 'utf8'));
  const response = await fetch(archiveURL, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error('ARCHIVE');
  const archive = await response.json();
  if (archive.cycle?.start !== november.start || archive.cycle?.end !== november.end || !archive.records || !Number.isSafeInteger(archive.count)) throw Error('ARCHIVE');
  return archiveCache = archive;
}

async function accessToken() {
  if (token && Date.now() < tokenUntil) return token;
  const email = process.env.GOOGLE_CLIENT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!email || !privateKey || !process.env.GOOGLE_SHEET_ID) throw Error('CONFIG');
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const iat = Math.floor(Date.now() / 1000);
  const audience = 'https://oauth2.googleapis.com/token';
  const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: audience, iat, exp: iat + 3600 });
  const assertion = unsigned + '.' + crypto.sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url');
  const response = await fetch(audience, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error('AUTH');
  const result = await response.json();
  if (!result.access_token) throw Error('AUTH');
  tokenUntil = Date.now() + Math.max(0, (Number(result.expires_in) || 3600) - 120) * 1000;
  return token = result.access_token;
}

async function load() {
  const auth = await accessToken();
  const range = encodeURIComponent("'PROMESSAS DIÁRIAS'!A:Z");
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(process.env.GOOGLE_SHEET_ID)}/values/${range}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`;
  const response = await fetch(url, { headers: { Authorization: 'Bearer ' + auth }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    if (response.status === 401) tokenUntil = 0;
    throw Error('SHEETS');
  }
  const result = await response.json();
  if (!Array.isArray(result.values)) throw Error('SCHEMA');
  return aggregate(result.values);
}

async function refresh() {
  const [live, archived] = await Promise.allSettled([load(), archivedNovember()]);
  if (live.status === 'rejected') {
    if (!cached) throw live.reason;
    return { ...cached, liveWarning: 'Consulta automática indisponível. Exibindo o último dado confirmado.' };
  }
  if (archived.status === 'fulfilled') live.value.archive = archived.value;
  loadedAt = Date.now();
  return cached = withValidatedExtract(live.value, extract);
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  try {
    let value = cached;
    if (!cached || Date.now() - loadedAt >= 30000) {
      inFlight ||= refresh().finally(() => { inFlight = null; });
      value = await inFlight;
    }
    return req.method === 'HEAD' ? res.status(200).end() : res.status(200).json(value);
  } catch (error) {
    console.error('RECON_SYNC', ['CONFIG', 'AUTH', 'SHEETS', 'SCHEMA'].includes(error.message) ? error.message : 'UNAVAILABLE');
    if (req.method === 'HEAD') return res.status(503).end();
    return res.status(503).json({ error: 'Consulta automática indisponível. O painel mantém os registros locais.' });
  }
}

module.exports = handler;
module.exports.aggregate = aggregate;
module.exports.withValidatedExtract = withValidatedExtract;
