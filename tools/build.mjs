// Writes profile/README.md from tools/ledger.json and each app's latest release.
// Run: node tools/build.mjs   (set GITHUB_TOKEN to avoid the anonymous rate limit)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ORG = 'crisptech';
const root = new URL('../', import.meta.url);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * One line of the ledger: the number (linked to where it was measured), then what it counts and the app in one
 * cell, so a phone can wrap it. A bare number is no name for a link, so each one is given a spoken name.
 */
export function row(entry, version) {
  const number = entry.source
    ? `<a href="${esc(entry.source)}" aria-label="${esc(`${entry.n} ${entry.what}, ${entry.name}: source`)}"><b>${esc(entry.n)}</b></a>`
    : `<b>${esc(entry.n)}</b>`;
  const href = entry.href ?? `https://github.com/${ORG}/${entry.repo}`;
  const small = [version, entry.note].filter(Boolean).join(', ');
  const app = `<a href="${esc(href)}">${esc(entry.name)}</a>${small ? ` <sub>${esc(small).replace(/ /g, '&nbsp;')}</sub>` : ''}`;
  return `<tr><td align="right">${number}</td><td>${esc(entry.what)} · ${app}</td></tr>`;
}

export function render(ledger, versions) {
  const rows = ledger.map((e) => row(e, versions[e.repo]));
  return `<a href="https://crisptech.dev"><img src="assets/nothing-extra.svg" width="100%" alt="Crisp Tech. A contribution graph with all 366 squares filled; the ones that are not needed fall away and the 161 left shrink into a thin line that writes NOTHING EXTRA. Independent software for Windows."></a>

Independent software for Windows.

<table>
${rows.join('\n')}
</table>

<sub>Each number links to where it was measured or counted.</sub>

[Website](https://crisptech.dev) · [Games](https://games.crisptech.dev) · [X](https://x.com/crisptechdev) · [Discord](https://discord.gg/dRMRGCG9Fk) · [Sponsor](https://github.com/sponsors/luciertanner)
`;
}

/** The latest release's version without its leading "v", or undefined when the repo has no release. */
export async function latest(repo, fetcher = fetch) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'profile-build' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetcher(`https://api.github.com/repos/${ORG}/${repo}/releases/latest`, { headers });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`${repo}: GitHub answered ${res.status}`);
  const tag = (await res.json()).tag_name;
  if (!/^v?\d+(\.\d+)*$/.test(tag)) throw new Error(`${repo}: unexpected release tag "${tag}"`);
  return tag.replace(/^v/, '');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ledger = JSON.parse(readFileSync(new URL('tools/ledger.json', root), 'utf8'));
  const versions = {};
  // Any failed lookup stops here, so a bad day at GitHub never writes a page without versions.
  for (const e of ledger) if (e.repo) versions[e.repo] = await latest(e.repo);
  const out = render(ledger, versions);
  const file = new URL('profile/README.md', root);
  const changed = readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== out;
  if (changed) writeFileSync(file, out);
  console.log(changed ? 'profile/README.md updated' : 'profile/README.md already current');
}
