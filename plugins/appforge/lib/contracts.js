const Ajv = require('ajv')
const validate = new Ajv({ allErrors: true })
const text = { type: 'string', pattern: '\\S', maxLength: 6000 }
const list = (items, minItems = 1) => ({ type: 'array', items, minItems })
const free = list(text, 0),
  many = list(text)
const obj = (properties, optional = []) => ({
  type: 'object',
  properties,
  additionalProperties: false,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
})
const one = (...values) => ({ enum: values })
const openingPairs = labels => list(obj({
  a:one(...labels),b:one(...labels),desktop:text,phone:text,
  verdict:one('distinct','similar','unclear'),
}),labels.length*(labels.length-1)/2)
const map = { type: 'object', minProperties: 1, additionalProperties: text }
const tool = obj({ name: text, usedFor: text, license: text, cost: text })
const effect = obj({ region: text, observation: text, consequence: text })
const verdict = one('accept', 'revise', 'reject')
const review = obj({
  verdict,
  findings: list(effect),
  actions: free,
  uncertainty: text,
})
const operation = one(
  'ADD',
  'REMOVE',
  'MERGE',
  'REPLACE',
  'RETHINK',
  'PRESERVE',
)
const layers = [
  'mark',
  'typography',
  'navigation',
  'actions',
  'glyphs',
  'color',
]
const decision = obj({
  sourceId: text,
  region: {
    type: 'array',
    items: { type: 'integer', minimum: 0 },
    minItems: 4,
    maxItems: 4,
  },
  observation: text,
  construction: text,
  rejected: text,
  test: text,
})
const rectangle = decision.properties.region
const across = (schema) =>
  obj(Object.fromEntries([...layers, 'composition'].map((k) => [k, schema])))
const inspiration = obj({
  title: text,
  source: { type: 'string', pattern: '^(https://|supplied:).+' },
  credit: text,
  rights: text,
  file: text,
  region: rectangle,
  observation: text,
  principle: text,
  exclude: text,
})
const keyed = (items) => ({
  type: 'object',
  minProperties: 1,
  propertyNames: { pattern: '^[a-zA-Z][a-zA-Z0-9_-]{0,62}$' },
  additionalProperties: items,
})
const visualTest = obj({
  passed: { type: 'boolean' },
  region: text,
  evidence: text,
})
const pointGuess = obj({
  action: text,
  actionable: { type: 'boolean' },
  point: {
    anyOf: [
      { type: 'null' },
      {
        type: 'array',
        minItems: 2,
        maxItems: 2,
        items: { type: 'number', minimum: 0, maximum: 1 },
      },
    ],
  },
})
const amount = { type: 'number', minimum: 0 }
const exchange = {
  anyOf: [
    { type: 'null' },
    obj({ balance: amount, price: amount, remaining: amount }),
  ],
}
const uiReading = obj({
  exchange,
  setup: pointGuess,
  outcome: pointGuess,
  tests: obj(
    Object.fromEntries(
      ['action', 'world', 'lettering', 'authorship', 'feedback'].map((k) => [
        k,
        visualTest,
      ]),
    ),
  ),
})
const visualVerdict = obj({
  firstRead: text,
  tests: obj(
    Object.fromEntries(
      ['composition', 'hierarchy', 'controls', 'material', 'continuity'].map(
        (k) => [k, visualTest],
      ),
    ),
  ),
  alternative: text,
  decision: one('pass', 'revise'),
  action: text,
})
const schemas = {
  challenge: obj({
    desktop: text,
    mobile: text,
    constant: text,
    changed: text,
    source: text,
  }),
  critic: obj({ assessment: keyed(visualVerdict) }),
  finish: obj({
    ...visualVerdict.properties,
    comparison: obj({
      combination: text,
      desktop: text,
      mobile: text,
      outcome: one('retain', 'simplify', 'recompose', 'insufficient'),
    }),
  }),
  aesthetic: obj({
    art: inspiration,
    web: inspiration,
    subject: text,
    operation: text,
    transformation: text,
    limits: text,
    sheet: text,
    medium: text,
    prompt: text,
    colors: obj({
      origin: text,
      roles: map,
      alternative: text,
      comparison: text,
    }),
    elements: keyed(
      obj({ region: rectangle, construction: text, meaning: text }),
    ),
    transition: obj({
      element: text,
      before: rectangle,
      after: rectangle,
      change: text,
    }),
    tools: list(tool),
  }),
  bind: obj({
    rules: across(
      obj({
        sourceId: text,
        region: rectangle,
        metric: one('aspect', 'ink', 'ground'),
        rule: text,
        guide: {
          type: 'string',
          pattern: '^(https://[^\\s]+|brief:.+|design-system:.+)$',
        },
      }),
    ),
  }),
  identity: obj({
    premise: text,
    markRegion: decision.properties.region,
    decisions: obj(Object.fromEntries(layers.map((k) => [k, decision]))),
    studies: list(obj({ file: text, principle: text }), 2),
    selected: { type: 'integer', minimum: 0 },
    reason: text,
    tools: list(tool),
  }),
  discover: obj({
    domains: list(many),
    productTypes: many,
    intentions: many,
    surfaces: many,
    interactions: many,
    purpose: text,
    audience: many,
    journeys: list(
      obj({ id: text, goal: text, success: text, recovery: text }),
    ),
    content: many,
    constraints: free,
    assumptions: free,
    unknowns: free,
    specializations: list(obj({ need: text, investigate: text, test: text })),
    targets: list(
      obj({
        surface: text,
        runtime: one('browser', 'device', 'engine', 'external'),
        capabilities: many,
        unavailable: free,
      }),
    ),
  }),
  editor: obj({
    needs: list(
      obj(
        {
          id: { type: 'string', pattern: '^[a-z][a-z0-9_-]{0,47}$' },
          journeys: many,
          question: text,
          rationale: text,
          placement: text,
          test: text,
          decision: one('include', 'defer', 'omit'),
          evidence: one('none', 'sample', 'artifact', 'verified'),
          medium: text,
          source: text,
          file: text,
          rights: text,
        },
        ['file', 'rights'],
      ),
    ),
  }),
  research: obj({
    workflows: list(
      obj({
        journey: text,
        object: text,
        before: text,
        action: text,
        after: text,
        costOfError: text,
        source: text,
      }),
    ),
    investigations: list(
      obj({ question: text, sourceIds: list(text, 2), test: text }),
      2,
    ),
    audienceEvidence: many,
    domainRules: many,
    objects: many,
    decisions: many,
    opportunities: many,
    gaps: free,
    references: list(
      obj({
        id: text,
        discipline: text,
        source: text,
        title: text,
        credit: text,
        rights: text,
        date: { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
        image: text,
        region: text,
        observation: text,
        measurement: text,
        hypothesis: text,
        principle: text,
        impression: text,
        transfer: text,
        limit: text,
      }),
      2,
    ),
  }),
  maker: obj({
    question: text,
    experiments: list(
      obj({
        element: text,
        journey: text,
        need: text,
        evidence: list(
          obj({
            id: text,
            region: text,
            observed: text,
            mechanism: text,
            avoid: text,
          }),
          2,
        ),
        techniqueSources: list({
          type: 'string',
          pattern: '^(https://|supplied:|library:).+',
          description:
            'Inspected HTTPS resource, supplied:referenceID, or library:mechanismID',
        }),
        media: list(tool),
        decision: text,
        drawings: list(
          obj({ file: text, construction: text, tradeoff: text }),
          2,
        ),
        technique: text,
        trial: text,
        selected: { type: 'integer', minimum: 0 },
        comparison: text,
        transfer: map,
        exceptions: text,
      }),
    ),
  }),
  author: obj({
    model: obj({
      object: text,
      structure: text,
      interaction: text,
      test: text,
      falsifier: text,
    }),
    thesis: text,
    perception: text,
    references: {
      ...map,
      minProperties: 2,
      description:
        'Key by exact reference ID. Value describes observed region, transfer and limits.',
    },
    composition: text,
    interaction: text,
    signature: text,
    restraint: text,
    colors: {
      ...map,
      additionalProperties: { type: 'string', pattern: '^#[a-fA-F0-9]{6}$' },
    },
    typography: map,
    geometry: text,
    materials: text,
    imagery: text,
    motion: text,
    responsive: text,
    components: map,
    trials: list(obj({ image: text, decision: text }), 2),
    rejected: text,
    toolkit: text,
    screen: text,
    boardRules: map,
    tools: list(tool),
  }),
  craft: obj(
    {
      verdict: one('accept', 'reject'),
      study: text,
      method: one('browser', 'alternative', 'board'),
      reason: text,
      comparisons: list(
        obj({
          sourceId: text,
          region: text,
          relationship: text,
          adaptation: text,
        }),
        2,
      ),
      winner: { type: 'integer', minimum: 0 },
      colors: map,
      controls: map,
      checks: many,
      rejected: text,
      supplements: list(obj({ name: text, file: text, purpose: text })),
    },
    ['supplements'],
  ),
  jury: obj({
    choice: text,
    distinctPremises: { type: 'boolean' },
    difference: text,
    observations: map,
    substitution: text,
    reason: text,
  }),
  plan: obj({
    architecture: text,
    dependencies: free,
    risks: free,
    tests: map,
    implementation: many,
    designTransfer: map,
  }),
  build: obj({
    source: text,
    entry: text,
    implemented: map,
    boardTrace: map,
    passes: list(obj({ focus: text, operation, reason: text })),
    tools: list(tool),
    limitations: free,
    blocked: free,
    proofs: free,
  }),
  art: review,
  experience: review,
  technical: review,
  edit: obj({
    changes: list(
      obj({ operation, target: text, reason: text, expected: text }),
    ),
    compare: text,
  }),
}
function check(role, data) {
  const fn = validate.compile(schemas[role])
  if (!fn(data)) throw Error(validate.errorsText(fn.errors))
}
const provenanceScreen = obj({
  screen: text,
  sourceId: text,
  observedInSource: text,
  appliedHere: text,
  baseModelReflexRejected: text,
})
const provenanceElement = obj({
  element: text,
  sourceId: text,
  observedInSource: text,
  appliedInCode: text,
  rationale: text,
})
const structuralPortfolio = obj({
          index:text, screenshot:text,
          sources: {...list(obj({id:text,title:text,url:text,image:text,decision:text,without:text}),2),maxItems:3},
        })
const portfolioSchema = obj({
  index: text,
  screenshot: text,
  inspirations: list(
    obj({
      id: text,
      source: text,
      image: text,
      take: text,
      doNotCopy: text,
    }),
    10,
  ),
  elementCrops: list(
    obj({
      element: text,
      sourceId: text,
      cropImage: text,
      visualDna: text,
    }),
    6,
  ),
  sampledColors: list(
    obj({
      hex: { type: 'string', pattern: '^#[a-fA-F0-9]{6}$' },
      role: text,
      sourceId: text,
    }),
    4,
  ),
  typography: obj({
    display: text,
    body: text,
    sourceIds: list(text, 1),
  }),
  compositionProvenance: list(provenanceScreen, 3),
  elementProvenance: list(provenanceElement, 5),
})
function fastSchema(role, concept, editorial) {
  const each = (keys, spec) =>
    obj(Object.fromEntries(keys.map((k) => [k, spec])))
  const labels = editorial?.labels || []
  const craft = require('./craft')
  const point = {type:'integer', minimum:0}
  const focused = editorial?.craft >= 2
  const subject = editorial?.craft >= 3
  const preflight = subject && editorial.preflight
  const benchmark = preflight && editorial.benchmark
  const report = (phase) =>
    require('./benchmark').schema(phase, editorial.game ? 'game' : 'web')
  if (benchmark && ['inspect', 'compare'].includes(role)) return report(role)
  const reviewFields = editorial?.craft ? {
    ...(subject ? {
      reading: obj({
        relation: text,
        visibleChoice: text,
        changedState: text,
        nearMiss: text,
        verdict: one('supported', 'portable', 'contradicted'),
        retest: text,
      }),
    } : focused ? {
      treatment: each(require('./structural').areas,obj({evidence:text,unsupported:{type:'boolean'}})),
      challenge: obj({
      prediction: text, difference: text, interchangeable: {type:'boolean'},
      signals:list(obj({location:text,cue:text,effect:text,justified:{type:'boolean'}}),2),
      retest: text,
    },['retest'])} : {}),
    craftReview: each((focused ? require('./structural') : craft).axes(editorial.game), obj({
      status: one('keep','repair'),
      evidence: {...text,minLength:28},
    })),
  } : {}
  const archetypeEnum = text
  const groundEnum = text
  const brandMarkEnum = text
  if (role === 'discover') {
    const base = structuredClone(schemas.discover)
    Object.assign(base.properties, {
      worldSeeds: list(
        subject ? obj({
          observation: text,
          form: text,
          tradeoff: text,
          changedCondition: text,
          consequence: text,
        }) : obj({
          name: text,
          movement: text,
          compositionArchetype: archetypeEnum,
          groundMode: groundEnum,
          brandMarkStyle: brandMarkEnum,
          material: text,
          ground: text,
          signatureObject: text,
          antiSlopAvoid: text,
          visualMedium: text,
          motionProfile: text,
        }, ['visualMedium', 'motionProfile']),
        2,
      ),
      appCompleteness: obj(
        {
          coreFlows: list(text, 3),
          realViews: list(text, 3),
          minRealItems: { type: 'integer', minimum: 5 },
          persistence: text,
          branchingWorkflows: list(text, 2),
          secondaryPanels: list(text, 2),
        },
        ['branchingWorkflows', 'secondaryPanels'],
      ),
      editorial: list(
        obj({
          id: { type: 'string', pattern: '^[a-z][a-z0-9_-]{0,47}$' },
          question: text,
          decision: one('include', 'defer', 'omit'),
          evidence: one('artifact', 'sample', 'verified', 'none'),
          note: text,
        }),
      ),
    })
    if (subject) {
      base.properties.sharedCase = text
      base.required.push('sharedCase')
    }
    if (editorial?.craft && !editorial.game) {
      base.properties.format = one('workspace','publication')
      base.required.push('format')
    }
    base.required.push('worldSeeds', 'appCompleteness', 'editorial')
    return base
  }
  if (role === 'research') {
    return obj({
      ...(editorial.scouting ? {scouting:require('./scouting').schema} : {}),
      ...(preflight ? {
        evidence: list(obj({
          id: { ...text, pattern: '^\\S+$' },
          title: text,
          url: { ...text, pattern: '^https?://[^/\\s?#]+\\S*$' },
          kind: one(editorial.game ? 'game' : 'web', 'art', 'type'),
          locator: text,
          observation: text,
          image: text,
          covers: { ...list(one(...(editorial.game
            ? require('./blueprint').GAME_ELEMENT_SLOTS
            : [...require('./blueprint').WEB_ELEMENT_SLOTS, ...(editorial.trace ? ['palette','composition','material','lettering','light','motion'] : [])]))), uniqueItems: true },
        }, ['covers']), 2),
      } : {}),
      categoryDefault: text,
      inferredImprovement: obj({
        gap: text,
        decision: text,
        journey: text,
        test: text,
      }),
      ...(focused ? {
        ...(subject ? {restrainedDefault: text} : {departure: text}),
        portfolio: structuralPortfolio,
      } : {
      portfolio: portfolioSchema,
      references: list(
        obj(
          {
            id: text,
            title: text,
            source: text,
            discipline: text,
            observation: text,
            avoid: text,
            opportunity: text,
            image: text,
          },
          ['image'],
        ),
        2,
      ),
      }),
      investigations: list(
        obj({ question: text, angle: text, avoid: text,
          ...(editorial?.craft ? {
            displayFamily: text,
            colorRelationship: { ...text, minLength: 25 },
            leadSourceId: text,
            ...(focused ? {typeReason: text} : {}),
            ...(subject ? {prediction: text} : {}),
            ...(subject && !preflight ? {rough: obj({screen:text, mobile:text})} : {}),
          } : {}),
        }),
        2,
      ),
      gaps: free,
    })
  }
  if (preflight && role === 'kit') return obj({ kit: text, prompt: text })
  if (role === 'author') {
    const isGame = Boolean(editorial?.game)
    return obj(
      {
        thesis: text,
        movement: text,
        designConcept: obj({
          compositionArchetype: archetypeEnum,
          groundMode: groundEnum,
          brandMarkStyle: brandMarkEnum,
          brandTreatment: text,
          focalCraft: text,
          distinctiveDetail: text,
          visualMedium: text,
          motionProfile: text,
        }, ['visualMedium', 'motionProfile']),
        signatureInteraction: text,
        colors: {
          ...map,
          additionalProperties: { type: 'string', pattern: '^#[a-fA-F0-9]{6}$' },
        },
        typography: obj(
          { display: text, body: text, mono: text, scaleRule: text },
          ['mono'],
        ),
        ...(focused ? {compositionProvenance:{...list(obj({screen:text,sourceId:text,appliedHere:text}),2),maxItems:3}} : {
          compositionProvenance: list(provenanceScreen, 3),
          elementProvenance: list(provenanceElement, 5),
        }),
        ...(editorial?.craft ? {
          contrastPairs: {...list(obj({
            view: one('screen','mobile',...(isGame ? ['setup','outcome'] : ['secondary'])),
            label: text, kind: one('text','large','graphic'),
            foreground: text, background: text,
            region: {...list(point,4),maxItems:4},
          }),4),maxItems:32},
        } : {}),
        antiSlopCheck: subject ? obj({screen:text, changedState:text, mobile:text}) : obj({
          avoidedCliche: text,
          swapLabelTest: text,
          squintTest: text,
        }),
        ...(isGame
          ? {
              gameCraft: obj({
                artMedium: text,
                playableHudDensity: text,
                characterAndStateCraft: text,
                worldToHudSeparation: text,
                removedClutter: text,
              }),
              setup: text,
              outcome: text,
              cleanPlay: text,
            }
          : {}),
        screen: text,
        mobile: text,
        secondary: text,
        toolkit: text,
        editable: text,
        screenSvg: text,
        intentionalDefault: text,
        tools: list(tool),
      },
      ['screenSvg', 'intentionalDefault', ...(isGame ? ['secondary'] : [])],
    )
  }
  if (role === 'jury' && concept) {
    return obj({
      choice: text,
      distinctPremises: { type: 'boolean' },
      layoutDiversityPassed: { type: 'boolean' },
      layoutDiversityEvidence: text,
      ...(editorial.scouting ? { openingPairs: openingPairs(labels) } : {}),
      difference: text,
      reason: text,
      admission: each(
        labels,
        obj({
          firstRead: text,
          ...reviewFields,
          craftCohesion: { type: 'boolean' },
          craftEvidence: text,
          antiSlopPassed: { type: 'boolean' },
          antiSlopEvidence: text,
          taskClarity: { type: 'boolean' },
          blockingDefects: free,
          refinements: free,
          decision: one('pass', 'revise'),
          action: text,
        }),
      ),
    })
  }
  if (role === 'build') {
    return obj({
      source: text,
      entry: text,
      implemented: map,
      implementedFlows: map,
      realViewsBuilt: list(text, 3),
      realItemCount: { type: 'integer', minimum: 5 },
      persistenceVerified: { type: 'boolean' },
      fidelityNotes: text,
      inferredOutcome: text,
      proofs: free,
      tools: list(tool),
      limitations: free,
      blocked: free,
    })
  }
  if (role === 'art') {
    return obj({
      ...reviewFields,
      ...(benchmark ? { benchmark: report('compare') } : {}),
      verdict,
      fidelity: { type: 'boolean' },
      antiSlopPassed: { type: 'boolean' },
      craftCohesion: { type: 'boolean' },
      findings: list(effect),
      actions: free,
      uncertainty: text,
    })
  }
  if (role === 'technical') {
    return obj({
      verdict,
      inferredVerified: { type: 'boolean' },
      productionComplete: { type: 'boolean' },
      findings: list(effect),
      actions: free,
      uncertainty: text,
    })
  }
  return structuredClone(schemas[role])
}
function live(role,studio,concept,bound,inventory,editorial){
  const schema=baseSchema(role,studio,concept,bound,inventory,editorial)
  return require('./screen-evidence').schema(schema,role,editorial)
}
function baseSchema(
  role,
  studio,
  concept = false,
  bound = false,
  inventory,
  editorial,
) {
  if (editorial?.preview === 'fast') return fastSchema(role, concept, editorial)
  const schema = structuredClone(schemas[role])
  const add = (fields) => {
    Object.assign(schema.properties, fields)
    schema.required.push(...Object.keys(fields))
  }
  if (editorial) {
    if(editorial.scouting && role==='research')add({scouting:require('./scouting').schema})
    const { items, labels } = editorial
    if(editorial.scouting && role==='jury' && concept) add({openingPairs:openingPairs(labels)})
    const ui = editorial.game?.ui
    const combined = editorial.preview === 'quick' && editorial.visual
    if (editorial.preview && editorial.visual && role === 'aesthetic') {
      add({
        study: obj({
          element: text,
          gameOrProductRef: text,
          method: { type: 'string', pattern: '^https://[^\\s]+$' },
          observed: text,
          choice: text,
          ...(editorial.game?.scenePreview
            ? {
                silhouette: text,
                edges: text,
                lightAndSurface: text,
                detailBudget: text,
              }
            : { spatialRule: text, typeAndColor: text, subjectDetail: text }),
        }),
      })
      schema.properties.photo = obj({
        file: text,
        source: text,
        rights: text,
        subject: text,
      })
      schema.properties.photoGap = obj({ source: text, reason: text })
    }
    if (
      editorial.preview &&
      editorial.visual &&
      !editorial.game &&
      role === 'editor'
    )
      add({
        photography: obj({
          need: one('required', 'compare', 'unneeded'),
          reason: text,
        }),
      })
    if (editorial.preview && editorial.visual && role === 'author')
      schema.properties.intentionalDefault = text
    if (editorial.game?.scenePreview && ['aesthetic', 'author'].includes(role))
      add({ sceneProof: text })
    else if (
      (editorial.editablePreviews || editorial.game?.scenePreview) &&
      ['aesthetic', 'identity', 'author'].includes(role)
    )
      add({ editable: text })
    const reading = editorial.game?.reading
    const pair = (def) => obj({ setup: def, outcome: def })
    if (ui && role === 'editor') add({ interfaceGoals: pair(text) })
    if (editorial.game?.portfolio && role === 'research')
      add(editorial.game.structural ? {portfolio:structuralPortfolio,categoryDefault:text,departure:text} : { portfolio: portfolioSchema })
    if (editorial.game?.portfolio && role === 'author')
      add(editorial.game.structural ? {compositionProvenance:{...list(obj({screen:text,sourceId:text,appliedHere:text}),2),maxItems:3}} : {
        compositionProvenance: list(provenanceScreen, 3),
        elementProvenance: list(provenanceElement, 5),
      })
    if (editorial.game?.playtest && role === 'research') {
      const inquiry = schema.properties.investigations.items
      inquiry.properties.study = obj({
        gameSource: text,
        levelSource: text,
        ...(reading
          ? {
              systems: one(...require('./reading-list').ids('systems')),
              levels: one(...require('./reading-list').ids('levels')),
              prediction: text,
              readingLimit: text,
            }
          : {}),
        ...(ui
          ? { menus: pair(obj({ ref: text, detail: text, principle: text })) }
          : {}),
        observation: text,
        limit: text,
      })
      inquiry.required.push('study')
    }
    if (editorial.game?.playtest && role === 'maker')
      add({
        play: obj({
          gameSource: text,
          levelSource: text,
          ...(reading ? { systemResult: text, layoutResult: text } : {}),
          observed: text,
          adaptation: text,
          teaching: text,
          variation: text,
          pressure: text,
          metric: text,
          miss: text,
          recovery: text,
          success: text,
        }),
      })
    if (editorial.game && role === 'author')
      add({
        gameArt: obj({
          silhouette: text,
          lighting: text,
          worldToHud: text,
          camera: text,
          interaction: text,
          removedCopy: text,
          visibleLabels: free,
          ...(ui
            ? {
                interfaceProof: obj({
                  ...pair(
                    obj({
                      target: rectangle,
                      after: text,
                      feedback: rectangle,
                      construction: text,
                      menuRef: text,
                    }),
                  ).properties,
                  type: obj({
                    faces: list(text, 2),
                    trial: { type: 'integer', minimum: 0, maximum: 1 },
                    sample: text,
                    decision: text,
                  }),
                  worldSignals: free,
                  exchange,
                }),
              }
            : {}),
          ...(editorial.game.playtest
            ? {
                cleanPlay: text,
                playView: one('secondary', ...items),
                hud: list(
                  obj({ element: text, purpose: text, failureIfHidden: text }),
                  0,
                ),
                typeTest: text,
              }
            : {}),
        }),
      })
    if (editorial.visual && role === 'aesthetic')
      add({
        artDirection: obj({
          medium: text,
          defaultLayout: text,
          relationship: text,
          translation: text,
          remove: text,
        }),
      })
    if (editorial.visual && role === 'author')
      add({
        alternative: obj({
          trial: { type: 'integer', minimum: 0, maximum: 1 },
          mobile: text,
          constant: text,
          changed: text,
          decision: text,
        }),
      })
    if (role === 'critic')
      schema.properties.assessment = obj(
        Object.fromEntries(labels.map((k) => [k, visualVerdict])),
      )
    if (editorial.game?.playtest && role === 'critic') {
      const result = structuredClone(visualVerdict)
      if (ui) {
        result.properties.interfaceRead = uiReading
        result.required.push('interfaceRead')
      }
      result.properties.repairStage = one('author', 'maker', 'aesthetic')
      schema.properties.assessment = obj(
        Object.fromEntries(labels.map((k) => [k, result])),
      )
    }
    const each = (keys, spec) =>
      obj(Object.fromEntries(keys.map((k) => [k, spec])))
    if (editorial.standard) {
      const axes = require('./benchmarks').axes
      if (role === 'research')
        add({
          products: list(
            obj({
              name: text,
              url: text,
              relationship: one('direct', 'adjacent'),
              entry: text,
              inside: text,
              returnPath: text,
              visual: text,
              function: text,
              content: text,
              limit: text,
            }),
            3,
          ),
        })
      if (role === 'editor') {
        add({
          transfers: each(
            axes,
            obj({
              examples: list(text, 2),
              journey: text,
              need: text,
              origin: one('brief', 'agent'),
              gap: text,
              decision: text,
              reject: text,
              test: text,
            }),
          ),
        })
        if (editorial.standard === 'game')
          add({
            releasePlan: obj({
              unit: text,
              scope: one('series', 'system', 'bounded'),
              examples: list(text, 2),
              basis: text,
              menu: text,
              techniques: list(text, 2),
              blocks: each(
                require('./progression').blocks,
                obj({
                  count: { type: 'integer', minimum: 1 },
                  difference: text,
                  completion: text,
                }),
              ),
            }),
            gameArc: obj({
              frontDoor: text,
              early: text,
              counter: text,
              adaptation: text,
              recovery: text,
              mastery: text,
              return: text,
            }),
          })
      }
      if (role === 'technical' && editorial.standard === 'game')
        add({
          replay: each(
            ['oldTactic', 'changedTactic', 'retry', 'return'],
            obj({ passed: { type: 'boolean' }, input: text, observed: text }),
          ),
        })
      if (role === 'experience')
        add({
          benchmarkReview: each(
            axes,
            obj({
              state: text,
              preserved: { type: 'boolean' },
              evidence: text,
            }),
          ),
        })
      if (editorial.standard === 'web') {
        if (role === 'author')
          schema.properties.photoUse = each(
            ['desktop', 'mobile'],
            obj({ source: rectangle, page: rectangle }),
          )
        if (role === 'jury' && concept) {
          const flag = { type: 'boolean' }
          add({
            construction: each(
              labels,
              obj({
                medium: one(
                  'flat illustration',
                  'photography',
                  'lettering',
                  'instrument',
                  'layered illustration',
                  '3D',
                  'other',
                ),
                type: one(
                  'display serif',
                  'display sans',
                  'workhorse',
                  'custom',
                  'other',
                ),
                action: one(
                  'clipped',
                  'filled',
                  'text',
                  'object',
                  'outline',
                  'native',
                  'other',
                ),
                structure: one(
                  'split',
                  'list',
                  'canvas',
                  'sequence',
                  'grid',
                  'document',
                  'spatial',
                  'other',
                ),
                recognizable: flag,
                materialHolds: flag,
                productCopy: flag,
                sharedTaskVisible: flag,
                evidence: text,
              }),
            ),
          })
          schema.properties.bindingQuote = text
        }
      }
    }
    if (role === 'author') {
      add({
        fit: obj({
          expectation: text,
          wrongDomain: text,
          colorTrial: text,
          typeTrial: text,
          reason: text,
        }),
      })
      schema.properties.screenSvg = text
      if (items.length)
        add({
          contentViews: each(
            items,
            obj({
              desktop: text,
              mobile: text,
              desktopRegion: rectangle,
              mobileRegion: rectangle,
              disclosure: text,
              placement: text,
            }),
          ),
        })
    }
    if (role === 'jury' && concept && combined) {
      add({
        admission: each(
          labels,
          obj({
            firstRead: text,
            visibleCraft: text,
            alternative: text,
            ...(ui ? { interfaceRead: uiReading } : {}),
            ...(items.length ? { answers: each(items, text) } : {}),
            defects: free,
            decision: one('pass', 'revise'),
            action: text,
            repairStage: one('author', 'aesthetic'),
          }),
        ),
      })
    } else if (role === 'jury' && concept) {
      const assessment = obj({
        ...(editorial.game
          ? {
              gameFit: obj({
                modelAndSpace: text,
                ...(ui
                  ? {
                      interfaceFit: obj({
                        construction: text,
                        action: text,
                        defects: free,
                      }),
                    }
                  : {}),
                thumbReach: text,
                copyAndColor: text,
                ...(editorial.game.playtest
                  ? {
                      readWithoutHud: text,
                      levelDecision: text,
                      unnecessaryUi: free,
                    }
                  : {}),
              }),
            }
          : {}),
        domain: text,
        palette: text,
        typography: text,
        credibility: text,
        controls: text,
        decision: one('pass', 'revise'),
        action: text,
        ...(items.length ? { answers: each(items, text) } : {}),
      })
      if (editorial.game?.playtest)
        assessment.properties.repairStage = one('author', 'maker', 'aesthetic')
      add({ admission: each(labels, assessment) })
    }
    if (role === 'art' && items.length)
      add({
        contentReview: each(
          items,
          obj({
            visible: { type: 'boolean' },
            credible: { type: 'boolean' },
            evidence: text,
          }),
        ),
      })
    if (role === 'build' && items.length) {
      schema.properties.contentCaptures = each(
        items,
        obj({ capture: { type: 'integer', minimum: 0 }, region: rectangle }),
      )
      schema.if = { properties: { blocked: { type: 'array', maxItems: 0 } } }
      schema.then = { required: ['contentCaptures'] }
    }
  }
  if (inventory && role === 'discover') add({ inventory: keyed(text) })
  if (inventory && role === 'build') {
    schema.properties.rendered = keyed(
      obj({ capture: { type: 'integer', minimum: 0 }, region: rectangle }),
    )
    schema.if = { properties: { blocked: { type: 'array', maxItems: 0 } } }
    schema.then = {
      required: [...(schema.then?.required || []), 'rendered'],
      properties: {
        rendered: { type: 'object', required: Object.keys(inventory) },
      },
    }
  }
  if (inventory && role === 'aesthetic')
    schema.properties.elements.required = Object.keys(inventory)
  if (inventory && role === 'author')
    add({
      applications: obj(
        Object.fromEntries(
          Object.keys(inventory).map((k) => [
            k,
            obj({
              view: one('screen', 'secondary', 'toolkit', 'mobile'),
              region: rectangle,
              continuity: text,
            }),
          ]),
        ),
      ),
    })
  if (inventory && role === 'art')
    add({
      continuity: obj(
        Object.fromEntries(
          Object.keys(inventory).map((k) => [
            k,
            obj({ preserved: { type: 'boolean' }, evidence: text }),
          ]),
        ),
      ),
      synthesis: obj({
        original: { type: 'boolean' },
        reason: text,
        palette: text,
        controls: text,
        substitutions: text,
      }),
      slopReview: text,
    })
  if (bound && role === 'author')
    add({
      targets: across(
        obj({ screen: rectangle, mobile: rectangle, adaptation: text }),
      ),
    })
  if (bound && role === 'art')
    add({
      transferReview: across(
        obj({ visible: { type: 'boolean' }, evidence: text }),
      ),
      slopReview: text,
    })
  if (studio && role === 'author')
    add({
      mobile: text,
      structure: text,
      secondary: text,
      layerTrace: obj(Object.fromEntries(layers.map((k) => [k, text]))),
    })
  if (studio && role === 'jury' && concept)
    add({
      layers: obj(
        Object.fromEntries(
          [...layers, 'composition'].map((k) => [
            k,
            obj({ distinct: { type: 'boolean' }, evidence: text }),
          ]),
        ),
      ),
      risks: map,
    })
  return schema
}
module.exports = {
  uiReading,
  schemas,
  check,
  live,
  layers,
  checkLive(role, data, studio, concept, bound, inventory, editorial) {
    const fn = validate.compile(
      live(role, studio, concept, bound, inventory, editorial),
    )
    if (!fn(data)) throw Error(validate.errorsText(fn.errors))
  },
}
