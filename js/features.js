/**
 * Feature flags for the espd-demo application.
 *
 * Controls which server-dependent features are enabled.
 * When running as a pure static site (no backend proxy), disable
 * tedLookup and itbValidation to hide UI that would fail without a server.
 *
 * Detection logic (in priority order):
 *   1. URL search parameter ?serverless (or ?serverless=true) — per-request override
 *   2. Build-time global window.__ESPD_SERVERLESS__ — set by the deployment
 *      (see js/runtime-config.js, overwritten by the `build:pages` script)
 *   3. Falls back to a hardcoded default (all server-dependent features ON)
 *
 * The `resume` and `draft` flags are independent of serverless mode. They are OFF
 * by default and are switched on per page load with ?resume / ?draft (or =true|1);
 * ?resume=false and ?draft=false force them off.
 *
 * Usage:
 *   import { features } from './features.js';
 *   if (features.tedLookup) { … }
 */

/**
 * @typedef {object} FeatureFlags
 * @property {boolean} tedLookup  - TED notice lookup (requires /api/ted proxy)
 * @property {boolean} itbValidation - ITB XML validation (requires /api/itb proxy)
 * @property {boolean} resume - Home page "Continue" card that resumes the saved session (OFF by default)
 * @property {boolean} draft - "Save draft" button that downloads a JSON draft (OFF by default)
 */

/** @type {FeatureFlags} */
const defaults = {
  tedLookup: true,
  itbValidation: true,
  resume: false,
  draft: false,
};

/** Server-dependent features all OFF (pure static / serverless deployment). */
const serverlessFlags = {
  tedLookup: false,
  itbValidation: false,
  resume: false,
  draft: false,
};

/**
 * Resolve effective feature flags.
 *
 * Priority:
 *   1. ?serverless / ?serverless=true|1 in the URL forces serverless mode.
 *   2. A build-time global window.__ESPD_SERVERLESS__ === true forces
 *      serverless mode (used by the GitHub Pages build).
 *   3. Otherwise the defaults apply (all features ON, for local dev with
 *      the proxying dev-server).
 */
function resolveServerFlags() {
  const params = new URLSearchParams(window.location.search);

  if (params.has('serverless')) {
    const val = params.get('serverless');
    // ?serverless (no value) or ?serverless=true → disable server features
    const isServerless = val === null || val === '' || val === 'true' || val === '1';
    if (isServerless) {
      return { ...serverlessFlags };
    }
    // ?serverless=false → force full mode even if the build defaulted to serverless
    return { ...defaults };
  }

  // Build-time default injected by the deployment (js/runtime-config.js).
  if (typeof window !== 'undefined' && window.__ESPD_SERVERLESS__ === true) {
    return { ...serverlessFlags };
  }

  return { ...defaults };
}

/** Independent flags that are OFF by default and switched on per page load. */
const OPT_IN_FLAGS = ['resume', 'draft'];

/**
 * Resolve all flags: the server-dependent ones, then the opt-in flags
 * (?resume, ?draft: on with no value, =true or =1; off with =false; default off).
 */
function resolveFeatures() {
  const flags = resolveServerFlags();
  const params = new URLSearchParams(window.location.search);
  for (const name of OPT_IN_FLAGS) {
    if (params.has(name)) {
      const val = params.get(name);
      flags[name] = val === null || val === '' || val === 'true' || val === '1';
    }
  }
  return flags;
}

/** Resolved feature flags for this page load (immutable). */
export const features = Object.freeze(resolveFeatures());
