/** Tests for the shared JSON Schema and test fixtures. */
import { describe, it, expect } from "vitest";
import { readJson, createAjv } from "./helpers.js";

const schema = readJson("shared/schema.json");
const fixtures = readJson("shared/test_fixtures.json");

const BASE_PAYLOAD = { sha: "a1b2c3d", branch: "main" };

/** Compile the schema into a validator using shared Ajv instance. */
function createValidator() {
  return createAjv().compile(schema);
}

/** Assert that a field accepts an integer but rejects floats and strings. */
function assertIntegerOnly(buildPayload, validValue) {
  const validate = createValidator();
  expect(validate({ ...BASE_PAYLOAD, ...buildPayload(validValue) })).toBe(true);
  expect(validate({ ...BASE_PAYLOAD, ...buildPayload(validValue + 0.5) })).toBe(false);
  expect(validate({ ...BASE_PAYLOAD, ...buildPayload(String(validValue)) })).toBe(false);
}

/** Assert a fixture array has the expected length and every entry has the required keys. */
function assertFixtureArray(array, expectedLength, requiredKeys) {
  expect(Array.isArray(array)).toBe(true);
  expect(array.length).toBe(expectedLength);
  for (const entry of array) {
    for (const key of requiredKeys) {
      expect(entry).toHaveProperty(key);
    }
  }
}

describe("shared/schema.json", () => {
  it("is valid JSON Schema (draft-07)", () => {
    expect(schema.$schema).toBe("http://json-schema.org/draft-07/schema#");
    const ajv = createAjv();
    const valid = ajv.validateSchema(schema);
    expect(valid).toBe(true);
  });

  describe("valid_responses fixtures match the schema", () => {
    const validate = createValidator();

    for (const fixture of fixtures.valid_responses) {
      it(`validates: ${fixture.description}`, () => {
        const result = validate(fixture.payload);
        expect(result).toBe(true);
      });
    }
  });

  it("rejects a response missing sha", () => {
    const validate = createValidator();
    const result = validate({ branch: "main" });
    expect(result).toBe(false);
  });

  it("rejects sha shorter than 7 characters", () => {
    const validate = createValidator();
    expect(validate({ sha: "a1b", branch: "main" })).toBe(false);
    expect(validate({ sha: "", branch: "main" })).toBe(false);
  });

  it("rejects a response when a value in custom is not a string", () => {
    const validate = createValidator();
    const result = validate({
      ...BASE_PAYLOAD,
      custom: { count: 42 },
    });
    expect(result).toBe(false);
  });

  it("accepts only integers for _buildbanner.version", () => {
    assertIntegerOnly((v) => ({ _buildbanner: { version: v } }), 1);
  });

  it("accepts only integers for port", () => {
    assertIntegerOnly((v) => ({ port: v }), 8001);
  });
});

describe("shared/test_fixtures.json", () => {
  it("is valid JSON with all expected keys", () => {
    expect(fixtures).toHaveProperty("url_sanitization");
    expect(fixtures).toHaveProperty("branch_detection");
    expect(fixtures).toHaveProperty("valid_responses");
    expect(fixtures).toHaveProperty("env_var_mapping");
  });

  it("url_sanitization entries have expected structure", () => {
    assertFixtureArray(fixtures.url_sanitization, 13, ["input", "expected"]);
  });

  it("branch_detection entries have expected structure", () => {
    assertFixtureArray(fixtures.branch_detection, 4, ["input", "tag", "expected"]);
  });

  it("valid_responses entries have expected structure", () => {
    assertFixtureArray(fixtures.valid_responses, 3, ["description", "payload"]);
  });

  it("env_var_mapping includes all expected environment variables", () => {
    const mapping = fixtures.env_var_mapping;
    expect(mapping).toHaveProperty("BUILDBANNER_SHA");
    expect(mapping).toHaveProperty("BUILDBANNER_SHA_FULL");
    expect(mapping).toHaveProperty("BUILDBANNER_BRANCH");
    expect(mapping).toHaveProperty("BUILDBANNER_REPO_URL");
    expect(mapping).toHaveProperty("BUILDBANNER_COMMIT_DATE");
    expect(mapping).toHaveProperty("BUILDBANNER_DEPLOYED_AT");
    expect(mapping).toHaveProperty("BUILDBANNER_APP_NAME");
    expect(mapping).toHaveProperty("BUILDBANNER_ENVIRONMENT");
    expect(mapping).toHaveProperty("BUILDBANNER_PORT");
    expect(mapping).toHaveProperty("BUILDBANNER_CUSTOM_*");
    expect(mapping).toHaveProperty("BUILDBANNER_TOKEN");
  });

  it("env_var_mapping entries have consistent structure", () => {
    const mapping = fixtures.env_var_mapping;
    for (const [envVar, entry] of Object.entries(mapping)) {
      expect(entry).toHaveProperty("field");
      expect(
        typeof entry.field === "string" || entry.field === null,
      ).toBe(true);
      expect(entry).toHaveProperty("description");
      expect(typeof entry.description).toBe("string");
      expect(entry).not.toHaveProperty(
        "fields",
        `${envVar} uses plural "fields" — normalize to singular "field"`,
      );
    }
  });

  it("env_var_mapping field references exist in schema properties", () => {
    const mapping = fixtures.env_var_mapping;
    const schemaProps = Object.keys(schema.properties);

    for (const [envVar, entry] of Object.entries(mapping)) {
      const field = entry.field;
      // A null field means the variable maps to no response field.
      if (field === null) {
        continue;
      }
      // custom.* stands for any custom key, so only custom is checked against the schema.
      if (field.startsWith("custom.")) {
        expect(schemaProps).toContain("custom");
        continue;
      }
      expect(schemaProps).toContain(field);
    }
  });
});
