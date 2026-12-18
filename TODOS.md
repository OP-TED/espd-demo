# Todos

Open work for espd-demo. Items in the first part were moved from the README. Items in
[Review notes](#review-notes) come from the demo review notes (`espd-notes/notes/espd-docs/espd-demo.md`).

## Future work

- [ ] repeating group instances (cardinality 1..n)
- [ ] data binding
- [ ] validation
- [ ] eCertis integration: committed snapshot of criterion names and descriptions (placeholder in `js/ecertis.js`; see [source criterion names and descriptions from eCertis](#-source-criterion-names-and-descriptions-from-ecertis))
- [ ] additional languages? (add folders under `i18n/i18n/{lang}/`)

## [ ] Tech debt: Schematron sibling repo path

The e2e Schematron check resolves the sibling `espd-validation-schematron` repo by a
hard-coded relative path (`../../../espd-validation-schematron`), which is fragile across
clones, CI, and alternate layouts. Review a less brittle approach (e.g. an
`ESPD_SCHEMATRON_ROOT` env override, a git submodule, or vendoring the jar).
See [`model/compiler/schematron-validate.mjs`](./model/compiler/schematron-validate.mjs).

## [ ] CI test gate

Add the unit tests (`npm test`) and e2e tests (`npm run test:e2e`) as a gating
job in `.github/workflows/deploy.yml` (or a separate CI workflow) that must pass
before the Pages `deploy` job runs.

## [ ] Source criterion names and descriptions from eCertis

eCertis is the authority for the Name and Description of exclusion grounds (Part III)
and selection criteria (Part IV), keyed by the criterion UUID. Today the demo does not
use eCertis for this: the texts are static, hand-maintained entries
(`criterion.name.<code>` / `criterion.description.<code>`) in `i18n/i18n/en/espd.part3.json`
and `espd.part4.json`. Names appear to match eCertis, but descriptions differ (the demo
uses longer ESPD-form wording; eCertis uses a short sentence citing the legal basis).
`js/ecertis.js` is a placeholder only, and its endpoint comments do not match the real API.

Do not call eCertis live from the browser. The texts change rarely, the demo is a static
site, and availability and cross-origin access are unverified. Use a committed snapshot:

1. Add a script (for example `npm run ecertis:sync`) that calls
   `GET https://ec.europa.eu/growth/tools-databases/ecertisrest/criteria?lang=en`.
   One call returns every generic criterion with `ID` (UUID), `CriteriaTypeID`, `Name`,
   `Description` and `VersionID`.
2. Write a snapshot keyed by UUID, recording the fetch date, language and each
   criterion's eCertis `VersionID`.
3. Join to the model through the `uuid` field in `espd-edm.json` (UUID to criterion code),
   and emit `criterion.name.<code>` and `criterion.description.<code>` in the existing
   i18n key format. Prefer a separate generated file (for example `espd.ecertis.json`)
   that overrides the hand-written entries, so `js/i18n.js` needs no change.
4. Commit the result, and verify it the way `model:sync` verifies the vendored model.
   The build and the runtime never contact eCertis.

Open points:

- **Wording change.** Descriptions will change to the eCertis text. Compare the current
  texts with live eCertis first, so the size of the change is known.
- **No eCertis entry.** C18, C27, C28, C66 and C67 have code or tag mismatches against the
  eCertis reference (see `docs/decisions/ea-ecertis-divergence.md`). They need a small,
  clearly marked override file, and the sync script should list them.
- **Languages.** The endpoint takes a `lang` parameter. Check how complete the
  translations are before offering more than English.
- **Legislation and evidences** are not in the list endpoint. They need
  `criteria/espd/{uuid}` per criterion (about 60 calls). This could be a second phase and
  would replace the `L1` legislation title placeholders.
- **Drift check.** Consider a scheduled CI job that re-runs the sync and reports a
  difference. Keep it out of the release gate, so eCertis downtime cannot block a release.
- **Fallback.** The Schematron `ESPD-criterion.xml` also carries names and descriptions
  offline, but it is version-pinned and is not eCertis itself. Use it only as a fallback
  or a cross-check.
- **Cleanup.** Remove or rewrite `js/ecertis.js` and its copy in `public/js/`
  (`public/` is build output).

## [ ] Exclusion-ground mandatoriness: now upstream, still to be reviewed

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

## Review notes

Items from the demo review notes, kept in the original wording.

### Features

- [ ] no human readable version of what you create: render the ESPD Request or Response as a readable document (like the PDF of an eForms notice)

### General and usability

- [x] `*` mandatory fields legend (shown under each part description)
- [ ] number values sometimes default to -1
- [ ] national criteria, comment in RED
- [ ] date picker has not the best usability for picking date from the past
- [ ] "CA1" caption optional! don't show optional in demo?
- [ ] validation not working!! selection criteria
- [x] currency: eNotices 2, order and Euro default (EUR preselected, common currencies pinned on top)
  - [ ] confirm the pinned list with the eNotices2 order
  - [ ] reduce the currency list to the eForms SDK set (154 codes; the demo has 290, including withdrawn currencies)

- [x] feature flag for Resume, switch it off by default? (`resume` flag, off by default, `?resume` switches it on)

### XML import and reuse

- [ ] make "Reuse" ESPD XML less confusing
- [ ] problem importing ESPD XML, some fields in SC not filled

### Lots

- [ ] allow buyer to define lot identifiers
  - [ ] number of other identifiers
- [ ] in each SC check if information needs to be provided by Lot
- [ ] SC info per Lot!

### Exclusion grounds and selection criteria content

- [ ] EG B Breaching taxes: why is there a Minimum Amount Threshold
  - [ ] same for social security
- [ ] should Register name and URL be defined by EO or buyer
- [ ] codelist for ratios from bank of france: comment users may provide their own, it's not authoritative
  - [ ] comment in demo!
  - [ ] in v5 comment on this codelist
- [ ] "Other economic or financial requirements": review, is this needed?
  - [ ] Srdjan and Palo will find the evidence where Slovenia approved that's what they need
- [ ] "References on specified works"
  - [ ] Srdjan will check when introduced in Excel
- [ ] "Description by the buyer" caption, what to do with it?
- [ ] "The references provided ..." what is this and where does it belong?
