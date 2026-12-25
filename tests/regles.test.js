const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { banc } = require('./outils')

let b, p
before(async () => { b = await banc(); p = await (await b.joueur()).ouvrir() })
after(() => b.fermer())

/* Monde neuf, puis validation d'une solution décalée par rapport à la vérité. */
const valider = (ecart, classe = 'Sous-marin') => p.evaluate(([d, cls]) => {
  jeu.newWorld('solo', {})
  const W = jeu.W, s = W.sts[0], o = s.ent
  for (let i = 0; i < 30; i++) jeu.wStep(true)
  const a = s.ac.find(a => a.e.T.enemy), g = (a.b + (d.gisement || 0)) * Math.PI / 180, r = a.r * (1 + (d.distance || 0))
  const tk = { id: 'T1', e: a.e, cls, meas: [], sol: { x: o.x + r * Math.sin(g), y: o.y + r * Math.cos(g), t0: W.t, c: a.e.c + (d.cap || 0), v: a.e.v + (d.vitesse || 0) } }
  s.tracks.push(tk)
  jeu.validate(s, tk)
  return { ok: tk.ok, dit: s.say, gagne: !!(s.end && s.end.win) }
}, [ecart, classe])

test('une solution juste, ou dans les tolérances, est acceptée', async () => {
  for (const e of [{}, { distance: .1, gisement: 5, cap: 15, vitesse: 2 }]) {
    const r = await valider(e)
    assert.equal(r.gagne, true, JSON.stringify(e))
    assert.match(r.dit, /^Solution validée\. Écarts/)
  }
})

test('une solution hors tolérance est refusée, sans révéler les écarts', async () => {
  // le gisement compte : à la bonne distance mais du mauvais côté, ce n'est pas une solution
  for (const e of [{ gisement: 150 }, { gisement: 12 }, { distance: .2 }, { cap: 25 }, { vitesse: 4 }]) {
    const r = await valider(e)
    assert.equal(r.gagne, false, JSON.stringify(e))
    assert.match(r.dit, /^Solution refusée/)
    assert.doesNotMatch(r.dit, /%|°/)
  }
  assert.equal((await valider({}, 'Marchand')).gagne, false)
})

test('après un refus, il faut attendre avant de valider à nouveau', async () => {
  const r = await p.evaluate(() => {
    jeu.newWorld('solo', {})
    const W = jeu.W, s = W.sts[0]
    for (let i = 0; i < 30; i++) jeu.wStep(true)
    const e = s.ac.find(a => a.e.T.enemy).e
    const juste = () => ({ x: e.x, y: e.y, t0: W.t, c: e.c, v: e.v })
    const tk = { id: 'T1', e, cls: 'Marchand', meas: [], sol: juste() }
    const essai = () => { tk.sol = juste(); jeu.validate(s, tk); return { dit: s.say, gagne: !!s.end } }
    const refus = essai()
    tk.cls = 'Sous-marin'
    const tropTot = essai()
    for (let i = 0; i < 60; i++) jeu.wStep(true)
    return [refus, tropTot, essai()]
  })
  assert.match(r[0].dit, /refusée/)
  assert.match(r[1].dit, /possible dans 60 s/)
  assert.equal(r[1].gagne, false)
  assert.equal(r[2].gagne, true)
})

test('le message d’état tient dans une trame de 16 Ko, même en fin de longue partie', async () => {
  const n = await p.evaluate(() => {
    jeu.newWorld('duel', {})
    const W = jeu.W, s = W.sts[1]
    for (let i = 0; i < 6200; i++) jeu.wStep(true)
    for (const a of s.ac) { s.sel = a.b; a.seB = a.seT = 9; jeu.exec(s, { c: 'track' }) }
    for (const tk of s.tracks) for (let i = 0; i < 240; i++) tk.meas.push({ t: W.t - 1500 + i * 6, x: -54321.123, y: -54321.123, h: 123.4, bt: 123.456, bg: 123.456 })
    return { pistes: s.tracks.length, octets: JSON.stringify(JSON.stringify({ k: 'vm', g: W.g, d: jeu.vm(s) })).length }
  })
  assert.ok(n.pistes >= 3, 'le cas doit rester exigeant')
  assert.ok(n.octets < 16000, n.octets + ' octets')
})
