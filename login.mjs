import { chromium } from 'playwright';
import { createInterface } from 'node:readline/promises';
import { course, catalog, stag, save, forget } from './session.mjs';

if (process.argv.includes('--forget')) {
  forget();
  console.log('Local session removed. Stop any running server to clear its memory.');
} else {
  const terminal = createInterface({input:process.stdin, output:process.stdout});
  const browser = await chromium.launch({channel:'msedge', headless:false});
  try {
    const context = await browser.newContext();
    for (const [site, url] of [['Courseware',course], ['STAG',catalog]]) {
      const page = await context.newPage();
      await page.goto(url, {waitUntil:'domcontentloaded', timeout:60000});
      await terminal.question('Use Login in the ' + site + ' tab, complete university sign-in and leave the tab open. Press Enter here when done. ');
      if (new URL(page.url()).origin !== new URL(url).origin ||
          await page.locator('a[title="User login"], a[href*="/saml/login"], a[href^="/ws/login"]').count()) {
        throw new Error(site + ' still appears signed out. No session saved.');
      }
    }
    const student = (await terminal.question('Your own STAG student number (osCislo), or blank to disable personal queries: ')).trim().toUpperCase();
    if (student && !/^[A-Z0-9]{3,20}$/.test(student)) throw new Error('Invalid student number.');
    const cookies = [];
    for (const url of [course,stag]) {
      const host = new URL(url).hostname;
      const selected = (await context.cookies(url)).filter(c =>
        c.domain.replace(/^\./,'') === host || (host === 'stag-ws.zcu.cz' && c.name === 'WSCOOKIE'));
      if (!selected.length) throw new Error('No session cookies for ' + host);
      cookies.push(...selected.map(c => ({...c, domain:host, secure:true})));
    }
    save({student,cookies});
    console.log('Saved for your Windows account. Restart the ZCU MCP server.');
  } finally {
    terminal.close();
    await browser.close();
  }
}

