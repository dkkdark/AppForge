const date = new Date().toISOString().slice(0, 10)
exports.extra = [
  {
    id: 'Pin',
    title: 'Poster',
    kind: 'art',
    url: 'https://www.pinterest.com/pin/123456789/',
    observation: 'Artist one | ' + date + ' | poster rhythm',
  },
  {
    id: 'Social',
    title: 'Letters',
    kind: 'type',
    url: 'https://www.behance.net/gallery/9999999/Letters',
    observation: 'Artist two | ' + date + ' | tall ink lettering',
  },
]
exports.system = source => {
  const values = {
    displayFontSize: '48px', bodyFontSize: '16px', buttonHeight: '44px',
    buttonPadding: '0 22px', buttonRadius: '4px', sectionGap: '32px',
  }
  return {
    aestheticLead: source,
    paletteBudget: { source, ground: '#ffffff', surface: '#f3f5fc', ink: '#0f172a', inkMuted: '#444444', accent: '#1d4ed8' },
    measuredTokens: {
      source, ...values,
      provenance: Object.fromEntries(Object.entries(values).map(([field, applied]) =>
        [field, { source, locator: 'catalog / ' + field, applied, reason: 'Keep the original scale for the same viewport' }])),
    },
  }
}
exports.mix = (order, a, b) => {
  if (order.components.some(c => c.id === 'view-screen') && !order.gameSpec)
    Object.assign(order, exports.system(a))
  order.transfers = []
  for (const [source, roles] of [
    [a, ['form', 'interaction']],
    [b, ['color', 'narrow']],
    ['Pin', ['color', 'form']],
    ['Social', ['type', 'mark']],
  ]) {
    for (const component of roles) {
      const c = order.components.find((r) => r.id === component)
      if (!c.sources.includes(source)) c.sources.push(source)
      order.transfers.push({
        component,
        source,
        take: 'Rhythm of ' + component,
        leave: 'Original logo',
        change: source + ' adapted ' + component,
      })
    }
  }
  const extra = order.components.slice(6)
  const sources = [a, b, 'Pin', 'Social']
  for (let i = 0; i < Math.ceil(extra.length / 4) * 4; i++) {
    const source = sources[i % 4]
    const c =
      extra[i] ||
      order.components.find(
        (c) =>
          !order.transfers.some(
            (t) => t.source === source && t.component === c.id,
          ),
      )
    if (!c.sources.includes(source)) c.sources.push(source)
    order.transfers.push({
      component: c.id,
      source,
      take: 'Scale',
      leave: 'Artwork',
      change: 'Compare area ' + c.id + ' ' + source,
    })
  }
  return order
}
