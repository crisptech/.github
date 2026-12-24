import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { row, render, latest } from './build.mjs';

const ledger = JSON.parse(readFileSync(new URL('./ledger.json', import.meta.url), 'utf8'));
const reply = (status, body) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });

test('every ledger line has a number, what it counts and somewhere to go', () => {
  for (const e of ledger) {
    assert.ok(e.n && e.what && e.name, JSON.stringify(e));
    assert.ok(e.repo || e.href, `${e.name} needs a repo or a link`);
    if (e.source) assert.match(e.source, /^https:\/\//);
  }
});

test('only a number that is not known yet may go without a source', () => {
  for (const e of ledger) if (!e.source) assert.equal(e.n, '??', `${e.name} has a number and no source`);
});

test('no em-dashes in what visitors read', () => {
  assert.doesNotMatch(render(ledger, {}), /\u2014/);
});

test('a row shows the version and the note in small print', () => {
  const html = row({ n: '0', what: 'x', name: 'Crisp browser', repo: 'crisp-browser', note: 'developer preview', source: 'https://example.com/a' }, '0.22.0');
  assert.match(html, /<a href="https:\/\/example\.com\/a"><b>0<\/b><\/a>/);
  assert.match(html, /<a href="https:\/\/github\.com\/crisptech\/crisp-browser">Crisp browser<\/a> <sub>0\.22\.0, developer preview<\/sub>/);
});

test('a row without a release or a source still renders', () => {
  const html = row({ n: '??', what: 'release date', name: 'Farther', href: 'https://games.crisptech.dev/' }, undefined);
  assert.match(html, /<td align="right"><b>\?\?<\/b><\/td><td>release date · <a /);
  assert.doesNotMatch(html, /<sub>/);
});

test('text from the ledger cannot break the markup', () => {
  assert.match(row({ n: '<1', what: 'a & b', name: 'X', repo: 'x' }, undefined), /&lt;1.*a &amp; b/);
});

test('the page has one row per ledger line', () => {
  assert.equal(render(ledger, {}).match(/<tr>/g).length, ledger.length);
});

test('latest strips the v, returns nothing for no release, and refuses anything else', async () => {
  assert.equal(await latest('a', reply(200, { tag_name: 'v4.1.0' })), '4.1.0');
  assert.equal(await latest('a', reply(404, {})), undefined);
  await assert.rejects(latest('a', reply(403, {})), /403/);
  await assert.rejects(latest('a', reply(200, { tag_name: 'nightly' })), /unexpected/);
});
