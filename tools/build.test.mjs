import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { row, render, latest } from './build.mjs';
import { narrow } from './narrow.mjs';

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
  assert.match(html, /<a href="https:\/\/example\.com\/a" aria-label="0, source for Crisp browser"><b>0<\/b><\/a>/);
  assert.match(html, /<a href="https:\/\/github\.com\/crisptech\/crisp-browser">Crisp browser<\/a> <sub>0\.22\.0,&nbsp;developer&nbsp;preview<\/sub>/);
});

test('a row without a release or a source still renders', () => {
  const html = row({ n: '??', what: 'release date', name: 'Farther', href: 'https://games.crisptech.dev/' }, undefined);
  assert.match(html, /<td align="right"><b>\?\?<\/b><\/td><td width="760">release date · <a /);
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

test('no two number links share a spoken name', () => {
  const names = render(ledger, {}).match(/aria-label="[^"]+"/g);
  assert.equal(names.length, ledger.filter((e) => e.source).length);
  assert.equal(new Set(names).size, names.length);
});

test('every line says what kind of thing the app is, or its name does', () => {
  const by = Object.fromEntries(ledger.map((e) => [e.name, e.what]));
  assert.match(by.FrameKeep, /screen recorder/);
  assert.match(by.Latheport, /file converter/);
  assert.match(by.ChildLock, /keyboard/);
});

test('a number link does not repeat the line it sits in', () => {
  const names = render(ledger, {}).match(/aria-label="[^"]+"/g);
  for (const e of ledger) assert.ok(!names.some((n) => n.includes(e.what)), e.name);
});

test('GitHub already shows the tagline above the page, so the page does not say it again in text', () => {
  assert.doesNotMatch(render(ledger, {}).replace(/<[^>]+>/g, ''), /Independent software/);
});

test('no app is described with the same programs as another', () => {
  for (const word of ['Blender', 'Calibre']) assert.equal(ledger.filter((e) => e.what.includes(word)).length, 1, word);
});

const read = (name) => readFileSync(new URL(`../profile/assets/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const wide = read('nothing-extra.svg');

test('small screens get their own picture, and it is the one built from the wide one', () => {
  assert.match(render(ledger, {}), /<source media="\(max-width: 1011px\)" srcset="assets\/nothing-extra-narrow\.svg">/);
  assert.equal(read('nothing-extra-narrow.svg'), narrow(wide));
});

test('the small picture keeps every square and every letter, stops like the wide one, and has no tiny labels', () => {
  const small = narrow(wide), n = (s, re) => (s.match(re) ?? []).length;
  for (const re of [/class="f f/g, /class="k d/g, / gk d/g, /class="w"/g]) assert.equal(n(small, re), n(wide, re), String(re));
  assert.equal(n(small, /class="f f/g) + n(small, /class="k d/g), 366);
  assert.doesNotMatch(small, /<text|infinite/);
  assert.match(small, /prefers-reduced-motion:reduce/);
});
