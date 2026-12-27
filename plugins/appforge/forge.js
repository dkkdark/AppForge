#!/usr/bin/env node
const fs = require('node:fs'),
  path = require('node:path')
const { read, write, files, hash, snapshot, assert } = require('./lib/files')
const session = require('./lib/session'),
  probe = require('./lib/probe'),
  lab = require('./lib/lab'),
  atelier = require('./lib/atelier'),
  signals = require('./lib/signals')
async function main(cmd, ...args) {
  const [a, b, c, d] = args
  switch (cmd) {
    case 'reading-list':
      return require('./lib/reading-list').select(a)
    case 'ui-lessons':
      return require('./lib/game-ui').select(a)
    case 'ui-audit': {
      assert(a && b, 'Use ui-audit RUN NEW_DIR')
      const run = fs.realpathSync(a)
      const out = path.resolve(b)
      const dest = path.join(
        fs.realpathSync(path.dirname(out)),
        path.basename(out),
      )
      assert(
        dest !== run && !dest.startsWith(run + path.sep),
        'Keep the audit outside the run',
      )
      return require('./lib/game-ui').audit(session.load(run), dest)
    }
    case 'start':
      return session.start(path.resolve(a), b, c ? read(c) : {})
    case 'pack':
      return session.pack(path.resolve(a), b)
    case 'check': {
      const validate = new (require('ajv'))({ allErrors: true }).compile(
        read(a).schema,
      )
      if (!validate(read(b)))
        throw Error(JSON.stringify(validate.errors.slice(0, 8)))
      return { valid: true }
    }
    case 'next':
      return session.packet(path.resolve(a), b)
    case 'send':
      return session.submit(a, b, c, d)
    case 'explore':
      return session.submit(a, 'explore', b)
    case 'revise':
      return session.submit(a, 'revise', b, c, d)
    case 'choose':
      return session.submit(a, 'select', b)
    case 'export-design':
      return require('./lib/studio').exportBoards(session.load(a), b)
    case 'export': {
      const s = session.load(a)
      assert(s.stage === 'complete' && s.best, 'No approved delivery')
      const manifest = snapshot(s.best.source, path.resolve(b))
      return {
        entry: path.join(b, s.best.entry),
        digest: hash(JSON.stringify(manifest)),
        limitations: s.best.limitations,
        proofs: s.best.proofs,
        remaining: s.blockers,
      }
    }
    case 'probe':
    case 'field': {
      const r = await probe.run(a, read(b), c, { remote: cmd === 'field' })
      return {
        passed: r.passed,
        views: r.states.length,
        errors: r.errors,
        report: path.resolve(c, 'report.json'),
      }
    }
    case 'board-proof':
      return require('./lib/proofs').record(session.load(a), read(b), c)
    case 'study':
      return atelier.study(a, read(b), c)
    case 'fingerprint':
      return require('./lib/fingerprint').examine(a, read(a))
    case 'visual-audit':
      return require('./lib/visual').audit(path.resolve(a), b, c)
    case 'visual-verdict': {
      const audit = read(a),
        result = read(b)
      require('./lib/contracts').check('finish', result)
      const resolved = require('./lib/visual').checkFinish(result, audit.data)
      return {
        decision: resolved.decision,
        reviewerDecision: result.decision,
        action: resolved.action,
        passed: resolved.decision === 'pass',
      }
    }
    case 'game-depth':
      return require('./lib/progression').audit(a)
    case 'inspect-pair':
      return require('./lib/surface').pair(a, b)
    case 'reference-audit':
      return require('./lib/benchmarks').audit(a)
    case 'craft-roughs':
      return require('./lib/structural').compareFile(a)
    case 'craft-plan':
      return require('./lib/structural').seal(a)
    case 'craft-batch': {
      const result = require('./lib/craft-batch').audit(a)
      if (!result.passed) process.exitCode = 1
      return result
    }
    case 'craft-web':
      return require('./lib/render-checks').web(a,b)
    case 'craft-check': {
      const result = require('./lib/craft').check(read(a), file =>
        require('./lib/files').inside(path.dirname(a), file))
      if (!result.passed) process.exitCode = 1
      return result
    }
    case 'inspect-board':
      return require('./lib/inspect').inspect(a, b)
    case 'sample':
      return atelier.sample(a, b ? JSON.parse(b) : undefined)
    case 'contrast':
      return signals.colors(read(a))
    case 'compare':
      return signals.compare(a, b)
    case 'search':
      return lab.search(a, b)
    case 'references':
      return lab.references(a, b ? Number(b) : 16)
    case 'trial':
      return lab.trial(a, b)
    case 'godot-trial':
      return require('./lib/godot').trial(a, b)
    case 'publish':
      return lab.publish(a, read(b), c)
    case 'digest':
      return hash(JSON.stringify(files(a)))
    case 'bench':
      return require('./lib/bench').execute(...args)
    case 'schema':
      return require('./lib/contracts').schemas[a]
    case 'blender-preview':
      return require('./lib/blender').render(a, b, c)
    case 'doctor': {
      const { execFileSync } = require('node:child_process')
      const which = (bin, fallbacks = []) => {
        for (const p of fallbacks) if (fs.existsSync(p)) return p
        try {
          return execFileSync('which', [bin], { encoding: 'utf8' }).trim() || null
        } catch {
          return null
        }
      }
      const figmaApp = ['/Applications/Figma.app'].find((p) => fs.existsSync(p)) || null
      const figmaMcp = [
        path.join(require('node:os').homedir(), '.gemini/config/plugins/figma/mcp.json'),
      ].find((p) => fs.existsSync(p))
      return {
        version: require('./.codex-plugin/plugin.json').version,
        directory: __dirname,
        engineDigest: hash(JSON.stringify(files(path.join(__dirname, 'lib')))),
        node: process.version,
        platform: process.platform,
        host: 'current session',
        modelOverride: false,
        blender: require('./lib/blender').binary() || null,
        inkscape: which('inkscape', ['/opt/homebrew/bin/inkscape', '/usr/local/bin/inkscape']),
        figma: figmaApp || figmaMcp ? { app: figmaApp, mcpConfig: figmaMcp || null } : null,
        godot: require('./lib/godot').binary() || null,
        playwright: require('playwright-core/package.json').version,
        agents: fs.readdirSync(path.join(__dirname, 'agents')),
        techniques: fs
          .readdirSync(path.join(__dirname, 'techniques'))
          .map(
            (name) =>
              lab.validate(path.join(__dirname, 'techniques', name)).spec.id,
          ),
      }
    }
    default:
      throw Error(
        'Use blender-preview, reading-list, ui-lessons, ui-audit, start, next, pack, check, send, explore, choose, revise, export, export-design, probe, field, board-proof, fingerprint, visual-audit, visual-verdict, reference-audit, game-depth, inspect-pair, inspect-board, study, sample, contrast, compare, search, trial, publish, digest, bench, schema or doctor',
      )
  }
}
main(...process.argv.slice(2))
  .then((r) => {
    if (r === undefined) throw Error('Unknown command or schema')
    console.log(JSON.stringify(r, null, 2))
    if (r?.passed === false || r?.stage === 'blocked') process.exitCode = 1
  })
  .catch((e) => {
    console.error(e.message)
    process.exitCode = 2
  })
