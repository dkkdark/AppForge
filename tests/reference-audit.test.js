'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { audit } = require('../plugins/appforge/lib/reference-audit.js');

const accent = 'badge/default/accent';
const hover = 'link/hover/underline';

function source(id, kind) {
  return {
    id,
    kind,
    title: `Reference ${id}`,
    url: `https://example.org/${id}`,
    locator: 'Navigation, item 2',
    observation: 'Underline stays visible on hover.'
  };
}

function fixture(kind = 'web') {
  return {
    kind,
    sources: [source('native', kind), source('palette', 'art'), source('glyph', 'type')],
    inventory: { [accent]: '#ca743e', [hover]: '2px' },
    rules: [{
      keys: [accent, hover],
      values: ['#ca743e', '2px'],
      sources: ['native', 'palette', 'glyph'],
      reason: 'Preserve the accent and hover treatment.'
    }]
  };
}

function rule(key, value, id = 'native') {
  return { keys: [key], values: [value], sources: [id], reason: 'Retain the observed detail.' };
}

function result(record) {
  const actual = audit(record);
  assert.equal(Object.getPrototypeOf(actual), Object.prototype);
  assert.deepEqual(Object.keys(actual).sort(), ['issues', 'passed']);
  assert.ok(Array.isArray(actual.issues));
  for (const issue of actual.issues) {
    assert.equal(typeof issue, 'string');
    assert.ok(issue.trim().length > 0);
  }
  assert.equal(actual.passed, actual.issues.length === 0);
  return actual;
}

function passes(record) {
  assert.deepEqual(result(record), { passed: true, issues: [] });
}

function fails(record) {
  const actual = result(record);
  assert.equal(actual.passed, false, 'Invalid record passed');
  return actual.issues;
}

function located(issues, ...parts) {
  assert.ok(issues.some(issue => parts.every(part =>
    typeof part === 'string' ? issue.includes(part) : part.test(issue)
  )), `Expected one diagnostic containing ${parts.join(' and ')} in ${JSON.stringify(issues)}`);
}

const nativeProblem = /native|branch|referenc.*(?:web|game)|(?:web|game).*referenc|(?:web|game).*used|use.*(?:web|game)/i;
const duplicate = /duplicat|repeat|already|more than once|multiple|twice/i;
const unknown = /unknown|missing|undefined|unresolved|not (?:found|defined|declared|present|in)|does not exist|absent|no matching/i;
const stale = /stale|unknown|missing|absent|not (?:found|present|in)|does not exist|no matching|outside/i;

for (const kind of ['web', 'game']) {
  test(`${kind}: grouped decisions with native, art and type references`, () => {
    const record = fixture(kind);
    passes(record);
    record.sources[0].url = 'http://example.org/reference';
    passes(record);
  });

  test(`${kind}: supplemental references cannot replace actual native usage`, () => {
    const record = fixture(kind);
    record.rules[0].sources = ['palette', 'glyph'];
    located(fails(record), /rules|sources|record/, nativeProblem);
    record.sources.shift();
    located(fails(record), /rules|sources|record/, nativeProblem);
  });

  test(`${kind}: even an unused opposite-branch source is forbidden`, () => {
    const record = fixture(kind);
    const opposite = kind === 'web' ? 'game' : 'web';
    record.sources.push(source('foreign', opposite));
    located(fails(record), 'sources[3]', /kind|branch|forbid|incompatib|not allowed/i, /foreign|web|game/);
  });

  test(`${kind}: native usage is required across the full rule set`, () => {
    const record = fixture(kind);
    record.rules = [rule(accent, '#ca743e', 'palette'), rule(hover, '2px', 'native')];
    passes(record);
    record.rules.reverse();
    passes(record);
  });
}

test('new inventory decision fails on revisit and passes after exact coverage', () => {
  const record = fixture();
  const key = 'dialog/focus/ring';
  passes(record);
  record.inventory[key] = '3px solid plum';
  const issues = fails(record);
  located(issues, 'inventory', key, /uncovered|missing|no rule|not covered|without|unmapped|coverage/i);
  passes(fixture('game'));
  assert.deepEqual(fails(record), issues);
  record.rules.push(rule(key, '3px solid plum'));
  passes(record);
  passes(record);
});

for (const [index, key, changed] of [[0, accent, '#ca743f'], [1, hover, '3px']]) {
  test(`one-character value drift at grouped index ${index}`, () => {
    const record = fixture();
    record.rules[0].values[index] = changed;
    const issues = fails(record);
    located(issues, `rules[0].values[${index}]`, key, /drift|mismatch|differ|expected|match|instead|unequal/i);
    located(issues, key, changed, record.inventory[key]);
  });
}

test('exact comparisons preserve whitespace and case without aesthetic constraints', () => {
  const record = fixture();
  record.inventory = { x: ' A ' };
  record.rules = [rule('x', ' A ')];
  record.rules[0].reason = 'x';
  for (const item of record.sources) {
    item.title = item.locator = item.observation = 'x';
  }
  passes(record);
  for (const value of ['A', ' a ']) {
    record.rules[0].values[0] = value;
    located(fails(record), 'rules[0].values[0]', 'x');
  }
});

test('independent drift, stale, unknown and uncovered decisions accumulate', () => {
  const record = fixture();
  record.rules[0].values[0] = '#ca743a';
  record.rules[0].keys[1] = 'retired';
  record.rules[0].sources.push('lost');
  record.inventory.extra = 'new';
  const issues = fails(record);
  located(issues, 'rules[0].values[0]', accent);
  located(issues, 'rules[0].keys[1]', 'retired', stale);
  located(issues, 'rules[0].sources[3]', 'lost', unknown);
  located(issues, 'inventory', hover);
  located(issues, 'inventory', 'extra');
});

test('duplicate catalog ID identifies the conflicting source', () => {
  const record = fixture();
  record.sources.push(source('native', 'web'));
  located(fails(record), 'sources[3].id', 'native', duplicate);
});

test('duplicate reference within one rule fails', () => {
  const record = fixture();
  record.rules[0].sources.push('palette');
  located(fails(record), 'rules[0].sources[3]', 'palette', duplicate);
});

test('duplicate coverage within a grouped rule fails even for identical values', () => {
  const record = fixture();
  record.rules[0].keys.push(accent);
  record.rules[0].values.push(record.inventory[accent]);
  located(fails(record), 'rules[0].keys[2]', accent, duplicate);
});

test('duplicate coverage across separate rules fails', () => {
  const record = fixture();
  record.rules.push(rule(hover, '2px'));
  located(fails(record), 'rules[1].keys[0]', hover, duplicate);
});

test('stale rule key is diagnosed independently of missing coverage', () => {
  const record = fixture();
  record.rules.push(rule('removed', 'old'));
  located(fails(record), 'rules[1].keys[0]', 'removed', stale);
});

test('unknown reference fails even alongside a valid native reference', () => {
  const record = fixture();
  record.rules[0].sources.push('unlisted');
  located(fails(record), 'rules[0].sources[3]', 'unlisted', unknown);
});

for (const field of ['keys', 'values']) {
  test(`unequal grouped lengths with extra ${field} entry`, () => {
    const record = fixture();
    record.rules[0][field].push('extra');
    located(fails(record), 'rules[0]', /length|align|parallel|equal|same number|count|size/i, /keys|values/);
  });
}

test('hostile top-level values never throw and report a structural location', () => {
  for (const input of [undefined, null, false, true, 0, 7, '', 'web', [], [fixture()], {}]) {
    located(fails(input), /record|kind|sources|inventory|rules|^\$/i);
  }
});

for (const field of ['kind', 'sources', 'inventory', 'rules']) {
  test(`required record field ${field}`, () => {
    const record = fixture();
    delete record[field];
    located(fails(record), field);
    const invalid = field === 'kind' ? ['', ' ', 'art', 'Web', null, 2, {}, []]
      : [null, false, 1, '', 'x', {}, []];
    for (const value of invalid) {
      record[field] = value;
      located(fails(record), field);
    }
  });
}

for (const field of ['sources', 'rules']) {
  test(`malformed ${field} entries have an indexed location`, () => {
    for (const entry of [null, false, 1, 'x', [], {}]) {
      const record = fixture();
      record[field].push(entry);
      located(fails(record), `${field}[${record[field].length - 1}]`);
    }
  });
}

for (const field of ['id', 'title', 'url', 'locator', 'observation', 'kind']) {
  test(`source ${field} is required and validated`, () => {
    const record = fixture();
    const item = record.sources[1];
    delete item[field];
    located(fails(record), `sources[1].${field}`);
    const invalid = [null, false, 12, {}, [], '', ' \t\n'];
    if (field === 'kind') invalid.push('photo', 'WEB');
    if (field === 'id') invalid.push('two words', ' palette', 'palette ', 'a\tb');
    if (field === 'url') invalid.push('ftp://example.org', 'file:///tmp/x', 'mailto:a@example.org', 'javascript:void(0)', 'https://', 'http://[', '/relative', 'https://example.org/a b', ' https://example.org', 'https://example.org\n');
    for (const value of invalid) {
      item[field] = value;
      located(fails(record), `sources[1].${field}`);
    }
  });
}

for (const field of ['keys', 'values', 'sources', 'reason']) {
  test(`rule ${field} is required and has the correct shape`, () => {
    const record = fixture();
    delete record.rules[0][field];
    located(fails(record), `rules[0].${field}`);
    const invalid = [null, false, 7, {}, [], '', '  '];
    if (field !== 'reason') invalid.push('native');
    for (const value of invalid) {
      record.rules[0][field] = value;
      located(fails(record), `rules[0].${field}`);
    }
  });
}

test('parallel empty arrays cannot create an empty rule', () => {
  const record = fixture();
  record.rules.push({ keys: [], values: [], sources: ['native'], reason: 'x' });
  const issues = fails(record);
  located(issues, 'rules[1].keys');
  located(issues, 'rules[1].values');
});

for (const field of ['keys', 'values', 'sources']) {
  test(`malformed rule ${field} members identify their index`, () => {
    const invalid = [null, false, 3, {}, [], '', ' \t'];
    if (field === 'sources') invalid.push('bad id', ' native', 'native\n');
    for (const value of invalid) {
      const record = fixture();
      record.rules[0][field][1] = value;
      located(fails(record), `rules[0].${field}[1]`);
    }
  });
}

test('matching malformed IDs cannot validate each other', () => {
  for (const id of ['bad id', ' a', 'a ', '', 9, null, false]) {
    const record = fixture();
    record.sources[0].id = id;
    record.rules[0].sources[0] = id;
    const issues = fails(record);
    located(issues, 'sources[0].id');
    located(issues, 'rules[0].sources[0]');
  }
});

test('blank inventory keys fail even when paired with identical rule keys', () => {
  for (const key of ['', '  ', '\t']) {
    const record = fixture();
    record.inventory[key] = 'x';
    record.rules.push(rule(key, 'x'));
    const issues = fails(record);
    located(issues, 'inventory');
    located(issues, 'rules[1].keys[0]');
  }
});

test('malformed inventory and matching rule values cannot produce a false pass', () => {
  for (const value of [null, false, 0, {}, [], '', ' \n']) {
    const record = fixture();
    record.inventory[hover] = value;
    record.rules[0].values[1] = value;
    const issues = fails(record);
    located(issues, 'inventory', hover);
    located(issues, 'rules[0].values[1]');
  }
});

const prototypeNames = ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty'];

for (const name of prototypeNames) {
  test(`${name}: inherited inventory names are stale and inherited IDs are unknown`, () => {
    const record = fixture();
    record.rules.push(rule(name, 'x', name));
    const issues = fails(record);
    located(issues, 'rules[1].keys[0]', name, stale);
    located(issues, 'rules[1].sources[0]', name, unknown);
    record.inventory = {};
    record.rules = [rule(name, 'x', name)];
    const emptyIssues = fails(record);
    located(emptyIssues, 'inventory');
    located(emptyIssues, 'rules[0].keys[0]', name, stale);
    located(emptyIssues, 'rules[0].sources[0]', name, unknown);
  });
}

test('JSON own prototype names work as distinct keys and declared source IDs', () => {
  const record = fixture();
  record.inventory = JSON.parse('{"__proto__":"a","constructor":"b","toString":"c","valueOf":"d","hasOwnProperty":"e"}');
  record.sources = prototypeNames.map((name, i) => source(name, i === 0 ? 'web' : 'art'));
  record.rules = prototypeNames.map(name => rule(name, record.inventory[name], name));
  passes(record);
  record.rules[0].values[0] = 'z';
  located(fails(record), 'rules[0].values[0]', '__proto__');
  record.rules[0].values[0] = 'a';
  passes(record);
});

test('hostile JSON objects with shadowed coercion methods never throw', () => {
  const hostile = JSON.parse('{"toString":null,"valueOf":false,"__proto__":{"polluted":true}}');
  for (const [path, mutate] of [
    ['kind', r => { r.kind = hostile; }],
    ['sources[0].id', r => { r.sources[0].id = hostile; }],
    ['sources[0].url', r => { r.sources[0].url = hostile; }],
    ['rules[0].keys[0]', r => { r.rules[0].keys[0] = hostile; }],
    ['rules[0].sources[0]', r => { r.rules[0].sources[0] = hostile; }],
    ['inventory', r => { r.inventory[accent] = hostile; }]
  ]) {
    const record = fixture();
    mutate(record);
    located(fails(record), path);
  }
});
