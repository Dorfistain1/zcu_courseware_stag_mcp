import { catalog } from './session.mjs';

const loginLinks = 'a[title="User login"], a[href*="/saml/login"]';

// STAG can retain login links after sign-in. Check the visible account
// banner instead. Only the boolean leaves Edge, not the account text.
function hasStagSession(page) {
  return page.evaluate(() => {
    const header = (document.body?.innerText ?? '').slice(0, 1500).replace(/\s+/g,' ');
    return /(?:Logged user|Přihlášený uživatel|Přihlášen)\s*:\s*\S.{0,150}?(?:\bLog\s*out\b|Odhlásit)/iu.test(header);
  });
}

export class LoginError extends Error {}

export function closedWindow() {
  return new LoginError('The login window or its tabs closed before saving. Run npm.cmd run login again and leave Edge open until it closes automatically.');
}

export async function signInSite(context, terminal, site, url) {
  const page = await context.newPage();
  await page.goto(url, {waitUntil:'domcontentloaded', timeout:60000});
  const expected = new URL(url);
  const isStag = url === catalog;
  let prompt = 'Sign in to ' + site + ' in the new Edge window. Leave Edge open and press Enter here once you are back on ' + site + '. ';
  for (;;) {
    await terminal.question(prompt);
    if (!context.browser().isConnected()) throw closedWindow();

    // SSO may finish in a different tab. Inspect only this login context,
    // newest first, and never repeat the navigation or submit a login.
    for (const candidate of context.pages().reverse()) {
      if (candidate.isClosed()) continue;
      const before = candidate.url();
      const current = new URL(before);
      if (current.origin !== expected.origin) continue;
      if (current.pathname !== expected.pathname &&
          (isStag || !current.pathname.startsWith(expected.pathname + '/'))) continue;
      try {
        const signedIn = isStag ? await hasStagSession(candidate) : !(await candidate.locator(loginLinks).count());
        if (signedIn && !candidate.isClosed() && candidate.url() === before) return;
      } catch (error) {
        if (!context.browser().isConnected()) throw closedWindow();
        if (/Execution context was destroyed/.test(error.message)) continue;
        if (!candidate.isClosed() && !/Target page, context or browser has been closed/.test(error.message)) throw error;
      }
    }
    if (!context.pages().some(tab => !tab.isClosed())) throw closedWindow();
    prompt = isStag
      ? 'Waiting for the STAG service list to show Logged user and Logout in this Edge window. Press Enter to check again or Ctrl+C to cancel. '
      : 'No signed-in Courseware page found. In the same Edge window, finish sign-in or reopen the tab (Ctrl+Shift+T). Press Enter to check again or Ctrl+C to cancel. ';
  }
}
