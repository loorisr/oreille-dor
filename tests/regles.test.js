const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { banc, solo } = require('./outils')

let b, p
before(async () => {
  b = await banc()
  p = await (await b.joueur()).ouvrir()
  await p.evaluate(() => {
    const D = Math.PI / 180
    /* aides : avancer de n secondes, placer un bâtiment, partie neuve, piste toute faite */
    window.avancer = (n, pre) => { for (let i = 0; i < n && !jeu.W.over; i++) jeu.wStep(!!pre) }
    window.placer = (e, r, b, o = {}) => { const m = jeu.W.sts[0].ent; Object.assign(e, { x: m.x + r * Math.sin(b * D), y: m.y + r * Math.cos(b * D), tLeg: 1e9 }, o); if ('c' in o) e.oh = o.c; if ('v' in o) e.ov = o.v; if ('z' in o) e.oz = o.z; return e }
    window.neuf = (mode = 'solo', opt = {}) => { jeu.newWorld(mode, opt); const W = jeu.W; W.run = W.started = true; W.lay = 100; return { W, s: W.sts[0], o: W.sts[0].ent, ia: W.ents.find(e => e.ai && e.T.enemy) } }
    window.pister = (s, e, cls) => { const tk = { id: 'T' + s.nid++, e, col: '#fff', useGhost: false, amb: false, h0: 0, meas: [], cls, sol: { x: e.x, y: e.y, t0: jeu.W.t, c: e.c, v: e.v }, sv: 0, lost: 0, ping: null, vk: null, dops: [], unc: null, tw: 0 }; s.tracks.push(tk); return tk }
    window.seul = (W, ...gardes) => { W.ents = W.ents.filter(e => !e.ai || gardes.includes(e)) }
  })
})
after(() => b.fermer())
beforeEach(() => p.evaluate(() => { if (window.hasard) Math.random = window.hasard; else window.hasard = Math.random }))

test('TMA : la zone annoncée contient la vraie distance, et un virage la resserre', async () => {
  const r = await p.evaluate(() => {
    const l = []
    for (let n = 0; n < 40; n++) {
      const { s, o, ia } = neuf(); placer(ia, 3000 + Math.random() * 2500, Math.random() * 360, { z: 60, v: 6 })
      avancer(60, true); s.sel = s.ac.find(a => a.e === ia).b; jeu.exec(s, { c: 'track' })
      const tk = s.tracks.find(t => t.e === ia); if (!tk) continue
      avancer(420, true); jeu.autoTMA(s, tk); if (!tk.unc) continue
      const avant = jeu.span(tk.unc, jeu.W.t, o).wide
      jeu.exec(s, { c: 'helm', v: 60 }); avancer(540, true); jeu.exec(s, { c: 'helm', v: -120 }); avancer(540, true); jeu.autoTMA(s, tk)
      const z = jeu.span(tk.unc, jeu.W.t, o), d = Math.hypot(ia.x - o.x, ia.y - o.y)
      l.push({ avant, apres: z.wide, dedans: d > z.r[0] * .97 && d < z.r[1] * 1.03 })
    }
    return l
  })
  assert.ok(r.length >= 25, r.length + ' cas')
  assert.ok(r.filter(x => x.dedans).length / r.length > .8, 'zone juste dans ' + r.filter(x => x.dedans).length + '/' + r.length)
  const med = k => r.map(x => x[k]).sort((a, b) => a - b)[r.length >> 1]
  assert.ok(med('apres') < med('avant') / 2, `${med('avant')} puis ${med('apres')}`)
})

test('régime d’hélice : proportionnel à la vitesse, pour tous les bâtiments', async () => {
  const r = await p.evaluate(() => { neuf('asym', { side: 'sub' }); avancer(200, true); return jeu.W.ents.map(e => [e.T.nom, e.rpm / e.v / e.T.tpn]) })
  for (const [nom, k] of r) assert.ok(Math.abs(k - 1) < .031, nom + ' ' + k)
})

test('ping : chaque écho revient après son aller-retour, et la couche affaiblit les échos', async () => {
  const r = await p.evaluate(() => {
    const essai = z => {
      const { W, s, o, ia } = neuf(); seul(W, ia); placer(ia, 6000, 0, { v: 0, z }); o.ov = o.v = 0; avancer(1)
      jeu.exec(s, { c: 'ping' }); const avant = s.fixes.length; let t = 0
      while (!s.fixes.length && t < 60) { avancer(1); t++ }
      return { avant, t, n: s.fixes.length, d: s.fixes[0] && Math.hypot(s.fixes[0].x - o.x, s.fixes[0].y - o.y) }
    }
    return [essai(60), essai(200)]
  })
  assert.equal(r[0].avant, 0)
  assert.equal(r[0].t, 8, 'aller-retour de 6 km à 1500 m/s')
  assert.ok(Math.abs(r[0].d - 6000) < 300)
  assert.equal(r[1].n, 0, 'sous la couche, à 6 km, un sous-marin ne renvoie pas d’écho')
})

test('le trafic manœuvre et reste dans la zone', async () => {
  const r = await p.evaluate(() => {
    const { W, s } = neuf(), l = W.ents.filter(e => e.ai && !e.T.enemy), caps = l.map(e => new Set([Math.round(e.oh)]))
    for (let k = 0; k < 1080; k++) { avancer(10, true); l.forEach((e, i) => caps[i].add(Math.round(e.oh))) }
    return l.map((e, i) => ({ nom: e.T.nom, caps: caps[i].size, d: Math.hypot(e.x - s.ent.x, e.y - s.ent.y) }))
  })
  for (const e of r) { assert.ok(e.caps > 3, e.nom + ' ' + e.caps); assert.ok(e.d < 45000, e.nom + ' ' + e.d) }
})

test('adversaire : un doute le fait ralentir pour écouter, une torpille le fait fuir et larguer un leurre', async () => {
  const r = await p.evaluate(() => {
    const { W, s, o, ia } = neuf(); seul(W, ia); placer(ia, 7000, 0, { v: 7, z: 60, c: 90 })
    s.meter = 45; avancer(40); const ecoute = ia.v
    s.meter = 0; placer(ia, 3000, 0, { v: 5, z: 60, c: 180 }); ia.torps = 0
    jeu.launch(o, () => ({ x: ia.x, y: ia.y, t0: W.t, c: ia.c, v: ia.v })); avancer(75)
    const t = W.ents.find(e => e.T === jeu.TYPES.torp), az = Math.atan2(ia.x - t.x, ia.y - t.y) * 180 / Math.PI
    return { ecoute, v: ia.v, fuite: Math.abs(jeu.dAng(ia.oh, az)), leurres: ia.decs, alerte: ia.alert }
  })
  assert.ok(r.ecoute < 4.5, 'vitesse ' + r.ecoute)
  assert.ok(r.v > 9 && r.alerte && r.fuite < 60, JSON.stringify(r))
  assert.ok(r.leurres < 4)
})

test('immersion : la couche masque, et l’hélice cavite plus tôt près de la surface', async () => {
  const r = await p.evaluate(() => {
    const { W, s, o, ia } = neuf(); seul(W, ia); placer(ia, 5000, 0, { v: 6, z: 60 })
    const niveau = () => { jeu.acoustics(s); return s.ac[0].seT }
    const meme = niveau(); ia.z = 200; const masque = niveau(); o.z = 200; const ensemble = niveau()
    const bruit = (z, v) => jeu.slOf({ T: jeu.TYPES.smn, z, v, ai: false })
    jeu.exec(s, { c: 'imm', v: 5000 }); const borne = o.oz; jeu.exec(s, { c: 'imm', v: 60 }); avancer(30, true)
    return { perte: meme - masque, ensemble: Math.abs(ensemble - meme), haut: bruit(60, 13) - bruit(200, 13), lent: bruit(60, 6) - bruit(200, 6), borne, z: o.z }
  })
  assert.ok(r.perte > 9, 'perte ' + r.perte)
  assert.ok(r.ensemble < .01)
  assert.ok(r.haut > 5, 'cavitation ' + r.haut)
  assert.equal(r.lent, 0)
  assert.equal(r.borne, 350)
  assert.equal(r.z, 170, 'un mètre par seconde')
})

test('tir : refusé sans solution, sans classe, hors de portée, tube vide ou trop tôt', async () => {
  const r = await p.evaluate(() => {
    const { W, s, o, ia } = neuf(); seul(W, ia); placer(ia, 5000, 0, { v: 0, z: 60 })
    const tk = pister(s, ia, null), sol = tk.sol, dits = [], feu = () => { jeu.exec(s, { c: 'feu', id: tk.id }); dits.push(s.say) }
    tk.sol = null; feu(); tk.sol = sol; feu(); tk.cls = 'Sous-marin'; tk.sol = { ...sol, y: o.y + 30000 }; feu()
    const avant = o.torps; tk.sol = sol; feu(); feu(); const apres = o.torps
    avancer(60); W.over = false; o.torps = 0; feu()
    return { dits, avant, apres }
  })
  const attendu = [/Pas encore de solution/, /Classe la piste/, /Hors de portée/, /Torpille lancée/, /Tube prêt dans/, /Plus de torpilles/]
  attendu.forEach((m, i) => assert.match(r.dits[i], m))
  assert.deepEqual([r.avant, r.apres], [3, 2])
})

/* Tir sur un but qui reste sur sa route : l'issue ne dépend que des règles. */
const tir = (mode, cible, ecart = 0) => p.evaluate(([mode, cible, ecart]) => {
  const { W, s, o, ia } = neuf(mode), e = cible === 'adverse' ? ia : cible === 'joueur' ? W.sts[1].ent : W.ents.find(x => x.T.nom === cible)
  seul(W, e); placer(e, 4000, 0, { v: 4, c: 90, z: cible === 'adverse' || cible === 'joueur' ? 60 : 5 }); if (ia) ia.decs = ia.torps = 0
  if (cible === 'adverse') ia.react = 1e9 // il n'esquive pas
  const tk = pister(s, e, 'Sous-marin'); tk.sol.y += ecart
  jeu.exec(s, { c: 'feu', id: tk.id }); const auTir = W.over; let t = 0, ts = 0; W.ts = 15
  while (!W.over && t < 900) { avancer(1); t++; if (W.sts[1] && W.sts[1].al.length && !ts) ts = W.ts }
  return { auTir, t, ts, A: W.sts[0].end, B: W.sts[1] && W.sts[1].end, dit: s.msg, alerte: W.sts[1] && W.sts[1].msg }
}, [mode, cible, ecart])

test('torpille : c’est l’impact qui décide, pas le tir', async () => {
  const bon = await tir('solo', 'adverse')
  assert.equal(bon.auTir, false)
  assert.ok(bon.t > 120, 'impact après ' + bon.t + ' s')
  assert.equal(bon.A.win, true)

  const neutre = await tir('solo', 'Cargo')
  assert.equal(neutre.A.win, false)
  assert.match(neutre.A.title, /Mauvaise cible/)

  const rate = await tir('solo', 'adverse', 7500) // solution à 11,5 km pour un but à 4 km
  assert.equal(rate.A, null)
  assert.match(rate.dit, /fin de course/)
})

test('duel : la cible entend la torpille, le temps repasse à ×1, et chacun reçoit son issue', async () => {
  const r = await tir('duel', 'joueur')
  assert.equal(r.ts, 1)
  assert.match(r.alerte, /TORPILLE|Torpille|torpille/)
  assert.equal(r.A.win, true)
  assert.equal(r.B.win, false)
  const n = await tir('duel', 'Cargo')
  assert.deepEqual([n.A.win, n.B.win], [false, true])
})

test('leurre : il attire une torpille sur deux environ, et le stock est limité', async () => {
  const r = await p.evaluate(() => {
    let pris = 0; const N = 120
    for (let k = 0; k < N; k++) {
      const { W, s, o } = neuf('duel'), e = W.sts[1].ent; seul(W); placer(e, 3000, 0, { v: 6, c: 0, z: 60 })
      jeu.launch(o, () => ({ x: e.x, y: e.y, t0: W.t, c: 0, v: 6 })); const t = W.ents.at(-1)
      let g = 0; while (!(t.on && Math.hypot(t.x - e.x, t.y - e.y) < 1500) && g++ < 400) avancer(1)
      jeu.decoy(e); avancer(3); if (t.lock && t.lock.T === jeu.TYPES.leurre) pris++
    }
    const { s, o } = neuf('duel'); let n = 0; for (let k = 0; k < 10; k++) { if (jeu.decoy(o)) n++; avancer(20, true) }
    return { pris: pris / N, n, reste: jeu.W.ents.filter(e => e.T === jeu.TYPES.leurre).length }
  })
  assert.ok(r.pris > .2 && r.pris < .6, 'part leurrée ' + r.pris)
  assert.equal(r.n, 4)
})

test('sans torpille, la partie se termine', async () => {
  const r = await p.evaluate(() => {
    const un = (mode, opt, qui) => { const { W } = neuf(mode, opt); W.t -= W.t % 10; qui(W).forEach(s => { s.ent.torps = 0 }); avancer(10); return W.sts.map(s => s.end && s.end.win) }
    return { solo: un('solo', {}, W => [W.sts[0]]), un: un('duel', {}, W => [W.sts[0]]), deux: un('duel', {}, W => W.sts), fregate: un('asym', { side: 'frig' }, W => [W.sts[0]]) }
  })
  assert.deepEqual(r, { solo: [false], un: [null, null], deux: [false, false], fregate: [false, true] })
})

test('interface : hélice et Doppler mesurés à l’écran donnent la bonne vitesse', async () => {
  const q = await solo(await b.joueur())
  await q.click('#pz')
  const vrai = await q.evaluate(() => {
    const W = jeu.W, s = W.sts[0], o = s.ent, D = Math.PI / 180, e = W.ents.find(x => x.T.nom === 'Cargo'), pas = n => { for (let i = 0; i < n; i++) jeu.wStep(true) }
    W.ents = W.ents.filter(x => !x.ai || x === e)
    Object.assign(e, { x: o.x + 9000 * Math.sin(40 * D), y: o.y + 9000 * Math.cos(40 * D), c: 200, oh: 200, v: 13, ov: 13, tLeg: 1e9 }); pas(60)
    jeu.exec(s, { c: 'sel', v: s.ac[0].b }); jeu.exec(s, { c: 'track' }); jeu.exec(s, { c: 'cls', id: 'T1', v: 'Marchand' }); pas(200)
    return { arbre: e.rpm / 60, cap: e.c, v: e.v }
  })
  const toucher = async (sel, x) => { const d = await q.locator(sel).boundingBox(); await q.locator(sel).click({ position: { x: d.width * x, y: d.height / 2 } }) }
  await toucher('#wL', 60 / 500)
  await q.evaluate(() => { for (let i = 0; i < 80; i++) jeu.wStep(true) })
  await toucher('#wD', vrai.arbre / 40)
  await q.waitForSelector('#vitb:not([hidden])')
  const helice = parseFloat((await q.textContent('#vitb')).match(/[\d,]+/)[0].replace(',', '.'))
  assert.ok(Math.abs(helice - 13) < .8, 'hélice ' + helice)
  await q.click('#vitb')

  const at = await q.evaluate(() => { const a = jeu.W.sts[0].ac[0]; return { x: (60 * a.dop - jeu.V.vf + 4) / 8, vr: -13 * Math.cos((a.e.c - a.b) * Math.PI / 180) } })
  await toucher('#wZ', at.x)
  await q.waitForSelector('#dopb:not([hidden])')
  const [, sens, lu] = (await q.textContent('#roZ')).match(/(se rapproche|s'éloigne) à ([\d,]+) nds/)
  assert.ok(Math.abs((sens === 'se rapproche' ? 1 : -1) * parseFloat(lu.replace(',', '.')) - at.vr) < 2, `${sens} à ${lu}, vrai ${at.vr}`)
  await q.click('#dopb')
  await q.waitForFunction(() => { const t = jeu.V.tracks[0]; return t.nd === 1 && Math.abs(t.vk - 13) < .8 })
  await q.evaluate(() => { const W = jeu.W, s = W.sts[0]; W.run = true; W.ts = 1; jeu.exec(s, { c: 'ping' }); for (let i = 0; i < 20; i++) jeu.wStep(false); W.run = false; jeu.exec(s, { c: 'auto', id: 'T1' }) })
  await q.waitForFunction(() => /Zone probable/.test(document.querySelector('#roU').textContent))
  const [, km] = (await q.textContent('#roT')).match(/Dernier ping : ([\d,]+) km au 0\d\d°, il y a 0 min/)
  const r = await q.evaluate(() => jeu.W.sts[0].ac[0].r / 1000)
  assert.ok(Math.abs(parseFloat(km.replace(',', '.')) - r) < .4, `ping ${km}, vrai ${r}`)
  for (const t of ['#roT', '#roU', '#tres']) assert.doesNotMatch(await q.textContent(t), /NaN|undefined|null/)
  assert.deepEqual(q.erreurs, [])
})

test('le faisceau suit la piste pointée, jusqu’à ce qu’on pointe ailleurs', async () => {
  const r = await p.evaluate(() => {
    const { W, s } = neuf(), e = W.ents.find(x => x.T.nom === 'Cargo'); seul(W, e); placer(e, 5000, 0, { v: 15, c: 90 }); avancer(61, true)
    jeu.exec(s, { c: 'sel', v: s.ac[0].b }); jeu.exec(s, { c: 'track' }); const b0 = s.ac[0].b; avancer(300, true)
    const suivi = { bouge: Math.abs(jeu.dAng(s.ac[0].b, b0)), ecart: Math.abs(jeu.dAng(s.ac[0].b, s.sel)) }
    jeu.exec(s, { c: 'sel', v: 200 }); avancer(60, true)
    return { ...suivi, libre: s.sel, fol: s.fol }
  })
  assert.ok(r.bouge > 15 && r.ecart < 4, JSON.stringify(r))
  assert.deepEqual([r.libre, r.fol], [200, null])
})

test('le message d’état tient dans une trame de 16 Ko, même en fin de longue partie', async () => {
  const n = await p.evaluate(() => {
    const { W } = neuf('duel'), s = W.sts[1]
    avancer(6200, true)
    for (const a of s.ac) { s.sel = a.b; a.seB = a.seT = 9; jeu.exec(s, { c: 'track' }) }
    for (const tk of s.tracks) {
      for (let i = 0; i < 240; i++) tk.meas.push({ t: W.t - 1500 + i * 6, x: -54321.123, y: -54321.123, h: 123.4, bt: 123.456, bg: 123.456, s: .4 })
      tk.unc = Array.from({ length: 17 }, () => ({ x: -54321.123, y: -54321.123, c: 123.456, v: 12.345, t0: W.t }))
      tk.sol = tk.unc[0]; tk.ping = { r: 12345.678, b: 123.456789, t: W.t, x: -54321.123456, y: -54321.123456, ox: -54321.123456, oy: -54321.123456 }
    }
    for (let i = 0; i < 60; i++) s.fixes.push({ x: -54321.1, y: -54321.1, t: W.t })
    return { pistes: s.tracks.length, octets: JSON.stringify(JSON.stringify({ k: 'vm', g: W.g, d: jeu.vm(s) })).length }
  })
  assert.ok(n.pistes >= 3, 'le cas doit rester exigeant')
  assert.ok(n.octets < 16000, n.octets + ' octets')
  assert.ok(n.octets > 10000, 'le cas doit rester exigeant : ' + n.octets + ' octets')
})
