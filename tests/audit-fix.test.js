'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { audit } = require('../plugins/appforge/lib/reference-audit.js');

function fixture() {
  return JSON.parse(`{
    "kind": "web",
    "sources": [{
      "id": "focus-guide",
      "kind": "web",
      "title": "Keyboard navigation guide",
      "url": "https://example.org",
      "locator": "Focus indicators, figure 3",
      "observation": "The focus outline is three pixels wide."
    }],
    "inventory": {"menu/focus/outline-width": "3px"},
    "rules": [{
      "keys": ["menu/focus/outline-width"],
      "values": ["3px"],
      "sources": ["focus-guide"],
      "reason": "Match the documented keyboard focus outline."
    }]
  }`);
}

function passes(record) {
  assert.deepEqual(audit(record), { passed: true, issues: [] });
}

function rejectsUrl(record, index) {
  const result = audit(record);
  assert.deepEqual(Object.keys(result).sort(), ['issues', 'passed']);
  assert.equal(result.passed, false, `Accepted ${JSON.stringify(record.sources[index].url)}`);
  assert.ok(Array.isArray(result.issues));
  for (const issue of result.issues) {
    assert.equal(typeof issue, 'string');
    assert.ok(issue.trim().length > 0);
  }
  const path = `sources[${index}].url`;
  assert.ok(result.issues.some(issue => issue.includes(path)),
    `Missing ${path} diagnostic in ${JSON.stringify(result.issues)}`);
  return result.issues;
}

const malformed = [
  'https:example.org',
  'https:/example.org',
  'http:example.org',
  'http:/example.org',
  'https:///example.org',
  'http:///example.org',
  'https:////example.org/path',
  'HtTpS:///example.org',
  'https://',
  'http://?query=example.org',
  'https://#example.org',
  String.raw`https:\example.org`,
  String.raw`https:\\example.org`,
  String.raw`http:\\example.org`,
  String.raw`https:/\example.org`,
  String.raw`https:\/example.org`,
  String.raw`https://\example.org`,
  String.raw`http://\example.org/path`
];

for (const url of malformed) {
  test(`reject malformed source authority ${JSON.stringify(url)}`, () => {
    const record = fixture();
    passes(record);
    record.sources[0].url = url;
    rejectsUrl(record, 0);
  });
}

const valid = [
  'http://example.org',
  'https://example.org',
  'HtTp://Docs.Example.org:8080/navigation/focus?mode=keyboard#outline',
  'hTtPs://Example.ORG:8443/a%20b/reference?state=focus&size=3#figure-3',
  'https://[2001:db8::1]',
  'HTTP://[::1]:8080/guide?section=focus#example',
  'HtTpS://[2001:db8::42]:9443/docs/focus?width=3#outline',
  'https://example.org//guide?next=https://example.org/page#focus'
];

for (const url of valid) {
  test(`accept absolute source URL ${url}`, () => {
    const record = fixture();
    record.sources[0].url = url;
    passes(record);
  });
}

function combinedFixture() {
  const record = fixture();
  record.sources.push(JSON.parse(`{
    "id": "outline-study",
    "kind": "art",
    "title": "Outline study",
    "url": "https://art.example.org/study",
    "locator": "Plate 4",
    "observation": "The outline remains distinct from the fill."
  }`));
  record.rules[0].sources.push('outline-study');
  return record;
}

test('malformed supplemental URL identifies its actual index and preserves valid native usage', () => {
  const record = combinedFixture();
  passes(record);
  record.sources[1].url = 'https:///art.example.org/study';
  const issues = rejectsUrl(record, 1);
  assert.ok(!issues.some(issue => issue.includes('sources[0].url')));
  assert.ok(!issues.some(issue => /native/i.test(issue)));
  record.sources[1].url = 'https://art.example.org/study';
  passes(record);
});

test('a referenced native source with a malformed URL cannot satisfy native usage', () => {
  const record = combinedFixture();
  passes(record);
  record.sources[0].url = 'https:example.org';
  const issues = rejectsUrl(record, 0);
  assert.ok(issues.some(issue =>
    /rules|sources|record/.test(issue) &&
    /native|(?:web.*(?:referenc|used|required))|(?:referenc|use|require).*web/i.test(issue) &&
    !issue.includes('sources[0].url')
  ), `Missing independent native usage diagnostic in ${JSON.stringify(issues)}`);
  assert.ok(!issues.some(issue => issue.includes('sources[1].url')));
  record.sources[0].url = 'https://example.org';
  passes(record);
});
