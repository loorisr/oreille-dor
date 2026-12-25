const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { banc, inviter, attendreTexte, RACINE } = require('./outils')

let b
before(async () => { b = await banc() })
after(() => b.fermer())

test('« Relier sans Internet » marche sans Trystero ni relais', async () => {
  const sans = { relais: 'mort', sansBibliotheque: true }
  const [a, c] = [await b.joueur(sans), await b.joueur(sans)]
  const { hote } = await inviter(a, 'duel')
  await attendreTexte(hote, '#hs', /Relier sans Internet/)
  await hote.click('#alt')
  await hote.waitForSelector('#ac')
  const lien = await hote.inputValue('#oc')
  assert.match(lien, /#j=SONAR-C/)
  const invite = await c.ouvrir('#' + lien.split('#')[1])
  await invite.waitForSelector('#rc')
  await hote.fill('#ac', await invite.inputValue('#rc'))
  await invite.waitForSelector('#bgo')
  await hote.click('#bgo')
  await invite.waitForFunction(() => jeu.V && jeu.V.run)
  await a.ctx.close(); await c.ctx.close()
})

test('relais injoignables : l’hôte est prévenu', async () => {
  const j = await b.joueur({ relais: 'mort' })
  const { hote } = await inviter(j, 'duel')
  await attendreTexte(hote, '#hs', /Aucun relais/)
  await j.ctx.close()
})

test('ouvert depuis un fichier local, l’hôte invite vers la version en ligne', async () => {
  const a = await b.joueur(), c = await b.joueur()
  await a.ctx.unroute('**/*')
  const hote = await a.ctx.newPage()
  await hote.goto(pathToFileURL(path.join(RACINE, 'index.html')).href)
  await hote.click('[data-m=coop]')
  await hote.waitForSelector('#oc')
  const lien = await hote.inputValue('#oc')
  assert.match(lien, /^https:\/\/loorisr\.github\.io\/oreille-dor\/#r=[2-9A-HJ-NP-Z]{8}$/)
  const invite = await c.ouvrir('#' + lien.split('#')[1])
  await invite.waitForSelector('#bgo')
  await a.ctx.close(); await c.ctx.close()
})

test('quitter le salon puis en ouvrir un autre ne mélange pas les invitations', async () => {
  const j = await b.joueur()
  const { hote, ancre } = await inviter(j, 'duel')
  await hote.click('#back')
  await hote.click('[data-m=coop]')
  await hote.waitForSelector('#oc')
  assert.notEqual('#' + (await hote.inputValue('#oc')).split('#')[1], ancre)
  await hote.click('#alt')
  await hote.click('#back') // pendant la préparation de l'invitation manuelle
  await hote.waitForTimeout(500)
  assert.deepEqual(hote.erreurs, [])
  assert.equal(await hote.isVisible('[data-m=solo]'), true)
  await j.ctx.close()
})
