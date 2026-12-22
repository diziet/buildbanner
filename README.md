# BuildBanner

BuildBanner shows which Git branch and commit a web app is running. A browser script
reads a JSON endpoint and displays a banner on the page. The banner can also show
uptime, build status, test results and custom fields.

## Add the banner to an app

Have your app serve `/buildbanner.json` with the current commit and branch.
You can use a [server helper](docs/README.md#server-helpers) or return the
[required fields](shared/schema.json) yourself.

```json
{"sha": "a1b2c3d", "branch": "main"}
```

Copy [the bundled script](client/dist/buildbanner.min.js) to your app's static
directory and load it in your HTML.

```html
<script src="/static/buildbanner.min.js"></script>
```

Open the page to see the branch and commit. See the [configuration guide](docs/configuration.md)
to change the endpoint or the banner's appearance.

## Build and test with Make

Run `make help` from the repository root to list all targets. On macOS, install
Git, Make, `uv`, the GitHub CLI (`gh`), Homebrew Ruby with Bundler and Google Chrome
before running `make install`.
See the [shared Make guide](https://github.com/diziet/devops/blob/main/docs/make.md) for locks and merge recovery.

| Command | What it does |
| --- | --- |
| `make install` | Installs the pinned Python and Node versions, project dependencies and Git hooks. Runs `make doctor` at the end. |
| `make doctor` | Checks the tools, dependencies and hooks without building anything. |
| `make build` | Rebuilds the browser files in `client/dist/`. |
| `make test` | Runs the Ruby, Python, JavaScript, parity and tooling tests. |
| `make test-js` | Tests the client, Node helpers and shared contracts. Includes Node parity tests. |
| `make test-python` or `make test-ruby` | Tests the selected language's server helpers. |
| `make test-parity` | Checks the Python and Ruby helpers against the same [fixtures](shared/test_fixtures.json). |
| `make doc-refs-check` | Checks paths, Make targets and flags in Markdown code spans. |

## Contribute

Leave `main` read-only. Run `make worktree b=feat/my-change` with your branch name,
then use the `cd` command it prints. The new worktree starts from `origin/main`
and has its own dependencies.

Run the relevant tests, commit, push and open a pull request from that worktree.
To merge, run `make merge pr=N` with the pull request number in place of `N`.
The command tests a preview merge first. See [the workflow](CLAUDE.md#workflow) for details.
