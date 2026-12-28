import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const course = 'https://courseware.zcu.cz/portal/studium/courseware';
export const stag = 'https://stag-ws.zcu.cz/ws/';
export const catalog = stag + 'web?addr=all&pp_locale=en&pp_page=serviceList&pp_reqType=render&selectedTyp=REST';

const folder = join(process.env.LOCALAPPDATA || homedir(), 'ZcuReader');
const file = join(folder, 'session.bin');

// Windows DPAPI, current user. Never put credentials on a command line.
export function protect(input, decrypt = false) {
  const script = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Security
    $bytes = [Convert]::FromBase64String([Console]::In.ReadToEnd())
    $result = [Security.Cryptography.ProtectedData]::${decrypt ? 'Unprotect' : 'Protect'}($bytes, $null, 'CurrentUser')
    [Console]::Write([Convert]::ToBase64String($result))`;
  return Buffer.from(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
    { input: input.toString('base64'), windowsHide: true, stdio: ['pipe','pipe','ignore'] }).toString(), 'base64');
}

export function save(session) {
  mkdirSync(folder, {recursive:true});
  writeFileSync(file, protect(Buffer.from(JSON.stringify(session))));
}

export function load() {
  try {
    return JSON.parse(protect(readFileSync(file), true));
  } catch (e) {
    if (e.code === 'ENOENT') return { cookies: [] };
    throw new Error('Cannot open local session. Run npm run login again.');
  }
}

export function forget() {
  rmSync(file, {force:true});
}

