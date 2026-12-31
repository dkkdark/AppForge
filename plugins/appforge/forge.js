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
    case 'sheet-render':
      assert(!d||d==='--sample','Use sheet-render DIR ENTRY NEW_DIR [--sample]')
      return require('./lib/sheet-render').render(a,b,c,{sample:d==='--sample'})
    case 'visual-review':
      return require('./lib/design-review').inspect(a,b || 'index.html',c)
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
    case 'font-proof':
      return require('./lib/font-proof')(path.resolve(a), b, args.slice(2))
    case 'reference-style': {
      const spec=read(b)
      const style=require('./lib/reference-style')
      const valid=new (require('ajv'))({allErrors:true}).compile(style.schema)
      if(!valid(spec)) throw Error(JSON.stringify(valid.errors))
      assert(c && !fs.existsSync(c),'Provide a new output directory')
      return style.measure(path.resolve(a),spec,path.resolve(c))
    }
    case 'start':
      return session.start(path.resolve(a), b, c ? read(c) : {}, true)
    case 'add-media':
      return session.addMedia(path.resolve(a),read(b))
    case 'assign':
      return session.assign(path.resolve(a),b,c)
    case 'reassign':
      assert(d?.trim(),'State why the pending agent needs replacement')
      return session.assign(path.resolve(a),b,c,d)
    case 'workflow':
      return require('./lib/workflow').audit(session.load(a))
    case 'pack':
      return session.pack(path.resolve(a), b)
    case 'check': {
      const packet = read(a), response = read(b)
      assert(!c || (packet.artDirection && packet.role==='research'), 'Extra output is for new research crops only')
      const validate = new (require('ajv'))({ allErrors: true }).compile(packet.schema)
      if (!validate(response))
        throw Error(JSON.stringify(validate.errors.slice(0, 8)))
      if (packet.version === 3 && packet.role === 'brand') {
        const diagnostics=require('./lib/brand-board').checkPacket(packet, response, path.dirname(b))
        return { valid: true, boardArtifacts: true, ...(diagnostics ? {diagnostics} : {}) }
      }
      if (packet.artDirection)
        return require('./lib/studio-v3').checkCommission(packet,response,path.dirname(b),c)
      return { valid: true }
    }
    case 'next':
      return session.packet(path.resolve(a), b)
    case 'send':
      return session.submit(a, b, c, d)
    case 'explore':
      return session.submit(a, 'explore', b)
    case 'retry':
      return session.submit(a, 'retry', b, c)
    case 'revise':
      return session.submit(a, 'revise', b, c, d)
    case 'choose':
      return session.submit(a, 'select', b, c)
    case 'review-copy':
      return require('./lib/brand-gallery').portable(session.load(a),path.resolve(b))
    case 'export-design': {
      const s=session.load(a)
      assert(s.stage==='design-ready' && s.scope==='design','No approved design')
      const review=require('./lib/workflow').deliver(s,b)
      return {...require('./lib/studio').exportBoards(s,b),review}
    }
    case 'export': {
      const s = session.load(a)
      assert(s.stage === 'complete' && s.best, 'No approved delivery')
      const review=require('./lib/workflow').deliver(s,b)
      const manifest = snapshot(s.best.source, path.resolve(b))
      return {
        review,
        entry: path.join(b, s.best.entry),
        ...(s.best.run ? {run:s.best.run} : {}),
        digest: hash(JSON.stringify(manifest)),
        limitations: s.best.limitations,
        proofs: s.best.proofs,
        remaining: s.blockers,
      }
    }
    case 'measure':
      return require('./lib/measure').capture(a, read(b), c)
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
    case 'scout-check':
      return require('./lib/scouting').check(read(a),path.dirname(a))
    case 'kit-research':
      return require('./lib/preflight').research(a,b,c,d,c==='web')
    case 'kit-plan':
      return require('./lib/preflight').plan(a,b,c)
    case 'kit-seal':
      return require('./lib/preflight').approve(a,b)
    case 'kit-board':
      return require('./lib/reference-board').board(a,b,c)
    case 'kit-inspect':
    case 'kit-blind':
    case 'kit-compare': {
      const mode={'kit-inspect':'inspectKit','kit-blind':'blind','kit-compare':'compare'}[cmd]
      const result=require('./lib/preflight')[mode](a,read(b),c)
      if(!result.passed)process.exitCode=1
      return result
    }
    case 'kit-proof':
      return require('./lib/preflight').proof(a,b)
    case 'kit-finish':
      return {...require('./lib/preflight').finish(a),scope:'component trial',deliveryApproved:false}
    case 'kit-issue':
      return require('./lib/preflight').assign(a,b,c)
    case 'kit-check':
      return require('./lib/preflight').complete(a,b)
    case 'kit-copy': {
      const packet=read(a)
      require('./lib/preflight').issue(packet.data?.kit || packet,b)
      return {issued:path.resolve(b)}
    }
    case 'decision-draft':
      return require('./lib/screen-evidence').draft(args)
    case 'ref-draft':
      return require('./lib/decisions').draft(a,b)
    case 'ref-check': {
      const result = require('./lib/decisions').check(a,b)
      if (!result.passed) process.exitCode = 1
      return result
    }
    case 'craft-roughs':
      return require('./lib/structural').compareFile(a)
    case 'craft-plan':
      return require('./lib/structural').seal(a)
    case 'craft-batch': {
      const result = require('./lib/craft-batch').audit(a)
      if (!result.passed) process.exitCode = 1
      return result
    }
    case 'type-study': {
      const result = await require('./lib/type-study').run(a, b)
      if (!result.passed) process.exitCode = 1
      return result
    }
    case 'icon-fetch':
      return require('./lib/icon-fetch').download(a, b, c, d)
    case 'font-search':
    case 'font-fetch':
      return require('./lib/font-fetch').cli(cmd, args)
    case 'media-search':
    case 'media-fetch':
    case 'media-grade':
      return require('./lib/media-fetch').cli(cmd, args)
    case 'inspect-ref':
      return require('./lib/ref-inspect').inspectRef(a)
    case 'polish': {
      const result = await require('./lib/polish').capture(a, b, c, d)
      if (!result.passed && d) process.exitCode = 1
      return result
    }
    case 'studio-check': {
      const result = await require('./lib/studio-check').run(a, b || 'index.html', {
        requireWebfont: !args.includes('--allow-system-fonts'),
        mode: args.includes('--v3') ? 'v3' : 'v2',
      })
      if (!result.passed) process.exitCode = 1
      return result
    }
    case 'kit-canvas-check': {
      const result = await require('./lib/studio-check').checkKitCanvas(a, b || 'index.html', {
        requireWebfont: !args.includes('--allow-system-fonts'),
        reading: args.includes('--reading'),
        medium: args.includes('--game') ? 'game' : 'web',
      })
      if (!result.passed) process.exitCode = 1
      return result
    }
    case 'figma-plan':
      return session.figmaPlan(path.resolve(a), b)
    case 'figma-board':
      return require('./lib/figma-board').assemble(session.load(a), b, c,d,args[4])
    case 'record-figma':
      return session.recordFigma(path.resolve(a), b, c, d, args[4])
    case 'craft-web': {
      const result = await require('./lib/render-checks').web(a,b)
      if (!result.passed) process.exitCode = 1
      return result
    }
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
    case 'blender-kit':
      return require('./lib/blender').renderKit(a, b, c)
    case 'blender-rig':
      return require('./lib/blender').writeStudioRig(a)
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
      const chrome = probe.binary() || null
      const local = {
        ...require('./lib/runtime').runtime(process.cwd(), a==='--brief'?b:undefined),
        node: process.version,
        chrome,
        blender: require('./lib/blender').binary() || null,
        inkscape: which('inkscape', ['/opt/homebrew/bin/inkscape', '/usr/local/bin/inkscape']),
        figmaDesktop: figmaApp,
        godot: require('./lib/godot').binary() || null,
      }
      if (a==='--brief') return {
        ...local,
        ...(chrome ? {} : {browserHelp:'Verify Chromium or install Chrome and set APPFORGE_CHROME to its executable.'}),
        figmaAccess:'Confirm connected write tools separately. Local HTML/SVG authoring works without Figma.',
      }
      return {
        ...local,
        engineDigest: hash(JSON.stringify(files(path.join(__dirname, 'lib')))),
        platform: process.platform,
        host: 'current session',
        modelOverride: false,
        figma: figmaApp || figmaMcp ? { app: figmaApp, mcpConfig: figmaMcp || null } : null,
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
        'Use visual-review, add-media, sheet-render, figma-board, review-copy, font-search, font-fetch, media-search, media-fetch, inspect-ref, studio-check, blender-preview, reading-list, ui-lessons, ui-audit, start, next, pack, assign, reassign, check, send, workflow, explore, choose, revise, export, export-design, probe, field, measure, board-proof, fingerprint, visual-audit, visual-verdict, reference-audit, game-depth, inspect-pair, inspect-board, study, sample, contrast, compare, search, trial, publish, digest, bench, schema or doctor',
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
