import test from 'node:test';
import assert from 'node:assert/strict';
import { signInSite } from './sign-in.mjs';
import { course, catalog } from './session.mjs';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

test('STAG accepts the signed-in header despite login links, but not anonymous pages', {
  skip: !existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
}, async t=>{
  const browser = await chromium.launch({channel:'msedge',headless:true});
  t.after(()=>browser.close());
  const context = await browser.newContext({serviceWorkers:'block'});
  const signedIn = '<header>Logged user: TEST <a href="/ws/logout">Logout</a></header>';
  const login = '<a title="User login" href="/ws/login">Login</a>';
  await context.route('**/*',route=>route.fulfill({contentType:'text/html',body:login}));
  let prompts=0;
  await signInSite(context,{question:async message=>{
    ++prompts;
    assert.ok(prompts<=2,message);
    if(prompts===2) await context.pages()[0].setContent(signedIn+'<div hidden>'+login+'</div>');
  }},'STAG',catalog);
  assert.equal(prompts,2);
  await signInSite(context,{question:async()=>{
    assert.ok(++prompts<=5);
    const page=context.pages().at(-1);
    if(prompts===3) {
      await context.pages()[0].close();
      await page.goto('https://example.org/ws/web');
      await page.setContent(signedIn);
    } else if (prompts===4) {
      await page.goto(catalog);
      await page.setContent('<div hidden>'+signedIn+'</div>Anonymous user Login');
    } else {
      await page.setContent(signedIn+login);
    }
  }},'STAG',catalog);
  assert.equal(prompts,5);
});

function fixture() {
  const state = {connected:true, prompts:0, visits:0};
  const tab = (url=course) => ({
    url:()=>url, isClosed:()=>false, goto:async()=>{state.visits++;},
    locator:()=>({count:async()=>0})
  });
  const original = tab();
  const pages = [original];
  const context = {
    browser:()=>({isConnected:()=>state.connected}),
    newPage:async()=>original, pages:()=>[...pages]
  };
  const run = answer => signInSite(context,{question:async()=>answer(++state.prompts)},'Courseware',course);
  return {state,tab,original,pages,run};
}

test('sign-in accepts a replacement tab in the same Edge context', async()=>{
  const {run,original,pages,tab,state}=fixture();
  await run(()=>{
    original.isClosed=()=>true;
    pages.splice(0,1,tab());
  });
  assert.equal(state.prompts,1);
  assert.equal(state.visits,1);
});

test('closed browser or missing tabs give actionable instructions',async()=>{
  for (const disconnected of [true,false]) {
    const {run,pages,state}=fixture();
    await assert.rejects(run(()=>{
      state.connected=!disconnected;
      pages.length=0;
    }),/npm\.cmd run login/);
  }
});

test('tab closing mid-check does not discard another signed-in tab',async()=>{
  const {run,original,pages,tab}=fixture();
  original.locator=()=>({count:async()=>{
    original.isClosed=()=>true;
    throw new Error('locator.count: Target page, context or browser has been closed');
  }});
  await run(()=>pages.unshift(tab()));
});

test('early Enter waits for manual confirmation, without another navigation',async()=>{
  const {run,original,pages,tab,state}=fixture();
  await run(n=>{
    assert.ok(n<=2);
    original.locator=()=>({count:async()=>n===1 ? 1 : 0});
    if(n===1) pages.push(tab('https://example.org/'));
  });
  assert.equal(state.prompts,2);
  assert.equal(state.visits,1);
});
