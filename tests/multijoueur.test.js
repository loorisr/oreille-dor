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
    assert.equal(await p.textContent('#clab'), 'Temps restant')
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

test('un hôte malveillant ne peut pas injecter de HTML', async () => {
  const { hote, invite } = await partie(await b.joueur(), await b.joueur(), 'duel')
  await hote.evaluate(() => {
    const d = JSON.parse(JSON.stringify(jeu.vm(jeu.W.sts[1]))), mal = '<img src=x onerror="window.pirate=1">'
    d.msg = mal; d.msgSeq = 999; d.say = mal; d.saySeq = 999
    d.tracks = [{ id: mal, col: mal, amb: false, lost: 0, ok: false, cls: null, sol: null, sv: 0, ping: null, last: { x: 0, y: 0, bt: 0, bg: 0, b: 0 }, meas: { length: mal }, fan: [] }]
    for (let i = 0; i < 3; i++) jeu.dc.send(JSON.stringify({ k: 'vm', g: jeu.W.g, d }))
  })
  await invite.waitForTimeout(500)
  assert.equal(await invite.evaluate(() => window.pirate), undefined)
  await hote.context().close(); await invite.context().close()
})
