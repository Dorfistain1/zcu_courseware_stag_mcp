import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { extract, limitedGet, stagUrl } from './reads.mjs';
import { course, stag } from './session.mjs';

test('only approved read operations and fixed personal identity', () => {
  const url = new URL(stagUrl('myCourses',{semestr:'ZS'},'TESTSTUDENT1'));
  assert.equal(url.searchParams.get('osCislo'),'TESTSTUDENT1');
  assert.equal(url.searchParams.get('stagUser'),'TESTSTUDENT1');
  assert.equal(url.pathname,'/ws/services/rest2/predmety/getPredmetyByStudent');
  assert.throws(()=>stagUrl('myCourses',{semestr:'ZS',osCislo:'TESTSTUDENT2'},'TESTSTUDENT1'));
  assert.throws(()=>stagUrl('myGrades',{}));
  assert.throws(()=>stagUrl('myCourses',{},'TESTSTUDENT1'));
  assert.throws(()=>stagUrl('courseInfo',{katedra:'TEST',zkratka:'*'}));
  assert.throws(()=>stagUrl('logout',{}));
  assert.throws(()=>stagUrl('constructor',{}));
});

test('static Courseware links exclude external URLs, actions, secrets and hidden markup', () => {
  const html = `<script>secret</script><div style="display:none">expired</div>
    <a href="/portal/studium/courseware/example/abc.html">ABC</a>
    <a href="?pc_phase=render&pc_windowid=123">faculty</a>
    <a href="/CoursewarePortlets2/DownloadDokumentu?id=42">notes.pdf</a>
    <a href="//example.org/portal/studium/courseware">outside</a>
    <a href="?pc_phase=action">delete</a><a href="?pc_phase=render&token=secret">other</a>
    <a href="/saml/login?ticket=secret">Login</a><input value="secret">`;
  const result = extract(html,course,()=> 'opaque');
  assert.deepEqual(result.links.map(l=>l.label),['ABC','faculty','notes.pdf']);
  assert.doesNotMatch(JSON.stringify(result),/secret|expired/);
  assert.match(result.session,/Public/);
});

function mock(status) {
  const calls = [];
  let time = 0;
  const get = limitedGet({async get(url,options) {
    calls.push({url,options});
    return {status:()=>status,dispose:async()=>{},headers:()=>({}),body:async()=>Buffer.from('ok')};
  }},()=>time);
  return {calls,get,advance:()=>{time+=5100;}};
}

test('no redirects or retries; denial or throttling pauses the site',async()=>{
  for (const status of [302,401,403,429,503]) {
    const m=mock(status);
    await assert.rejects(m.get(course),/HTTP/);
    assert.equal(m.calls[0].options.maxRedirects,0);
    assert.equal(m.calls[0].options.maxRetries,0);
    m.advance();
    if (status !== 302) await assert.rejects(m.get(course),/paused/);
    assert.equal(m.calls.length,1);
  }
});

test('both sites share concurrency, cooldown and hourly limits',async()=>{
  const m=mock(200);
  const first=m.get(course);
  await assert.rejects(m.get(stag),/limit/);
  await first;
  await assert.rejects(m.get(stag),/limit/);
  for(let i=1;i<30;i++){m.advance();await m.get(course);}
  m.advance();
  await assert.rejects(m.get(stag),/limit/);
  assert.equal(m.calls.length,30);
});

test('real MCP stdio handshake, local catalog and invalid requests without network',async()=>{
  const client = new Client({name:'offline-test',version:'1'});
  const transport = new StdioClientTransport({command:process.execPath,args:['server.mjs'],
    env:{LOCALAPPDATA:process.cwd()+'/node_modules/.test-empty'}});
  try {
    await client.connect(transport);
    const {tools}=await client.listTools();
    assert.equal(tools.length,4);
    assert.ok(tools.every(t=>t.annotations.readOnlyHint));
    const result=await client.callTool({name:'stag_catalog',arguments:{}});
    assert.match(result.content[0].text,/mySchedule/);
    for(const [name,args] of [['stag_read',{operation:'myGrades'}],['courseware_page',{id:'https://example.com'}]]) {
      const error=await client.callTool({name,arguments:args});
      assert.equal(error.isError,true);
    }
  } finally {await client.close();}
});

