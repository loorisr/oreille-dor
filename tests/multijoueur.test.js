const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { banc, inviter, partie, finir, attendreLien, attendreTexte } = require('./outils')

let b
before(async () => { b = await banc() })
after(() => b.fermer())

test('un lien suffit pour se relier, et les ordres de l’invité arrivent', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'duel')
  await invite.click('[data-h="30"]')
  await hote.waitForFunction(() => jeu.W.sts[1].ent.lastTurn > jeu.W.t0)
  assert.deepEqual([hote.erreurs, invite.erreurs], [[], []])
  await hote.context().close(); await invite.context().close()
})

test('revanche : l’invité voit le nouveau briefing, puis la nouvelle fin', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'duel')
  await finir(hote, 'Fin 1')
  await attendreTexte(invite, '#card', /Fin 1 \(invité\)/)
  await hote.click('#again')
  await invite.waitForSelector('#bgo')
  await hote.click('#bgo'); await invite.click('#bgo')
  await invite.waitForFunction(() => jeu.V && jeu.V.run)
  await finir(hote, 'Fin 2')
  await attendreTexte(invite, '#card', /Fin 2 \(invité\)/)
  assert.equal(await invite.isVisible('#ov'), true)
  await hote.context().close(); await invite.context().close()
})

test('un troisième joueur est refusé, l’invité qui recharge retrouve sa place', async () => {
  const { hote, invite, ancre } = await partie(await b.joueur(), await b.joueur(), 'duel')
  const intrus = await (await b.joueur()).ouvrir(ancre)
  await attendreTexte(intrus, '#js', /déjà deux joueurs/)
  await intrus.context().close()

  const partieNo = await hote.evaluate(() => jeu.W.g)
  await invite.reload()
  await invite.waitForSelector('#bgo')
  await invite.waitForFunction(() => jeu.V)
  assert.equal(await hote.evaluate(() => jeu.W.g), partieNo)
  await attendreTexte(hote, '#msg', /de retour/)
  await hote.context().close(); await invite.context().close()
})

test('invité parti : l’hôte est prévenu, la partie s’arrête et « Rejouer » marche', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'duel')
  await invite.goto('about:blank')
  await attendreLien(hote, 'lost')
  await attendreTexte(hote, '#msg', /Liaison perdue/)
  assert.equal(await hote.evaluate(() => jeu.W.run), false)
  await finir(hote, 'Fin')
  await hote.click('#again')
  await hote.waitForSelector('#bgo')
  assert.deepEqual(hote.erreurs, [])
  await hote.context().close(); await invite.context().close()
})

test('sous-marin contre frégate : code tapé à la main et temps restant affiché', async () => {
  const j = await b.joueur()
  const { hote } = await inviter(j, 'asym')
  await hote.click('[data-o=frig]')
  const invite = await j.ouvrir() // même navigateur : deux onglets doivent pouvoir jouer ensemble
  await invite.click('[data-m=join]')
  await invite.fill('#ic', ' ' + (await hote.textContent('.code')).toLowerCase())
  await invite.waitForSelector('#bgo')
  assert.match(await invite.textContent('#card h1'), /Tu es le sous-marin/)
  await hote.click('#bgo'); await invite.click('#bgo')
  for (const p of [hote, invite]) {
    await attendreTexte(p, '#clk', /^0:59:/)
    assert.equal(await p.textContent('#clab'), 'Reste')
  }
  await j.ctx.close()
})

test('le menu n’arrête pas une partie à deux et permet d’y revenir', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'coop')
  for (const p of [hote, invite]) {
    await p.click('#menu')
    const t = await p.evaluate(() => jeu.V.t)
    await p.waitForFunction(t => jeu.V.t > t + 2, t)
    await p.click('#res')
    assert.equal(await p.isVisible('#ov'), false)
  }
  await hote.context().close(); await invite.context().close()
})

test('onglet de l’hôte masqué : la partie continue ; page figée : l’invité est prévenu', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'duel')
  const attendreAvance = async () => { const t = await invite.evaluate(() => jeu.V.t); await invite.waitForFunction(t => jeu.V.t > t + 5, t) }
  // onglet masqué : plus d'images, mais les minuteurs tournent
  await hote.evaluate(() => {
    window.raf = window.requestAnimationFrame
    window.requestAnimationFrame = f => { window.suite = f }
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
  })
  await hote.waitForFunction(() => window.suite, null, { polling: 100 })
  await attendreAvance()
  assert.doesNotMatch(await invite.textContent('#msg'), /ne répond plus/)
  // téléphone verrouillé : plus rien ne tourne
  await hote.evaluate(() => delete document.hidden)
  await attendreTexte(invite, '#msg', /ne répond plus/)
  // retour
  await hote.evaluate(() => { window.requestAnimationFrame = window.raf; window.raf(window.suite) })
  await attendreAvance()
  await invite.waitForFunction(() => !/ne répond plus/.test(document.querySelector('#msg').textContent))
  await hote.context().close(); await invite.context().close()
})

test('coopération : le sonar mesure au vernier, le commandant plonge, tire et largue un leurre', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'coop')
  const role = await invite.evaluate(() => document.body.className)
  const [sonar, cdt] = role === 'r-sonar' ? [invite, hote] : [hote, invite]
  assert.equal(await sonar.evaluate(() => document.body.className), 'r-sonar')
  assert.equal(await cdt.evaluate(() => document.body.className), 'r-cmd')
  // un cargo seul, bien audible, à 8 km par le travers
  await hote.evaluate(() => {
    const W = jeu.W, s = W.sts[0], o = s.ent, e = W.ents.find(x => x.T.nom === 'Cargo')
    W.ts = 1; W.ents = W.ents.filter(x => !x.ai || x === e || x.T.enemy); const ia = W.ents.find(x => x.ai && x.T.enemy); ia.x = o.x + 60000; ia.decs = ia.torps = 0
    Object.assign(e, { x: o.x, y: o.y + 8000, c: 90, oh: 90, v: 6, ov: 6, tLeg: 1e9 })
    for (let i = 0; i < 40; i++) jeu.wStep(true)
    jeu.exec(s, { c: 'sel', v: s.ac.find(a => a.e === e).b })
  })
  await sonar.click('#mk')
  await sonar.waitForFunction(() => jeu.V.tracks.length === 1)
  const d = await sonar.locator('#wL').boundingBox()
  await sonar.locator('#wL').click({ position: { x: d.width * 60 / 500, y: 20 } })
  await sonar.waitForFunction(() => { const c = document.querySelector('#cZ'), g = c.getContext('2d').getImageData(0, 0, c.width, 3).data; return jeu.V.vf !== null && g.some((v, i) => i % 4 === 1 && v > 60) }, null, { timeout: 15000 })
  await sonar.click('#cls [data-k="Marchand"]')

  assert.equal(await sonar.isVisible('#feu'), false)
  assert.equal(await sonar.isVisible('#dec'), false)
  assert.equal(await cdt.isVisible('#vn'), false)
  await cdt.click('#zs [data-i="200"]')
  await cdt.click('#dec')
  await hote.evaluate(() => { const s = jeu.W.sts[0], e = s.ac.find(a => a.e.T.nom === 'Cargo').e; s.tracks[0].sol = { x: e.x, y: e.y, t0: jeu.W.t, c: 90, v: 6 } })
  await cdt.click('#tlist [data-tk=T1]')
  await cdt.click('#feu')
  await sonar.waitForFunction(() => jeu.V.torps === 2 && jeu.V.decs === 3 && jeu.V.own.oz === 200 && jeu.V.tp.length === 1)
  assert.deepEqual([hote.erreurs, invite.erreurs], [[], []])
  await hote.context().close(); await invite.context().close()
})

test('un hôte malveillant ne peut pas injecter de HTML, quel que soit le champ', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'duel')
  // une piste complète, une torpille en vue, puis chaque valeur de l'état remplacée tour à tour par du HTML
  const n = await hote.evaluate(async () => {
    const mal = '<img src=x onerror="window.pirate=1">', base = JSON.parse(JSON.stringify(jeu.vm(jeu.W.sts[1])))
    base.tracks = [{ id: 'T1', col: '#fff', amb: false, lost: 0, cls: 'Marchand', sol: { x: 0, y: 5000, t0: base.t, c: 0, v: 5 }, sv: 1, ping: { r: 1 }, vk: 5, nd: 1, tw: 0,
      unc: [[0, 5000, 0, 5, base.t], [0, 6000, 0, 5, base.t]], last: { x: 0, y: 0, bt: 0, bg: 0, b: 0 }, meas: [[1, 0, 0, 0], [9, 0, 0, 0]], fan: [[0, 0, 0]] }]
    Object.assign(base, { al: [10], tp: [[0, 0, 0, 1]], fixes: [{ x: 0, y: 0, t: base.t }], vf: 60, fol: 'T1', end: { win: true, title: 't', txt: 't' }, truth: [{ n: 'n', x: 0, y: 0, c: 0, v: 0, z: 60, me: false }] })
    const chemins = [], voir = (o, p) => { for (const k in o) { const q = [...p, k]; chemins.push(q); if (o[k] && typeof o[k] === 'object') voir(o[k], q) } }
    voir(base, [])
    let seq = 1000
    for (const fin of [false, true]) for (const c of chemins) {
      const d = JSON.parse(JSON.stringify(base))
      if (!fin) d.end = d.truth = null
      let o = d; for (const k of c.slice(0, -1)) o = o && o[k]
      if (!o) continue
      d.msgSeq = d.saySeq = d.tracks[0].sv = ++seq
      o[c.at(-1)] = mal
      jeu.dc.send(JSON.stringify({ k: 'vm', g: jeu.W.g, d }))
      await new Promise(r => setTimeout(r, 25))
    }
    return chemins.length
  })
  assert.ok(n > 80, n + ' champs')
  await invite.waitForTimeout(500)
  assert.equal(await invite.evaluate(() => window.pirate), undefined)
  assert.equal(await invite.evaluate(() => document.querySelectorAll('img').length), 0)
  await hote.context().close(); await invite.context().close()
})
