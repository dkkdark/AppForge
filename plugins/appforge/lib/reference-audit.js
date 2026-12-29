'use strict';

function nonblank(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validId(value) {
  return typeof value === 'string' && /^\S+$/.test(value);
}

function validUrl(value) {
  if (!validId(value)) return false;
  // Check the literal authority before URL parsing can normalize malformed separators.
  if (!/^https?:\/\/[^/\\?#]+(?:[/?#]|$)/i.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0;
  } catch {
    return false;
  }
}

// Never invoke input-defined coercion methods or serialize nested objects.
function describe(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'function') return 'function';
  if (typeof value !== 'object') return String(value);
  try {
    return Array.isArray(value) ? 'array' : 'object';
  } catch {
    return 'inaccessible object';
  }
}

function inspectPlainObject(value) {
  if (value === null || typeof value !== 'object' || value === Object.prototype) {
    return 'invalid';
  }
  try {
    if (Array.isArray(value)) return 'invalid';
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null ? 'valid' : 'invalid';
  } catch {
    return 'inaccessible';
  }
}

// Distinguish missing fields from failed reads so each failure is reported once.
function readOwn(object, key, path, report) {
  let descriptor;
  try {
    descriptor = Object.getOwnPropertyDescriptor(object, key);
  } catch {
    report(path, 'inaccessible property descriptor');
    return { ok: false };
  }
  if (!descriptor) return { ok: true, present: false, value: undefined };
  if (!Object.hasOwn(descriptor, 'value')) {
    report(path, 'inaccessible accessor property; expected an own data property');
    return { ok: false };
  }
  return { ok: true, present: true, value: descriptor.value };
}

// Snapshot readable slots without consulting input iterators or inherited indices.
function readArray(field, path, report) {
  const items = new Map();
  const failed = { readable: false, length: 0, items };
  if (!field.ok) return failed;
  const array = field.value;
  try {
    if (!Array.isArray(array)) {
      report(path, `expected a non-empty array, received ${describe(array)}`);
      return failed;
    }
  } catch {
    report(path, 'inaccessible array');
    return failed;
  }

  const size = readOwn(array, 'length', `${path}.length`, report);
  if (!size.ok) return failed;
  const length = size.value;
  if (!size.present || !Number.isInteger(length) || length < 0 || length > 0xffffffff) {
    report(`${path}.length`, `expected a non-negative array length, received ${describe(length)}`);
    return failed;
  }
  if (length === 0) report(path, 'required array is empty');
  // Enumerate actual slots so a large sparse length cannot drive traversal.
  let names;
  try {
    names = Object.getOwnPropertyNames(array);
  } catch {
    report(path, 'inaccessible array; unable to enumerate own indices');
    return failed;
  }

  const indices = [];
  for (const name of names) {
    const index = Number(name);
    if (Number.isInteger(index) && index >= 0 && index < length && String(index) === name) {
      indices.push(index);
    }
  }
  indices.sort((a, b) => a - b);

  // Summarize all holes once per array, locating the first missing slot.
  if (indices.length < length) {
    let firstMissing = 0;
    while (firstMissing < indices.length && indices[firstMissing] === firstMissing) {
      firstMissing++;
    }
    report(`${path}[${firstMissing}]`, `missing own array element (sparse hole); ${length - indices.length} missing in total`);
  }

  for (const index of indices) {
    const itemPath = `${path}[${index}]`;
    const item = readOwn(array, String(index), itemPath, report);
    if (!item.ok) continue;
    if (!item.present) {
      report(itemPath, 'missing own array element after enumeration');
      continue;
    }
    items.set(index, item.value);
  }
  return { readable: true, length, items };
}

function audit(record) {
  const issues = [];
  function report(path, message) {
    issues.push(`${path}: ${message}`);
  }
  try {
    validate(record, issues, report);
  } catch {
    report('record', 'inaccessible input prevented completion of the audit');
    return { passed: false, issues };
  }
  return { passed: issues.length === 0, issues };
}

function validate(record, issues, report) {
  const catalog = new Map();
  const inventory = new Map();
  const declaredInventoryKeys = new Set();
  const covered = new Map();
  let inventoryEnumerationFailed = false;
  let nativeUsed = false;

  function requiredObject(value, path) {
    const status = inspectPlainObject(value);
    if (status === 'valid') return true;
    report(path, status === 'inaccessible'
      ? 'inaccessible object; unable to inspect its structure'
      : `expected a plain object, received ${describe(value)}`);
    return false;
  }

  function requiredText(value, path, context = '') {
    if (nonblank(value)) return true;
    report(path, `expected a nonblank string${context}, received ${describe(value)}`);
    return false;
  }

  function textField(object, key, path, context = '') {
    const field = readOwn(object, key, path, report);
    return field.ok && requiredText(field.value, path, context);
  }

  function arrayField(object, key, path) {
    return readArray(readOwn(object, key, path, report), path, report);
  }

  if (!requiredObject(record, 'record')) return;

  const branch = readOwn(record, 'kind', 'record.kind', report);
  const kind = branch.value;
  const validBranch = kind === 'web' || kind === 'game';
  if (branch.ok && !validBranch) {
    report('record.kind', `expected web or game, received ${describe(kind)}`);
  }

  const sources = arrayField(record, 'sources', 'sources');
  const decisionsField = readOwn(record, 'inventory', 'inventory', report);
  const rules = arrayField(record, 'rules', 'rules');

  for (const [index, source] of sources.items) {
    const path = `sources[${index}]`;
    if (!requiredObject(source, path)) continue;

    const initialIssueCount = issues.length;
    const idField = readOwn(source, 'id', `${path}.id`, report);
    const kindField = readOwn(source, 'kind', `${path}.kind`, report);
    const id = idField.value;
    const sourceKind = kindField.value;
    const label = idField.ok ? ` for source ${describe(id)}` : ` for ${path}`;
    const usableId = idField.ok && validId(id);
    if (idField.ok && !usableId) {
      report(`${path}.id`, `invalid source ID ${describe(id)}; expected a non-empty string without whitespace`);
    } else if (usableId && catalog.has(id)) {
      report(`${path}.id`, `duplicate source ID ${describe(id)}, first declared at ${catalog.get(id).path}.id`);
    }

    for (const field of ['title', 'locator', 'observation']) {
      textField(source, field, `${path}.${field}`, label);
    }

    const url = readOwn(source, 'url', `${path}.url`, report);
    if (url.ok && !validUrl(url.value)) {
      report(`${path}.url`, `expected an HTTP(S) URL with a hostname and no whitespace${label}, received ${describe(url.value)}`);
    }

    if (kindField.ok && !['web', 'game', 'art', 'type'].includes(sourceKind)) {
      report(`${path}.kind`, `invalid source kind ${describe(sourceKind)}${label}; expected web, game, art or type`);
    } else if (validBranch && (sourceKind === 'web' || sourceKind === 'game') && sourceKind !== kind) {
      report(`${path}.kind`, `forbidden ${sourceKind} source${label} in the ${kind} branch`);
    }

    if (usableId && !catalog.has(id)) {
      catalog.set(id, { path, kind: sourceKind, valid: issues.length === initialIssueCount });
    }
  }

  const decisions = decisionsField.value;
  if (decisionsField.ok && requiredObject(decisions, 'inventory')) {
    let keys = [];
    try {
      keys = Reflect.ownKeys(decisions);
    } catch {
      inventoryEnumerationFailed = true;
      report('inventory', 'inaccessible inventory; unable to enumerate own keys');
    }

    let enumerableCount = 0;
    for (const key of keys) {
      if (typeof key !== 'string') continue;
      const path = `inventory[${describe(key)}]`;
      let descriptor;
      try {
        descriptor = Object.getOwnPropertyDescriptor(decisions, key);
      } catch {
        report(path, 'inaccessible inventory property descriptor');
        continue;
      }
      if (!descriptor || !descriptor.enumerable) continue;
      enumerableCount++;
      const keyValid = requiredText(key, path, ' for the inventory key');
      if (keyValid) declaredInventoryKeys.add(key);
      if (!Object.hasOwn(descriptor, 'value')) {
        report(path, 'inaccessible accessor property; expected an own inventory data value');
        continue;
      }
      const value = descriptor.value;
      const valueValid = requiredText(value, path, ' for the inventory value');
      if (keyValid && valueValid) inventory.set(key, value);
    }
    if (!inventoryEnumerationFailed && enumerableCount === 0) {
      report('inventory', 'required inventory is empty');
    }
  }

  for (const [index, rule] of rules.items) {
    const path = `rules[${index}]`;
    if (!requiredObject(rule, path)) continue;

    textField(rule, 'reason', `${path}.reason`);
    const keys = arrayField(rule, 'keys', `${path}.keys`);
    const values = arrayField(rule, 'values', `${path}.values`);
    const references = arrayField(rule, 'sources', `${path}.sources`);
    if (keys.readable && values.readable && keys.length !== values.length) {
      report(path, `keys and values must have equal lengths, received ${keys.length} keys and ${values.length} values`);
    }

    const seen = new Set();
    for (const [position, id] of references.items) {
      const refPath = `${path}.sources[${position}]`;
      if (!validId(id)) {
        report(refPath, `invalid source ID ${describe(id)}; expected a non-empty string without whitespace`);
        continue;
      }
      if (seen.has(id)) {
        report(refPath, `duplicate source reference ${describe(id)} within this rule`);
        continue;
      }
      seen.add(id);
      const source = catalog.get(id);
      if (!source) {
        report(refPath, `unknown source reference ${describe(id)}`);
      } else if (source.valid && validBranch && source.kind === kind) {
        nativeUsed = true;
      }
    }

    // Preserve original positions even when either parallel array has holes.
    const positions = new Set(keys.items.keys());
    for (const position of values.items.keys()) positions.add(position);
    for (const position of positions) {
      const key = keys.items.get(position);
      const value = values.items.get(position);
      const keyPath = `${path}.keys[${position}]`;
      const valuePath = `${path}.values[${position}]`;
      const keyValid = keys.items.has(position) && requiredText(key, keyPath, ' for the decision key');
      const valueValid = values.items.has(position) && requiredText(value, valuePath, keyValid ? ` for ${describe(key)}` : '');
      if (!keyValid) continue;

      if (covered.has(key)) {
        report(keyPath, `duplicate coverage of ${describe(key)}, first covered at ${covered.get(key)}`);
      } else {
        covered.set(key, keyPath);
      }

      if (!declaredInventoryKeys.has(key) && !inventoryEnumerationFailed) {
        report(keyPath, `stale rule key ${describe(key)} is absent from inventory`);
      }
      if (valueValid && inventory.has(key) && value !== inventory.get(key)) {
        report(valuePath, `value drift for ${describe(key)}; expected ${describe(inventory.get(key))}, received ${describe(value)}`);
      }
    }
  }

  for (const key of declaredInventoryKeys) {
    if (!covered.has(key)) {
      report(`inventory[${describe(key)}]`, `uncovered decision ${describe(key)} has no matching rule`);
    }
  }

  if (validBranch && !nativeUsed) {
    report('rules', `at least one valid native ${kind} source must be referenced in rules[].sources`);
  }
}

module.exports = { audit };
