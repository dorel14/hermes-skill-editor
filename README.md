# hermes-skill-editor

Ajoute une page **Éditeur de skills** à la webapp Hermes (et à Hermes Desktop) : créer un skill, importer un fichier Markdown, modifier un skill existant.

## Installation

Dans la webapp : installez le plugin depuis l'URL de ce dépôt, ou copiez le dossier à la main dans la racine Hermes (`/opt/data` dans l'image Docker officielle, `~/.hermes` ailleurs) :

```
<racine Hermes>/desktop-plugins/hermes-skill-editor/plugin.js
```

Le nom du dossier doit rester `hermes-skill-editor`. Rechargez la page de la webapp. Pas de build, pas de Python, pas de redémarrage du gateway. Une seule copie suffit pour tous les agents.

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
