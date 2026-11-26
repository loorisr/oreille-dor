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
| **Solo** | 1 | Trouver un sous-marin adverse très discret au milieu du trafic, le classer et valider une solution de tir avant d'être contre-détecté. |
| **Coopération** | 2 | Même mission sur un seul sous-marin, avec deux postes. L'opérateur sonar voit les écrans acoustiques, le commandant voit le plot tactique. Il faut se parler. |
| **Duel** | 2 | Deux sous-marins identiques se chassent. Le premier qui valide une solution de tir sur l'autre gagne. |
| **Sous-marin contre frégate** | 2 | Duel asymétrique. La frégate est rapide (28 nœuds) et pinge souvent, mais elle est bruyante. Le sous-marin est lent et discret. Le sous-marin gagne aussi s'il tient une heure. |

## Les écrans

- **Cascade gisement / temps** : chaque trace verticale est un bruiteur, et le temps défile vers le bas. Touche une trace pour y pointer le faisceau.
- **LOFAR** (fréquence / temps) : les raies des machines du bruiteur visé, avec l'effet Doppler. Un sous-marin invisible en large bande se trahit parfois par une raie isolée.
- **DEMON** : l'analyse du bruit d'hélice. Touche le pic de la ligne d'arbre pour afficher ses harmoniques. Le nombre de pales est la fréquence des pales divisée par celle de la ligne d'arbre.
- **Plot tactique** : pistes, lignes de relèvement, échos de ping et solution TMA, avec le graphe des résidus.
- **Écoute** : l'audio au casque. On entend le bruit de mer, le battement d'hélice au rythme réel des pales, les raies audibles et les pings.

## Comment jouer

1. **Détecter** : repère les traces sur la cascade et pointe le faisceau dessus.
2. **Créer une piste** : le bouton « Créer une piste » suit le bruiteur sous le faisceau.
3. **Lever l'ambiguïté** : l'antenne remorquée donne deux gisements symétriques par rapport à ton cap. Vire, puis attends qu'elle se stabilise (environ une minute).
4. **Classer** : Marchand, Pêche, Militaire surface ou Sous-marin, d'après les raies LOFAR et le nombre de pales.
5. **TMA** (analyse du mouvement de la cible) : tiens une route quelques minutes, vire d'au moins 30°, puis lance la TMA auto. Tu peux aussi régler distance, cap et vitesse à la main jusqu'à un résidu proche de 1°.
6. **Valider** : la solution doit tomber à moins de 15 % en distance, 20° en cap et 3 nœuds en vitesse.

La vitesse fait du bruit : au-delà de 10 nœuds, un sous-marin devient audible de loin. « Émettre un ping » n'est pas un mode : chaque appui envoie une seule impulsion active. Elle donne la distance des échos, mais elle révèle ta position, puis il faut attendre la recharge.

## Multijoueur sans serveur

Les deux navigateurs se relient directement par WebRTC. Il n'y a aucun serveur de jeu : l'hôte envoie un lien, l'autre joueur renvoie un code court, par message, mail ou ce qu'ils veulent.

1. L'hôte choisit un mode et touche **Partager le lien**.
2. L'autre joueur ouvre le lien : son code de réponse est prêt, il touche **Partager** pour le renvoyer.
3. L'hôte colle ce code : la connexion démarre toute seule.

**Dans la même pièce**, chaque étape a aussi son QR code, affiché d'office sur ordinateur. L'invité scanne celui de l'hôte avec l'appareil photo de son téléphone. Si l'hôte est sur téléphone, il scanne à son tour le QR de réponse : la page qui s'ouvre transmet le code à l'onglet de la partie.

Si le lien ne s'ouvre pas dans le bon navigateur, l'invité peut aussi toucher **Rejoindre une partie** et y coller le lien ou le code.

- **Sur le même Wi-Fi** : coche « Wi-Fi local uniquement ». Aucun serveur externe n'est contacté.
- **À distance** : laisse la case décochée. Un serveur STUN public (`stun.l.google.com`) sert uniquement à découvrir l'adresse publique de chaque appareil ; aucun serveur TURN (relais) n'est utilisé, et les données de jeu passent ensuite directement d'un appareil à l'autre. Certains réseaux mobiles ou d'entreprise (NAT symétrique) peuvent bloquer la connexion. Dans ce cas, passez par un partage de connexion ou le même Wi-Fi.

L'hôte fait tourner la simulation : il envoie l'état et les lignes de cascade à l'autre joueur, qui renvoie ses ordres.

## Réalisme

Le modèle est simplifié mais repose sur les principes réels du sonar passif :

- **Bilan sonar** : niveau source, pertes de propagation (sphériques puis cylindriques, plus l'absorption), bruit ambiant, bruit propre, gain d'antenne et seuil de détection.
- **Bruit propre** croissant avec la vitesse. L'antenne remorquée est moins gênée par son propre bruit, mais elle est instable après un virage.
- **Antennes** : l'antenne d'étrave a un angle mort arrière. L'antenne remorquée a une ambiguïté bâbord/tribord et une résolution dégradée dans l'axe.
- **Signatures** : raies tonales par type de bâtiment, effet Doppler, nombre de pales, et régime d'hélice qui suit la vitesse.
- **TMA par relèvements seuls** : la distance n'est observable qu'après une manœuvre du porteur.
- **Contre-détection** : en solo, le sous-marin adverse t'entend selon ta vitesse et réagit.

Toutes les valeurs et signatures sont **fictives**. Pas de propagation par rayons ni de thermocline pour l'instant.

## Installation

Aucune dépendance ni compilation : tout tient dans `index.html`.

- **En local** : ouvre `index.html` dans Chrome, Firefox ou Safari.
- **GitHub Pages** : dans *Settings → Pages*, choisis *Deploy from a branch*, puis la branche `main` et le dossier `/ (root)`. Le jeu sera disponible à `https://loorisr.github.io/oreille-dor/`.

Le multijoueur ne fonctionne pas dans les environnements qui bloquent WebRTC, comme certains aperçus intégrés ou iframes sandboxées.

## Structure

```
index.html   le jeu complet (HTML, CSS, JavaScript, sans dépendance)
docs/        captures d'écran du README
.nojekyll    désactive Jekyll sur GitHub Pages
```

## Pistes d'évolution

- Thermocline et couches de propagation, avec choix de l'immersion
- Torpilles et contre-mesures
- Sonar d'interception plus détaillé, classification de l'émetteur
- Scénarios et niveaux de difficulté
