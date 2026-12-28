import { parse } from 'parse5';
import { course, stag } from './session.mjs';

export class ReadError extends Error {}

// Catalogue descriptions are data only. They never extend the callable operations.
export function serviceDescriptions(html) {
  const services = [];
  function collect(node, cells) {
    if (node.tagName === 'table') cells = [];
    const value = node.value ?? (node.childNodes || []).map(child => collect(child,cells)).join(' ');
    if (node.tagName === 'td' || node.tagName === 'th') cells.push(value.replace(/\s+/g,' ').trim());
    if (node.tagName === 'table' && cells.includes('GET')) {
      const path = cells.find(s => /^\/ws\/services\/rest2\/[\w-]+\/[\w-]+$/.test(s));
      const i = cells.findIndex(s => /^(Comment|Komentář|Popis)$/i.test(s));
      if (path) services.push({path,description:i < 0 ? '' : cells[i+1]});
    }
    return value;
  }
  collect(parse(html),[]);
  if (!services.length) throw new ReadError('STAG catalogue unavailable. Check your login.');
  return services;
}

// Explicit subset of the ZČU REST2 catalogue. No caller-supplied path, identity or extra arguments.
export const operations = {
  currentTerm: ['kalendar/getAktualniObdobiInfo', ''],
  calendar: ['kalendar/getHarmonogramRoku', 'rok'],
  courseInfo: ['predmety/getPredmetInfo', 'katedra! zkratka! rok lang'],
  literature: ['predmety/getLiteraturaPredmetu', 'katedra! zkratka! rok lang'],
  courseSchedule: ['rozvrhy/getRozvrhByPredmet', 'katedra! zkratka! rok semestr lang'],
  myCourses: ['predmety/getPredmetyByStudent', 'semestr! rok lang', true],
  mySchedule: ['rozvrhy/getRozvrhByStudent', 'rok semestr lang', true],
  myGrades: ['znamky/getZnamkyByStudent', 'rok semestr', true],
  myExamDates: ['terminy/getTerminyProStudenta', 'lang', true],
  myStudy: ['student/getStudentInfo', 'rok lang', true]
};
const patterns = {
  rok: /^20\d\d$/, semestr: /^(ZS|LS)$/, lang: /^(cs|en)$/,
  katedra: /^[A-Z0-9_-]{1,12}$/, zkratka: /^[A-Z0-9_-]{1,20}$/
};
export function stagUrl(operation, params, student) {
  if (!Object.hasOwn(operations,operation)) throw new ReadError('Unsupported STAG operation.');
  const [path, spec, personal] = operations[operation];
  const url = new URL('services/rest2/' + path, stag);
  url.searchParams.set('outputFormat','JSON');
  if (personal) {
    if (!student) throw new ReadError('Personal reads disabled. Run npm run login with your student number.');
    url.searchParams.set('osCislo',student);
    url.searchParams.set('stagUser',student);
  }
  const allowed = spec.replaceAll('!','').split(' ');
  for (const [key,value] of Object.entries(params)) {
    if (!allowed.includes(key) || !Object.hasOwn(patterns,key) || !patterns[key].test(value))
      throw new ReadError('Invalid argument. See stag_catalog.');
    url.searchParams.set(key,value);
  }
  for (const field of spec.split(' ')) {
    if (field.endsWith('!') && !url.searchParams.has(field.slice(0,-1)))
      throw new ReadError('Required: ' + field.slice(0,-1));
  }
  return url.href;
}

const root = new URL(course);
const renderKeys = new Set(['pc_phs','pc_windowid','pc_publicnavigationalstatechanges','pc_phase',
  'pc_type','pc_navigationalstate','navigace','Fakulta','Katedra','Predmet','fakulta','katedra','predmet']);
function allowedLink(href, base) {
  let url;
  try { url = new URL(href,base); } catch { return; }
  if (url.origin !== root.origin || url.username || url.password) return;
  url.hash = '';
  if (url.pathname === '/CoursewarePortlets2/DownloadDokumentu' && /^\?id=\d+$/.test(url.search))
    return {kind:'document',url:url.href};
  if (!/^\/portal\/studium\/courseware(?:\/[\w.-]+)*\/?$/.test(url.pathname)) return;
  if (url.search) {
    const keys = [...url.searchParams.keys()];
    if (url.searchParams.get('pc_phase') !== 'render' || new Set(keys).size !== keys.length ||
        keys.some(k => !renderKeys.has(k))) return;
  }
  return {kind:'page',url:url.href};
}

// Parse static markup only. Never run scripts, submit forms or load subresources.
export function extract(html,base,register) {
  const links = new Map(), chunks = [];
  let login = false;
  function walk(node) {
    const tag = node.tagName;
    if (['script','style','noscript','template','input','button','select','textarea','svg'].includes(tag)) return;
    if (node.nodeName === '#text') chunks.push(node.value.replace(/\s+/g,' '));
    const attrs = Object.fromEntries((node.attrs || []).map(a => [a.name,a.value]));
    if ('hidden' in attrs || /display\s*:\s*none/i.test(attrs.style || '')) return;
    const start = chunks.length;
    for (const child of node.childNodes || []) walk(child);
    if (tag === 'a' && attrs.href && !attrs.href.startsWith('#')) {
      if (attrs.href.includes('/saml/login')) login = true;
      const link = allowedLink(attrs.href,base);
      if (link && !links.has(link.url)) {
        const label = attrs['data-realname'] || chunks.slice(start).join('').trim() || attrs.title;
        if (label) links.set(link.url,{label,kind:link.kind,id:register(link)});
      }
    }
    if (['p','br','li','div','tr','h1','h2','h3','section'].includes(tag)) chunks.push('\n');
    if (tag === 'td' || tag === 'th') chunks.push(' | ');
  }
  walk(parse(html));
  return {session:login ? 'Public view. Run npm run login for private pages.' : 'No login prompt detected',
    links:[...links.values()],text:chunks.join('').replace(/[ \t]+/g,' ').replace(/ *\n[ \n]*/g,'\n').trim()};
}

export function limitedGet(context, now = Date.now) {
  let busy = false, next = 0, calls = [];
  const denied = new Set();
  return async url => {
    const origin = new URL(url).origin;
    if (denied.has(origin)) throw new ReadError('Site paused after denial or throttling. Do not retry; check access manually.');
    calls = calls.filter(t => now()-t < 3600000);
    if (busy || now() < next || calls.length >= 30)
      throw new ReadError('Local read limit: one at a time, 5 seconds apart, 30 per hour. Do not loop.');
    busy = true;
    calls.push(now());
    let response;
    try {
      response = await context.get(url,{maxRedirects:0,maxRetries:0,timeout:20000});
      const status = response.status();
      if ([401,403,429].includes(status) || status >= 500) denied.add(origin);
      if (status !== 200) throw new ReadError('HTTP ' + status + '. No retries or redirects. Check login and permissions manually.');
      return {type:response.headers()['content-type'] || '', body:await response.body()};
    } finally {
      next = now()+5000;
      busy = false;
      await response?.dispose();
    }
  };
}

