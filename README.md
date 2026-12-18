# espd-demo

A European Single Procurement Document (ESPD) service implementation using plain HTML, CSS, and JavaScript.

Repository: <https://github.com/OP-TED/espd-demo> · Live demo: <https://op-ted.github.io/espd-demo/>

## Features

- **Two roles**: Buyer (ESPD Request) and Economic Operator (ESPD Response)
- **Six-part wizard**: Step-by-step form covering all ESPD parts (I–VI)
- **Dynamic rendering**: Form generated from the compiled UI model bundle under `model/generated/ui/` (loaded via `index.json`)
- **Conditional logic**: ONTRUE/ONFALSE visibility based on indicator answers
- **Persistent state**: Answers saved to localStorage, restored on reload
- **XML export**: Generate UBL-compliant ESPD Request/Response XML
- **XML import**: Load existing ESPD documents to continue editing
- **i18n ready**: Translation keys resolved from `i18n/` folder (English included)
- **Accessible**: Built on Pico CSS (WCAG AA), semantic HTML, ARIA attributes, keyboard navigation, skip links

## Running Locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000 in your browser.

`npm run dev` starts `dev-server.js`, a small Node server that serves the static
files **and** proxies the two server-dependent APIs to avoid browser CORS
restrictions:

- `/api/ted/*`  → `https://api.ted.europa.eu` (TED notice lookup)
- `/api/itb/*`  → `https://www.itb.ec.europa.eu` (ITB XML validation)

If you are behind a corporate proxy, set `HTTPS_PROXY` before starting the
server so the proxied API calls can reach the internet:

```bash
HTTPS_PROXY=http://your-proxy:port npm run dev
```

## Testing

- `npm test` — unit/integration tests (Node test runner).
- `npm run model:test` — model/mapping-engine tests.
- `npm run test:e2e` — Playwright end-to-end tests, including a full buyer→EO
  roundtrip (`e2e/roundtrip.spec.js`) that downloads the ESPD Request/Response
  XML and validates each against the official ESPD Schematron.

### E2E snapshot tests

`e2e/render-goldens.spec.js` snapshots the rendered form DOM for each role and
part. The baselines are committed in `e2e/render-goldens.spec.js-snapshots/` and
are Chromium-on-Linux only (`*-chromium-linux.html`). Install the browser once
with `npx playwright install chromium`.

```bash
npm run test:e2e                                      # run all e2e tests, diff against the snapshots
npm run test:e2e -- e2e/render-goldens.spec.js        # snapshot tests only
npm run test:e2e -- --update-snapshots                # regenerate the snapshots
```

After a model sync or a renderer change, regenerate the snapshots, inspect the
`git diff` of `e2e/render-goldens.spec.js-snapshots/` to confirm every change is
intended, and commit the updated files. A failing run writes the actual output
to `test-results/**/*-actual.html` for comparison.

The e2e Schematron check has two **optional external dependencies**: `java` on
`PATH`, and the [`espd-validation-schematron`](https://github.com/OP-TED/espd-validation-schematron)
repo checked out **as a sibling folder next to this one** (it ships the
Saxon-HE jar and the compiled XSLT rules). When either is missing the validation
step skips gracefully (the roundtrip still runs). See
[`model/compiler/schematron-validate.mjs`](./model/compiler/schematron-validate.mjs).

> ⚠️ **TODO (tech debt):** the sibling repo is resolved by a hard-coded relative
> path (`../../../espd-validation-schematron`), which is fragile across clones,
> CI, and alternate layouts. Review a less brittle approach (e.g. an
> `ESPD_SCHEMATRON_ROOT` env override, a git submodule, or vendoring the jar).

## Updating the model

The ESPD model is not built here. ESPD-EDM publishes it, and this repository vendors it. To
pick up a new model (read from `ESPD_EDM_ROOT`, default the sibling `../ESPD-EDM`):

```bash
npm run model:compile    # verifies and vendors the published model, then rebuilds the app's layers
npm run model:test
```

`model:sync` alone (`npm run model:sync`) only vendors the published model. Both refuse a model that
does not verify (schema, listed files, and a hash match with the structure export). Because form
labels are keyed by the model's codes and paths, a model change usually needs matching entries in
`i18n/i18n/en/`; `model/compiler/i18n-keys.test.mjs` tells you which. See
[`model/README.md`](./model/README.md).

## Building for GitHub Pages

GitHub Pages serves static files only — there is no Node.js runtime in
production. The build produces a fully static site with the server-dependent
features disabled (see [Feature Flags](#feature-flags)).

```bash
npm run build:pages
```

This runs `scripts/build-pages.js`, which:

1. Copies the browser-served assets (`index.html`, `css/`, `js/`, `i18n/`,
   `images/`, `fonts/`) and the runtime model data the browser actually loads
   (`model/generated/ui/`, `model/generated/codelists/`,
   `model/generated/xml-mapping/`, `model/generated/parts/`, `model/mapping-engine/`, plus
   the two registry files the composer fetches) into a `public/` directory.
   Dev-only model artifacts (the build code, `*.test.mjs`, presentation sources,
   the compiled criteria) are **not** shipped.
2. Overwrites `public/js/runtime-config.js` to set
   `window.__ESPD_SERVERLESS__ = true`, disabling the server-dependent features.

The source tree is left untouched, so local development is unaffected.

Deployment is handled by the GitHub Actions workflow
[`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml): on a push to
`main` (or a manual run) it runs `npm run build:pages`, uploads `public/` as the
Pages artifact, and deploys it. Set **Settings → Pages → Source = "GitHub
Actions"** in the repository. The site is served from the project-Pages base
path `https://op-ted.github.io/espd-demo/`; the app uses relative asset paths
and an `index.html` `<base href="./">`, so that non-root base path works without
changes.

## Feature Flags

Two features require the dev-server proxy and therefore cannot run on a pure
static host:

- **TED lookup** (`js/ted-lookup.js`) — looks up procurement metadata from the
  TED API.
- **ITB validation** (`js/itb-validation.js`) — validates generated XML against
  the ITB ESPD Validator.

These are gated behind feature flags defined in `js/features.js`. When a flag is
off, the corresponding UI is hidden (the TED "Look up" buttons and the
"Validate XML" button) so nothing fails without a backend.

Flags are resolved in this priority order:

1. **URL parameter** — `?serverless` (or `?serverless=true` / `?serverless=1`)
   forces serverless mode (both features off). `?serverless=false` forces full
   mode. This always wins.
2. **Build-time global** — `window.__ESPD_SERVERLESS__`, set in
   `js/runtime-config.js`. The committed default is `false` (full mode, for
   local dev); the Pages build overwrites it to `true`.
3. **Default** — all features on.

| Environment            | `__ESPD_SERVERLESS__` | TED lookup | ITB validation |
| ---------------------- | --------------------- | ---------- | -------------- |
| Local dev (`npm run dev`) | `false`            | on         | on             |
| GitHub Pages           | `true`                | off        | off            |

To preview serverless mode locally, append `?serverless` to the URL, e.g.
http://localhost:3000/?serverless.

## Project Structure

```
├── index.html                  # Single page entry point
├── dev-server.js               # Local dev server + TED/ITB API proxy
├── css/
│   └── espd.css                # Custom styles on top of Pico CSS
├── js/
│   ├── app.js                  # Main application, wizard orchestration
│   ├── home.js                 # Landing / role-selection screen
│   ├── features.js             # Feature-flag resolution (serverless mode)
│   ├── runtime-config.js       # Sets window.__ESPD_SERVERLESS__ (build-time flag)
│   ├── renderer.js             # Renders the model lens → HTML form elements
│   ├── model.js                # Loads the compiled UI model bundle (model/generated/ui/)
│   ├── state.js                # Form state management + localStorage
│   ├── conditional.js          # ONTRUE/ONFALSE visibility logic
│   ├── validation.js           # Cardinality & datatype validation
│   ├── codelists.js            # Country codes, procedure types, currencies
│   ├── path-selector.js        # Request/response document path selection
│   ├── site-header.js          # Shared site header
│   ├── wizard-header.js        # Wizard step header / navigation
│   ├── i18n.js                 # Internationalization support
│   ├── xml-export.js           # UBL XML generation
│   ├── xml-import.js           # ESPD XML parsing
│   ├── ted-lookup.js           # TED notice lookup (server-dependent feature)
│   ├── itb-validation.js       # ITB XML validation (server-dependent feature)
│   └── ecertis.js              # eCertis API placeholder
├── scripts/
│   └── build-pages.js          # Builds the static site into public/ for Pages
├── i18n/
│   └── i18n/
│       ├── translations.json   # i18n manifest and key conventions
│       └── en/                 # English translations (per-part + roles/codelists)
├── model/                       # ESPD-EDM model subsystem (see model/README.md)
│   ├── compiler/               # model:sync (verify + vendor the published model) and the
│   │                           # build of this app's own layers; no model compiler (it is upstream)
│   ├── model-sources/          # This app's presentation inputs (form profile, UI hints, role UI)
│   ├── generated/              # Committed: the vendored published model + the app's layers
│   │   └── ui/                 #   The UI bundle the app loads: index.json,
│   │                           #   part-I…VI.json, roles.json, schema/, validators/
│   ├── mapping-engine/         # Bidirectional UBL map/unmap engine (runtime)
│   └── parts-tests/            # Tests of the published admin parts (I, II, VI); the parts are vendored under generated/parts/
├── .github/workflows/deploy.yml # GitHub Pages deployment workflow
└── package.json                # Scripts: dev, build:pages, model:sync, model:compile, model:test, test, test:e2e
```

## CSS Framework

Uses [Pico CSS](https://picocss.com/) (CDN) — a minimal, semantic CSS framework with built-in accessibility (WCAG AA compliant), responsive design, and good form styling. No JavaScript dependency, no build step.

## Data Model

The data model lives under [`model/`](./model/). This app consumes the model that
ESPD-EDM publishes (`ESPD-EDM/model`, compiled upstream from the EA model and the
enrichment) and builds its own UI bundle from it under
[`model/generated/ui/`](./model/generated/ui/), which the app loads at runtime
(`js/model.js`):

- `index.json` — manifest linking the per-part lenses and the role lens
- `part-I.json` … `part-VI.json` — one lens per ESPD part (I–VI)
- `roles.json` — buyer/EO role behaviour (which criteria apply, mandatoriness)
- `schema/`, `validators/` — JSON Schemas and a standalone Ajv validator

The model describes:
- **6 parts** with sections, criteria, and question hierarchies
- **Component types**: CRITERION, QUESTION_GROUP, QUESTION_SUBGROUP, QUESTION, REQUIREMENT, LEGISLATION, CAPTION, etc.
- **Property data types**: INDICATOR, DESCRIPTION, DATE, URL, AMOUNT, CODE_COUNTRY, PERCENTAGE, etc.
- **Conditional codes**: ON* (always visible), ONTRUE (show when parent = yes), ONFALSE (show when parent = no)

See the [model README](./model/README.md) for the pipeline (`npm run model:sync`,
`npm run model:compile`) and the ownership rules for where each piece of the model is
authored.

## Accessibility

- Skip link to main content
- Semantic HTML5 elements
- ARIA labels and live regions
- Keyboard navigation (Alt+Arrow keys for wizard steps)
- High contrast via Pico CSS design tokens
- Focus management on step navigation

## Future Work

- repeating group instances (cardinality 1..n)
- data binding
- validation 
- eCertis API integration (placeholder in `js/ecertis.js`)
- additional languages? (add folders under `i18n/i18n/{lang}/`)

### TODO: CI test gate

Add the unit tests (`npm test`) and e2e tests (`npm run test:e2e`) as a gating
job in `.github/workflows/deploy.yml` (or a separate CI workflow) that must pass
before the Pages `deploy` job runs.

### Exclusion-ground mandatoriness: now upstream, still to be reviewed

*Status: the encoding has moved upstream. The per-role dispositions now live in the
enrichment roles registry (`espd-conceptual-model/enrichment/registries/roles.json`) and
are published in `ESPD-EDM/model/registries/roles.json`; this app vendors them. What is
left is to confirm the dispositions with ESPD governance: currently every category is
`mandatory` for both buyer types, although the text below says Article 80(1) of Directive
2014/25/EU makes some conditional for utilities. The original description follows.*

`model/generated/ui/roles.json` encodes, per buyer role, which Part III
exclusion-ground categories are mandatory vs. optional
(`formBehavior.exclusionGroundRules`). This reflects real legal distinctions —
e.g. under Article 57(1)/(2) of Directive 2014/24/EU, criminal-conviction and
tax/social-security-payment exclusion grounds are mandatory for a buyer under
the classic procurement directive, while Article 80(1) of Directive 2014/25/EU
makes this conditional for a buyer under the utilities directive.

This is currently reference-implementation-only logic, disconnected from the
authoritative ESPD-EDM data model (`espd-tools/EAtoJSON/outputs/espd-edm.json`
and its downstream consumers), which has no concept of roles or
mandatory/optional criteria at all — it's a flat, role-agnostic list of
criteria. As a result this rule lives only in this app and had already
silently regressed once (CA's `criminal`/`payment` were accidentally flattened
to `optional` in a prior commit unrelated to this logic).

The encoding of role-based mandatoriness should be moved upstream into
ESPD-EDM itself, so it's defined once, authoritatively, and shared by all
implementations rather than reinvented (and potentially drifting) in each.
