import { chromium } from 'playwright';
import { createInterface } from 'node:readline/promises';
import { course, catalog, stag, save, forget } from './session.mjs';
import { signInSite, closedWindow, LoginError } from './sign-in.mjs';

if (process.argv.includes('--forget')) {
  forget();
  console.log('Local session removed. Stop any running server to clear its memory.');
} else {
  const terminal = createInterface({input:process.stdin, output:process.stdout});
  const browser = await chromium.launch({channel:'msedge', headless:false});
  try {
    const context = await browser.newContext();
    for (const [site, url] of [['Courseware',course], ['STAG',catalog]]) {
      await signInSite(context,terminal,site,url);
    }
    const student = (await terminal.question('Your own STAG student number (osCislo), or blank to disable personal queries: ')).trim().toUpperCase();
    if (!browser.isConnected()) throw closedWindow();
    if (student && !/^[A-Z0-9]{3,20}$/.test(student)) throw new LoginError('Invalid student number.');
    const cookies = [];
    for (const url of [course,stag]) {
      const host = new URL(url).hostname;
      const selected = (await context.cookies(url)).filter(c =>
        c.domain.replace(/^\./,'') === host || (host === 'stag-ws.zcu.cz' && c.name === 'WSCOOKIE'));
      if (!selected.length) throw new LoginError('No session cookies for ' + host);
      cookies.push(...selected.map(c => ({...c, domain:host, secure:true})));
    }
    save({student,cookies});
    console.log('Saved for your Windows account. Restart the ZCU Courseware and STAG MCP server.');
  } catch (error) {
    if (!browser.isConnected() || /Target page, context or browser has been closed/.test(error.message)) {
      error = closedWindow();
    }
    console.error(error instanceof LoginError ? error.message : 'Login failed. Check Edge, your connection and Windows session storage.');
    console.error('No new session saved.');
    process.exitCode = 1;
  } finally {
    terminal.close();
    await browser.close();
  }
}

