# Oreille d'or

Simulation de sonar de sous-marin moderne, jouable dans le navigateur, sur téléphone comme sur ordinateur. Tu tiens la console d'un opérateur sonar : écouter sans être entendu, identifier chaque bruiteur à sa signature, puis calculer la position d'une cible sans jamais la voir.

En solo contre l'ordinateur, ou à deux en pair-à-pair direct, sans serveur de jeu.

**▶ Jouer : https://loorisr.github.io/oreille-dor/**

<p>
  <img src="docs/cascade.png" width="24%" alt="Cascade gisement / temps">
  <img src="docs/lofar.png" width="24%" alt="LOFAR">
  <img src="docs/tactique.png" width="24%" alt="Plot tactique et TMA">
  <img src="docs/menu.png" width="24%" alt="Menu des modes">
</p>

> « Oreilles d'or » est le surnom des analystes en guerre acoustique de la Marine nationale.

## Modes de jeu

| Mode | Joueurs | Objectif |
|---|---|---|
| **Solo** | 1 | Trouver un sous-marin adverse très discret au milieu du trafic, le classer, le localiser et le torpiller avant qu'il ne t'entende et ne tire. |
| **Coopération** | 2 | Même mission sur un seul sous-marin, avec deux postes. L'opérateur sonar voit les écrans acoustiques, le commandant voit le plot tactique, manœuvre et tire. Il faut se parler. |
| **Duel** | 2 | Deux sous-marins identiques se chassent. Le premier qui torpille l'autre gagne. |
| **Sous-marin contre frégate** | 2 | Duel asymétrique. La frégate est rapide (28 nœuds) et pinge souvent, mais elle est bruyante. Le sous-marin est lent et discret. Le sous-marin gagne aussi s'il tient une heure. |

Dans tous les modes, chaque joueur a 3 torpilles et 4 leurres, et toucher un bâtiment neutre fait perdre la partie.

## Les écrans

- **Cascade gisement / temps** : chaque trace verticale est un bruiteur, et le temps défile vers le bas. Touche une trace pour y pointer le faisceau. S'il est pointé sur une piste, il la suit.
- **LOFAR** (fréquence / temps) : les raies des machines du bruiteur visé, avec l'effet Doppler. Un sous-marin invisible en large bande se trahit parfois par une raie isolée. Touche une raie pour ouvrir le **vernier**, un zoom sur 8 Hz où le décalage Doppler se lit : il donne la vitesse d'approche de la cible.
- **DEMON** : l'analyse du bruit d'hélice. Touche le pic de la ligne d'arbre pour afficher ses harmoniques. Le nombre de pales est la fréquence des pales divisée par celle de la ligne d'arbre. Une fois la piste classée, le régime donne la vitesse.
- **Plot tactique** : pistes, lignes de relèvement, échos de ping, torpilles et solution TMA, avec sa zone probable et le graphe des résidus.
- **Écoute** : l'audio au casque. On entend le bruit de mer, le battement d'hélice au rythme réel des pales, les raies audibles et les pings.

## Comment jouer

1. **Détecter** : repère les traces sur la cascade et pointe le faisceau dessus.
2. **Créer une piste** : le bouton « Créer une piste » suit le bruiteur sous le faisceau.
3. **Lever l'ambiguïté** : l'antenne remorquée donne deux gisements symétriques par rapport à ton cap. Vire, puis attends qu'elle se stabilise (environ une minute).
4. **Classer** : Marchand, Pêche, Militaire surface ou Sous-marin, d'après les raies LOFAR et le nombre de pales.
5. **TMA** (analyse du mouvement de la cible) : tiens une route quelques minutes, vire d'au moins 30°, puis lance la TMA auto. Elle affiche une **zone probable**, par exemple « 4,1 à 5,2 km » : tant que la zone est large, la solution n'est pas fiable, même avec un faible résidu. Pour la resserrer, vire encore, ou donne à la piste sa vitesse (DEMON), un Doppler (LOFAR) ou un écho de ping.
6. **Tirer** : la torpille est filoguidée. Elle rejoint le but à 30 nœuds, corrigée par tes relèvements tant que tu gardes le contact, puis attaque à 50 nœuds. Allumée trop tôt ou trop tard à cause d'une mauvaise distance, elle s'épuise ou passe à côté. Il faut une minute entre deux tirs.

**Rester discret.** La vitesse fait du bruit. Au-delà d'un seuil, l'hélice cavite et s'entend de très loin ; plus tu es profond, plus ce seuil est haut (9,6 nœuds à 60 m, 15 nœuds à 200 m). La **couche** arrête une bonne partie du son : passe dessous ou dessus pour te cacher, et change d'immersion pour écouter ce qui se cache de l'autre côté.

**Le ping** n'est pas un mode : chaque appui envoie une seule impulsion. Les échos reviennent après leur aller-retour (13 s pour 10 km) et donnent la distance, mais tu révèles ta position. Il faut ensuite attendre la recharge.

**Une torpille arrive** : le temps repasse à ×1 et son relèvement s'affiche en rouge. Accélère, éloigne-toi, change de côté de la couche et largue un leurre.

**Au clavier** : ← et → changent le cap de 5°, Espace met en pause, Échap ouvre et ferme le menu. En solo, le menu met la partie en pause.

## Multijoueur sans serveur

Les deux navigateurs se relient directement par WebRTC. Il n'y a aucun serveur de jeu : [Trystero](https://github.com/dmotz/trystero) les met en relation à partir d'un simple code de partie.

1. L'hôte choisit un mode et touche **Partager le lien** (ou montre le QR code, affiché d'office sur ordinateur).
2. L'autre joueur ouvre le lien : la partie démarre toute seule.

L'invité peut aussi toucher **Rejoindre une partie** et taper le code à 8 caractères.

Si l'invité perd la connexion ou recharge la page, il retrouve sa place dans la partie en rouvrant le même lien. L'hôte, lui, doit garder la page ouverte : c'est son navigateur qui fait tourner la partie. Sur ordinateur, elle continue s'il change d'onglet. Sur téléphone, elle se fige tant que la page n'est pas à l'écran, et l'invité en est averti. Le jeu empêche la mise en veille de l'écran quand le navigateur le permet.

**Ce qui passe par des tiers** : pour la mise en relation seulement, des relais [Nostr](https://nostr.com) publics transportent des messages chiffrés, et des serveurs STUN publics (Google, Cloudflare) indiquent à chaque appareil son adresse publique. Les données de jeu passent ensuite directement d'un appareil à l'autre. Aucun serveur TURN (relais) n'est utilisé : certains réseaux mobiles ou d'entreprise (NAT symétrique) peuvent bloquer la connexion. Dans ce cas, passez par un partage de connexion ou le même Wi-Fi.

### Relier sans Internet

Le bouton **Relier sans Internet** remplace la mise en relation automatique par un échange à la main, sans Trystero ni relais :

1. L'hôte envoie son lien d'invitation, ou montre son QR code.
2. L'autre joueur l'ouvre et renvoie le code de réponse affiché.
3. L'hôte colle ce code : la connexion démarre. S'il est sur téléphone, il peut aussi scanner le QR de réponse : la page qui s'ouvre transmet le code à l'onglet de la partie.

Coche « Wi-Fi local uniquement » pour ne contacter aucun serveur STUN non plus.

L'hôte fait tourner la simulation : il envoie l'état et les lignes de cascade à l'autre joueur, qui renvoie ses ordres.

## Réalisme

Le modèle est simplifié mais repose sur les principes réels du sonar passif :

- **Bilan sonar** : niveau source, pertes de propagation (sphériques puis cylindriques, plus l'absorption), bruit ambiant, bruit propre, gain d'antenne et seuil de détection.
- **Couche** (thermocline) : tirée au hasard entre 75 et 130 m, elle coûte jusqu'à 10 dB au son qui la traverse, et le double à un écho.
- **Bruit propre** croissant avec la vitesse. L'antenne remorquée est moins gênée par son propre bruit, mais elle est instable après un virage.
- **Antennes** : l'antenne d'étrave a un angle mort arrière. L'antenne remorquée a une ambiguïté bâbord/tribord et une résolution dégradée dans l'axe.
- **Signatures** : raies tonales par type de bâtiment, effet Doppler, nombre de pales, régime d'hélice proportionnel à la vitesse et cavitation qui dépend de l'immersion.
- **TMA par relèvements seuls** : la distance n'est observable qu'après une manœuvre du porteur, et l'incertitude est calculée et affichée. Si la cible a manœuvré, seules les mesures récentes comptent.
- **Son à sa vitesse** : les échos et les interceptions arrivent avec le retard de leur trajet, à 1500 m/s.
- **Manœuvres** : le trafic change de route selon son métier. En solo, le sous-marin adverse te cherche, ralentit pour écouter au moindre doute, s'approche en zigzag, tire, et esquive tes torpilles avec ses leurres.

Toutes les valeurs et signatures sont **fictives**. La propagation n'est pas calculée par rayons : la couche est une simple perte, sans zone d'ombre ni de convergence.

## Installation

Aucune compilation : le jeu tient dans `index.html`. La seule bibliothèque, Trystero, est fournie dans `lib/` et n'est chargée qu'en multijoueur. En solo, le jeu ne contacte aucun autre serveur que celui qui l'héberge.

- **En local** : ouvre `index.html` dans Chrome, Firefox ou Safari. Les liens d'invitation pointent alors vers la version en ligne.
- **Sur ton propre serveur** : il faut du HTTPS, que Trystero exige pour chiffrer la mise en relation.
- **GitHub Pages** : dans *Settings → Pages*, choisis *Deploy from a branch*, puis la branche `main` et le dossier `/ (root)`. Le jeu sera disponible à `https://loorisr.github.io/oreille-dor/`.

Le multijoueur ne fonctionne pas dans les environnements qui bloquent WebRTC, comme certains aperçus intégrés ou iframes sandboxées.

## Structure

```
index.html   le jeu complet (HTML, CSS, JavaScript)
lib/         Trystero, compilé en un seul fichier
fonts/       police Barlow Semi Condensed
tests/       tests automatiques, à lancer en local
docs/        captures d'écran du README
.nojekyll    désactive Jekyll sur GitHub Pages
```

### Lancer les tests

Il faut Node 22 ou plus récent. Les tests jouent de vraies parties dans Chromium, à un et à deux joueurs, avec un faux relais : aucun accès à Internet n'est nécessaire une fois l'installation faite.

```sh
npm install
npx playwright install chromium
npm test
```

### Mettre à jour Trystero

```sh
npm i trystero@0.27.0 esbuild
echo "export {joinRoom} from 'trystero'" | npx esbuild --bundle --minify --format=iife \
  --global-name=Trystero --target=es2022 --legal-comments=none > trystero.js
```

Remets en tête du fichier le commentaire de licence, place-le dans `lib/` avec son numéro de version, puis change la constante `LIB` dans `index.html`. La liste des relais est dans la constante `RELAYS`. Les deux joueurs doivent avoir la même version. Si tu changes le format des échanges entre joueurs, augmente aussi la constante `PROTO` : le jeu refuse alors de relier deux versions différentes.

## Pistes d'évolution

- Propagation par rayons : zones d'ombre et de convergence, écho du fond
- Sonar d'interception plus détaillé, classification de l'émetteur
- Scénarios et niveaux de difficulté

## Licence

Le jeu est sous licence [MIT](LICENSE). Trystero est aussi sous licence MIT, et la police Barlow sous [SIL Open Font License](fonts/OFL.txt).
