/* Banc de test : sert index.html dans Chromium et remplace les relais Nostr par un faux relais en mémoire.
   Aucun accès réseau n'est nécessaire, et le jeu lui-même n'est pas modifié. */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const RACINE = path.join(__dirname, '..')
const SITE = 'https://jeu.test/'
const DEMARRAGE = 'clearWF();menu();requestAnimationFrame(frame);route();'
const TYPES = { '.js': 'text/javascript', '.woff2': 'font/woff2' }

/* Le script du jeu est dans un bloc fermé : on ajoute à la copie servie un accès à son état (window.jeu). */
function page() {
  const src = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8')
  if (src.split(DEMARRAGE).length !== 2) throw new Error('Ligne de démarrage introuvable dans index.html : adapter DEMARRAGE')
  const acces = `window.jeu={get W(){return W},get V(){return V},get dc(){return dc},get room(){return room},get link(){return link},
    TYPES,UI,newWorld,preroll,wStep,acoustics,autoTMA,exec,launch,decoy,span,slOf,cavV,layer,endGame,vm,solAt,dAng,qrSVG};`
  return src.replace(DEMARRAGE, () => acces + DEMARRAGE)
}

/* Faux relais Nostr : redistribue chaque événement aux abonnés du même relais. */
function fauxRelais(abonnes) {
  return ws => {
    const moi = { url: ws.url(), ws, filtres: new Map() }
    abonnes.add(moi)
    ws.onClose(() => abonnes.delete(moi))
    ws.onMessage(brut => {
      const [type, a, filtre] = JSON.parse(brut)
      if (type === 'REQ') {
        moi.filtres.set(a, filtre)
        ws.send(JSON.stringify(['EOSE', a]))
      } else if (type === 'CLOSE') moi.filtres.delete(a)
      else if (type === 'EVENT') {
        ws.send(JSON.stringify(['OK', a.id, true, '']))
        const sujet = a.tags.find(t => t[0] === 'x')[1]
        for (const autre of abonnes)
          if (autre.url === moi.url)
            for (const [id, f] of autre.filtres)
              if (f.kinds.includes(a.kind) && f['#x'].includes(sujet)) autre.ws.send(JSON.stringify(['EVENT', id, a]))
      }
    })
  }
}

/* banc.joueur() ouvre un navigateur vierge ; joueur.ouvrir('#r=…') y ouvre le jeu. */
async function banc() {
  const html = page()
  const nav = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] })
  const abonnes = new Set()
  return {
    fermer: () => nav.close(),
    async joueur({ relais = 'ok', sansBibliotheque = false, ...options } = {}) {
      const ctx = await nav.newContext({ viewport: { width: 1280, height: 900 }, ...options })
      const demandes = []
      await ctx.route('**/*', r => {
        const url = new URL(r.request().url())
        demandes.push(url.href)
        if (url.origin + '/' !== SITE) return r.abort()
        if (url.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html })
        const fichier = path.join(RACINE, url.pathname)
        if ((sansBibliotheque && url.pathname.startsWith('/lib/')) || !fs.existsSync(fichier)) return r.abort()
        return r.fulfill({ contentType: TYPES[path.extname(fichier)] || 'application/octet-stream', body: fs.readFileSync(fichier) })
      })
      await ctx.routeWebSocket(/^wss:/, relais === 'ok' ? fauxRelais(abonnes) : ws => ws.close())
      return {
        ctx,
        demandes,
        async ouvrir(ancre = '') {
          const p = await ctx.newPage()
          p.erreurs = []
          p.on('pageerror', e => p.erreurs.push(e.message))
          await p.goto(SITE + ancre)
          return p
        }
      }
    }
  }
}

const solo = async joueur => {
  const p = await joueur.ouvrir()
  await p.click('[data-m=solo]')
  await p.click('#bgo')
  return p
}
const inviter = async (joueur, mode) => {
  const p = await joueur.ouvrir()
  await p.click(`[data-m=${mode}]`)
  await p.waitForSelector('#oc')
  return { hote: p, ancre: '#' + (await p.inputValue('#oc')).split('#')[1] }
}
/* deux joueurs reliés, partie lancée */
const partie = async (a, b, mode) => {
  const { hote, ancre } = await inviter(a, mode)
  const invite = await b.ouvrir(ancre)
  await invite.waitForSelector('#bgo')
  await hote.click('#bgo')
  await invite.click('#bgo')
  await invite.waitForFunction(() => jeu.V && jeu.V.run)
  return { hote, invite, ancre }
}
const finir = (hote, titre) =>
  hote.evaluate(t => jeu.endGame({ A: { win: true, title: t, txt: '' }, B: { win: false, title: t + ' (invité)', txt: '' } }), titre)
const attendreLien = (p, etat) => p.waitForFunction(e => jeu.link === e, etat, { timeout: 25000 })
const attendreTexte = (p, sel, motif) =>
  p.waitForFunction(([s, m]) => new RegExp(m).test(document.querySelector(s)?.textContent || ''), [sel, motif.source], { timeout: 15000 })

module.exports = { banc, solo, inviter, partie, finir, attendreLien, attendreTexte, RACINE }
