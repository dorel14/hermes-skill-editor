# Skill Editor for Hermes

[Français](README.fr.md)

Adds a **Skill editor** page to the Hermes Webapp and Hermes Desktop: create a skill, import a Markdown file, or edit an existing `SKILL.md`, for the agent you choose. The UI follows Hermes' language, in English or French.

![Editing a skill](docs/screenshots/edit.png)

## Features

- **New skill**: name, category, description and content.
- **Import a .md**, with the button or by dropping the file on the page. A file without a YAML header gets one, built from the file name and its first paragraph, for you to review before saving. If the skill already exists, you choose between updating it and importing under another name.
- **Edit any skill Hermes lists**: your own, the agent's, those from external folders, and those that ship with Hermes or come from the hub. Skills managed by a catalog provider are read-only.
- **Pick the agent** (profile) at the top of the page. One install covers every agent.
- **No silent overwrite**: before saving, the page reads the skill again and asks if it changed since you opened it.

![Importing a Markdown file](docs/screenshots/import.png)

## Install

In the Webapp or Desktop, install a plugin from `dorel14/hermes-skill-editor`.

By hand: copy [`desktop/plugin.js`](desktop/plugin.js) to the path below, then reload the page. `<Hermes root>` is `/opt/data` in the official Docker image and `~/.hermes` elsewhere. Keep the folder name.

```
<Hermes root>/desktop-plugins/hermes-skill-editor/plugin.js
```

Requires Hermes 1.0.6 or later. No build step, no Python, no gateway restart.

## Good to know

- Hermes refuses a new description longer than 60 characters. **Shorten** cuts it and keeps the full text in the skill body. To change the limit, set `skills.index_desc_limit` (60 to 1024) in the profile's `config.yaml`.
- Changes apply to new sessions.
- Once you edit a skill that ships with Hermes or comes from the hub, updates no longer replace it.
- Only `SKILL.md` is handled, not `references/`, `scripts/`, `templates/` or `assets/`.

## What it reads and writes

- **Reads**: the skills of the chosen agent, the list of agents, and that agent's configuration, from which it uses only `skills.index_desc_limit`. A file from your computer is read only when you pick or drop it.
- **Writes**: `SKILL.md` files, only when you press Create or Save. Writes go through Hermes' own routes (`POST /api/skills`, `PUT /api/skills/content`), so its validation and security scan apply.
- **Network**: only the Hermes backend you are connected to. No third party, no telemetry.
- No agent tools, hooks, shell commands, background work, credentials or dependencies.

The plugin SDK has no method to read or write a skill's content, so the page calls those routes with `window.hermesDesktop.api`. `hermes plugins validate` passes and reports this as a point for reviewers.

## See also

[Memory Manager](https://github.com/XijlI/hermes-memory-manager) edits Hermes' memory files and the skills the agent created, with their support files, archive and preview. Skill Editor covers what it leaves out: importing Markdown files, and editing the other skills.

## Development

`node --test tests/plugin.test.mjs` and `pytest`. Commits follow [Conventional Commits](https://www.conventionalcommits.org/); versions and releases are computed from them. Details in the [French README](README.fr.md).

## License

[MIT](LICENSE)
