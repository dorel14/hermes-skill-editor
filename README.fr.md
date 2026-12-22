# hermes-skill-editor

[English](README.md)

Ajoute une page **Éditeur de skills** à la webapp Hermes (et à Hermes Desktop) : créer un skill, importer un fichier Markdown, modifier un skill existant.

## Installation

**Depuis la webapp** : installez un plugin avec l'adresse `dorel14/hermes-skill-editor`.

**À la main** : copiez [`desktop/plugin.js`](desktop/plugin.js) ici, puis rechargez la page. `<racine Hermes>` est `/opt/data` dans l'image Docker officielle, `~/.hermes` ailleurs :

```
<racine Hermes>/desktop-plugins/hermes-skill-editor/plugin.js
```

Le nom du dossier doit rester `hermes-skill-editor`. Pas de build, pas de Python, pas de redémarrage du gateway. Une seule copie suffit pour tous les agents. Demande Hermes 1.0.6 ou plus récent.

## Utilisation

- **Nouveau skill** : nom, catégorie, description et contenu.
- **Importer un .md** (bouton ou glisser-déposer) : un fichier sans en-tête YAML en reçoit un, déduit du nom du fichier et du premier paragraphe. Si le skill existe déjà, vous choisissez entre le mettre à jour et l'importer sous un autre nom.
- **Modifier** : choisissez un skill dans la liste, puis Enregistrer ou Ctrl+S.
- Le sélecteur en haut choisit l'agent (profil) concerné.

## À savoir

- Hermes refuse une nouvelle description de plus de 60 caractères. Le bouton **Raccourcir** la coupe et garde le texte complet dans le corps. La limite se règle avec `skills.index_desc_limit` (60 à 1024) dans le `config.yaml` du profil.
- Les changements s'appliquent aux nouvelles sessions.
- Si l'agent a modifié le skill pendant que vous l'éditiez, le plugin demande avant de remplacer sa version.
- Seul `SKILL.md` est géré, pas les dossiers `references/`, `scripts/`, `templates/` et `assets/`.

## Technique

Un seul fichier ESM, sans dépendance. Les écritures passent par les routes de Hermes (`POST /api/skills`, `PUT /api/skills/content`), qui gardent leurs validations et leur analyse de sécurité. Le SDK n'expose pas encore ces écritures : le plugin les appelle par `window.hermesDesktop.api`, ce que `hermes plugins validate` signale comme un point à relire, sans le refuser.

Testé avec Hermes 1.0.6 (commit `fefaa465`, 22/12/2026).

## Développement et publication

Mêmes workflows que [hermes-whoosh-memory](https://github.com/dorel14/hermes-whoosh-memory) :

- **CI** : lint, syntaxe et tests, à chaque push sur `main` et chaque PR. Vérifie aussi que le SDK de Hermes exporte tout ce que le plugin importe.
- **Commits** : vérifie que les commits et le titre d'une PR suivent [Conventional Commits](https://www.conventionalcommits.org/fr/). En local : `git config core.hooksPath .githooks`.
- **Release** : après un CI vert sur `main`, calcule la version d'après les commits (`fix` → corrective, `feat` → mineure), met à jour les fichiers et le CHANGELOG, crée le tag et la release GitHub. Ne modifiez pas les numéros de version à la main.
- **Catalog** : après une release, ouvre ou met à jour la PR du catalogue Hermes. Sans le secret `CATALOG_TOKEN`, il s'arrête avec un avertissement.

Tests en local : `node --test tests/plugin.test.mjs` et `pytest`.

## Licence

[MIT](LICENSE)
