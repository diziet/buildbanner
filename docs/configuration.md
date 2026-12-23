# Configuration Reference

BuildBanner reads its configuration from HTML `data-*` attributes and the options passed to `init()`. An `init()` option overrides the matching data attribute.

## Configuration Precedence

```
BuildBanner.init({ ... })  >  data-* attributes  >  built-in defaults
```

## Data Attributes

All attributes are set on the `<script>` tag that loads BuildBanner:

```html
<script
  src="buildbanner.min.js"
  data-endpoint="/api/version"
  data-position="bottom"
  data-theme="auto"
  data-dismiss="permanent"
  data-env-hide="production,staging"
  data-height="32"
  data-debug="true"
  data-poll="30"
  data-push="false"
  data-token="my-secret-token"
  data-manual
></script>
```

### `data-endpoint`

- **Default:** `/buildbanner.json`
- **Type:** URL path or full URL
- **Description:** The JSON endpoint the client uses to fetch build information. The client resolves relative paths against the page origin.

### `data-position`

- **Default:** `top`
- **Values:** `top`, `bottom`
- **Description:** Where the banner appears. `top` inserts the banner as the first child of `<body>`. `bottom` appends it as the last child.

### `data-theme`

- **Default:** `dark`
- **Values:** `dark`, `light`, `auto`
- **Description:** The banner's color theme. `auto` follows the user's `prefers-color-scheme` media query.

### `data-dismiss`

- **Default:** `session`
- **Values:** `session`, `permanent`, `none`
- **Description:** Sets what the dismiss (x) button does.
  - `session` — the dismissal is stored in `sessionStorage` and is cleared in a new session
  - `permanent` — the dismissal is stored in `localStorage` and lasts across sessions
  - `none` — no dismiss button is rendered

### `data-env-hide`

- **Default:** _(none)_
- **Type:** Comma-separated string
- **Description:** The environments in which the banner does not render. The client compares each one with the `environment` field of the JSON response. The fetch still happens, because the client needs the environment value, but nothing renders.

```html
data-env-hide="production,staging"
```

### `data-height`

- **Default:** `28`
- **Type:** Integer (pixels)
- **Range:** 24 to 48
- **Description:** The banner height in pixels. The client clamps values outside the range to the nearest bound without a warning. Set `data-debug="true"` to see diagnostic logs when a setting seems wrong.

### `data-debug`

- **Default:** `false`
- **Type:** Boolean
- **Description:** When `true`, the client also writes each diagnostic log with `console.warn`, so DevTools shows it at its default log level. The logs are always written with `console.debug`, whatever this setting is.

### `data-poll`

- **Default:** `0`
- **Type:** Integer (seconds)
- **Description:** The interval between fetches of the endpoint. With `0`, the client fetches once on load. Polling updates the tests, build, uptime and custom fields. It pauses while the tab is in the background.

### `data-push`

- **Default:** `true`
- **Type:** Boolean
- **Description:** When this setting is `true`, the client adds padding equal to the banner height to `<html>`. The padding moves the app content down. When this setting is `false`, the banner appears as a sticky overlay on top of the content. If `<html>` already has non-zero padding, push mode falls back to overlay mode.

### `data-token`

- **Default:** _(none)_
- **Type:** String
- **Description:** A shared secret that the client sends as `Authorization: Bearer <token>` with every fetch. It is meant only for localhost and staging, and it is **not a security boundary**. See [security.md](security.md).

### `data-manual`

- **Default:** _(not set)_
- **Type:** Presence attribute (no value needed)
- **Description:** When the attribute is present, the client does not initialize itself. Call `BuildBanner.init()` to start the banner.

### `data-sha-color`

- **Default:** `auto`
- **Values:** `auto`, `off`
- **Description:** With `auto`, the client computes the SHA segment's background color from the first 6 hex digits of the commit SHA and adjusts it for the theme. `off` turns the color off.

### `data-cache`

- **Default:** `false`
- **Type:** Boolean
- **Description:** When this setting is `true`, the client stores the last banner response for each endpoint in localStorage. On a later page load, if the stored entry has not expired, the client renders the banner from that entry and then fetches the endpoint in the background. See [security.md](security.md) for the storage key and expiry.

## Programmatic Options

Every data attribute is also an `init()` option, and some options exist only in `init()`:

```js
BuildBanner.init({
  endpoint: '/api/version',
  position: 'top',
  theme: 'dark',
  dismiss: 'session',
  envHide: ['production', 'staging'],
  height: 28,
  debug: false,
  poll: 30,
  push: true,
  token: 'my-secret',
  manual: false,
  zIndex: 999999,
  hostPatterns: [
    { host: 'git.mycompany.com', kind: 'gitlab' }
  ]
});
```

### `zIndex`

- **Default:** `999999`
- **Programmatic only**
- **Description:** The CSS `z-index` of the banner element. Change it if your app uses higher z-index values.

### `hostPatterns`

- **Default:** `[]`
- **Programmatic only**
- **Description:** An array of host patterns for self-hosted Git servers. Each object has a `host` field containing a hostname string and a `kind` field set to `"github"`, `"gitlab"`, or `"bitbucket"`. If a pattern matches, the banner links to the commit and branch on that server.

## Server-Side Environment Variables

Server helpers read these environment variables at startup. Each variable you set overrides the corresponding value detected from Git:

| Variable | Description | Example |
|----------|-------------|---------|
| `BUILDBANNER_SHA` | Override git SHA | `a1b2c3d` |
| `BUILDBANNER_BRANCH` | Override git branch | `main` |
| `BUILDBANNER_REPO_URL` | Override repository URL | `https://github.com/user/repo` |
| `BUILDBANNER_COMMIT_DATE` | Override commit date | `2026-02-13T14:25:00Z` |
| `BUILDBANNER_APP_NAME` | Application name | `my-app` |
| `BUILDBANNER_ENVIRONMENT` | Deployment environment | `development` |
| `BUILDBANNER_DEPLOYED_AT` | Deployment timestamp | `2026-02-13T12:00:00Z` |
| `BUILDBANNER_PORT` | Server port number | `8001` |
| `BUILDBANNER_TOKEN` | Bearer token for auth | `my-secret-token-here` |
| `BUILDBANNER_CUSTOM_*` | Custom key-value fields | See below |

### Custom Environment Variables

Server helpers add every `BUILDBANNER_CUSTOM_*` variable to the `custom` object. They use the lowercase suffix after `BUILDBANNER_CUSTOM_` as the key:

```bash
export BUILDBANNER_CUSTOM_REGION=us-east-1      # custom.region
export BUILDBANNER_CUSTOM_BUILD_ID=abc123        # custom.build_id
export BUILDBANNER_CUSTOM_CLUSTER_NAME=prod-01   # custom.cluster_name
```
