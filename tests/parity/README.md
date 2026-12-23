# Cross-Language Parity Tests

## What is "parity"?

These tests check that the three server helpers (Node, Python, Ruby) produce **identical JSON output** for the same input. "Same input" means:

- The same `shared/test_fixtures.json` fixture data
- The same mocked responses from Git subprocesses
- The same `BUILDBANNER_CUSTOM_*` environment variables

"Same output" means the resulting JSON has:

- Identical `repo_url` values for all URL sanitization cases
- Identical `branch` values for all branch detection cases
- All three helpers convert custom fields to strings in the same way. They convert integers to strings and omit null values.
- `_buildbanner.version` is always `1`
- Each helper returns both `sha` (7 characters) and `sha_full` (40 characters).
- `BUILDBANNER_CUSTOM_*` environment variables produce identical `custom` maps. Each helper converts the suffix to lowercase and uses it as the key.
- The same top-level field names and JSON structure

## Running each language's parity suite

### Node (Vitest)

```bash
cd <repo-root>
npx vitest run tests/parity/node.test.js
```

### Python (pytest)

```bash
cd <repo-root>/python
pip install -e ".[test]"
cd <repo-root>
python -m pytest tests/parity/test_python.py -v
```

### Ruby (RSpec)

```bash
cd <repo-root>/ruby
bundle install
cd <repo-root>
bundle exec --gemfile=ruby/Gemfile rspec tests/parity/ruby_parity_spec.rb
```

### Run all three

```bash
# From repo root
npx vitest run tests/parity/node.test.js && \
python -m pytest tests/parity/test_python.py -v && \
bundle exec --gemfile=ruby/Gemfile rspec tests/parity/ruby_parity_spec.rb
```

## Shared fixtures

All three suites load `shared/test_fixtures.json`. Each fixture you add there becomes a test case in all three languages.
