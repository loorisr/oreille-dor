const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { banc, solo } = require('./outils')

let b, j
before(async () => { b = await banc(); j = await b.joueur() })
after(() => b.fermer())

test('le menu met la partie en pause et permet de la reprendre', async () => {
  const p = await solo(j)
  await p.waitForFunction(() => jeu.W.t > jeu.W.t0 + 2)
  await p.click('#menu')
  const t = await p.evaluate(() => jeu.W.t)
  await p.waitForTimeout(700)
  assert.equal(await p.evaluate(() => jeu.W.t), t, 'la partie ne doit pas avancer derrière le menu')
  await p.click('#res')
  await p.waitForFunction(t => jeu.W.t > t, t)
  assert.equal(await p.isVisible('#ov'), false)

  // Échap ouvre et ferme le menu ; une pause voulue par le joueur est conservée
  await p.click('#pz')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#res')
  await p.keyboard.press('Escape')
  assert.equal(await p.isVisible('#ov'), false)
  assert.equal(await p.evaluate(() => jeu.W.run), false)
  await p.close()
})

test('le menu du départ ne propose pas de reprise', async () => {
  const p = await j.ouvrir()
  assert.equal(await p.$('#res'), null)
  await p.keyboard.press('Escape')
  assert.equal(await p.isVisible('#ov'), true)
  await p.close()
})

test('clavier : Espace active le bouton choisi, sinon met en pause ; rien ne passe derrière le menu', async () => {
  const p = await solo(j)
  const etat = () => p.evaluate(() => ({ run: jeu.W.run, arr: jeu.W.sts[0].arr, cap: jeu.W.sts[0].ent.oh }))
  await p.focus('[data-a=bow]')
  await p.keyboard.press('Space')
  assert.deepEqual(await etat(), { run: true, arr: 'bow', cap: 90 })

  await p.click('[data-h="30"]') // après un clic, Espace reste le raccourci de pause
  await p.keyboard.press('Space')
  assert.deepEqual(await etat(), { run: false, arr: 'bow', cap: 120 })
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Alt+ArrowLeft')
  assert.equal((await etat()).cap, 125)

  await p.click('#menu')
  await p.keyboard.press('ArrowRight')
  assert.equal((await etat()).cap, 125)
  await p.close()
})

test('la durée part de zéro au lancement', async () => {
  const p = await solo(j)
  assert.match(await p.textContent('#clk'), /^0:00:0\d$/)
  await p.evaluate(() => jeu.endGame({ A: { win: true, title: 'Fin', txt: '' } }))
  await p.waitForSelector('#again')
  assert.match(await p.textContent('#card'), /Durée : 0:00:\d\d\./)
  await p.close()
})

test('rien n’est demandé à un serveur tiers, et la police est embarquée', async () => {
  const seul = await b.joueur()
  const p = await solo(seul)
  await p.evaluate(() => document.fonts.ready)
  assert.deepEqual(seul.demandes.filter(u => !u.startsWith('https://jeu.test/')), [])
  assert.equal(await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').length > 0), true)
  assert.equal(seul.demandes.some(u => u.includes('/lib/')), false, 'Trystero ne doit être chargé qu’en multijoueur')
  assert.deepEqual(p.erreurs, [])
  await p.close()
})

test('un lien mal formé ne bloque pas le jeu', async () => {
  const p = await j.ouvrir('#j=%E0%A4%A')
  await p.click('#back')
  await p.click('[data-m=solo]')
  await p.click('#bgo')
  await p.waitForFunction(() => jeu.W.t > jeu.W.t0 + 1)
  assert.deepEqual(p.erreurs, [])
  await p.close()
})
