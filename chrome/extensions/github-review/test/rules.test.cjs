const { test } = require("node:test");
const assert = require("node:assert/strict");
const rules = require("../rules.js");

test("definition, production, tests and generated files have distinct categories", () => {
  const classify = rules.classifier();
  for (const [path, expected] of [
    ["api/user.proto", "definitions"], ["queries/users.sql", "definitions"],
    ["usecase.go", "implementation"], ["user/usecase_test.go", "tests"],
    ["ui/auth.spec.tsx", "tests"], ["tests/helper.ts", "tests"],
    ["gen/user_test.go", "generated"], ["api/user.pb.go", "generated"],
    ["queries/users.sql.go", "generated"], ["README.md", "docs"],
    ["general/engine.go", "implementation"], ["genesis/main.go", "implementation"]
  ]) assert.equal(classify(path), expected, path);
  assert.equal(classify("arbitrary.go", true), "generated");
});
test("documents cover Markdown, text and GitHub community files without build lists", () => {
  const classify = rules.classifier();
  for (const path of ["docs/guide.mdx", "CHANGELOG.markdown", "notes/design.txt", "llms.txt", "LICENSE",
    ".github/pull_request_template.md", ".github/ISSUE_TEMPLATE/bug.yml", ".github/ISSUE_TEMPLATE/config.yml",
    ".github/DISCUSSION_TEMPLATE/ideas.yml", ".github/FUNDING.yml", "requirements/README.md",
    ".github/workflows/README.md", "charts/api/README.md"])
    assert.equal(classify(path), "docs", path);
  for (const path of ["native/CMakeLists.txt", "public/robots.txt", "CODEOWNERS"])
    assert.equal(classify(path), "other", path);
  for (const [path, group] of [["testdata/golden.md", "tests"], ["parser/testdata/input.txt", "tests"],
    ["tests/README.md", "tests"], ["docs/generated/api.md", "generated"]])
    assert.equal(classify(path), group, path);
});
test("lock files, dependency manifests, CI/CD and infrastructure are separated", () => {
  const classify = rules.classifier();
  const expected = {
    locks: ["go.sum", "web/package-lock.json", "pnpm-lock.yaml", "yarn.lock", "Cargo.lock", "uv.lock", "Gemfile.lock",
      "flake.lock", "infra/.terraform.lock.hcl", "e2e/playwright/package-lock.json", "charts/api/Chart.lock"],
    dependencies: ["go.mod", "web/package.json", "Cargo.toml", "pyproject.toml", "requirements.txt", "requirements-dev.txt",
      "requirements/base.txt", "constraints.txt", "Gemfile", ".github/dependabot.yml", "renovate.json"],
    ci: [".github/workflows/ci.yml", ".github/actions/setup/action.yml", ".github/actions/setup/index.js", ".circleci/config.yml",
      ".gitlab-ci.yml", "Dockerfile", "docker/Dockerfile.dev", "compose.yaml", "docker-compose.override.yml"],
    infra: ["terraform/main.tf", "env/prod.tfvars", "charts/api/Chart.yaml", "charts/api/values-prod.yaml",
      "charts/api/templates/deployment.yaml", "deploy/k8s/service.yaml", "kustomization.yaml", "cdk.json"],
    implementation: ["pkg/k8s/client.go", "infra/cdk/stack.ts", "web/src/charts/LineChart.tsx"],
    tests: ["e2e/playwright/package.json", "testdata/module/go.mod"],
    other: ["web/src/charts/data.json", "Makefile"]
  };
  for (const [group, paths] of Object.entries(expected))
    for (const path of paths) assert.equal(classify(path), group, path);
});
test("exclusions only remove paths from their own category", () => {
  const classify = rules.classifier({ docs: ["docs/**", "!docs/api/**"] });
  assert.equal(classify("docs/guide.md"), "docs");
  assert.equal(classify("docs/api/client.go"), "implementation");
  assert.equal(classify("docs/api/index.md"), "other");
  assert.equal(classify("README.md"), "other");
  assert.equal(classify("handler.go"), "implementation");
});
test("globs handle root, nested paths and literal regex characters", () => {
  assert.ok(rules.glob("**/*.proto").test("user.proto"));
  assert.ok(rules.glob("**/*.proto").test("a/b/user.proto"));
  assert.ok(!rules.glob("api/*.proto").test("api/nested/user.proto"));
  assert.ok(rules.glob("**/[id]+(a).ts").test("ui/[id]+(a).ts"));
  assert.ok(!rules.glob("**/*.pb.go").test("userXpbXgo"));
});
test("repository rules replace defaults and permit disabling a category", () => {
  const classify = rules.classifier({ generated: ["custom/**"], tests: [] });
  assert.equal(classify("custom/service.go"), "generated");
  assert.equal(classify("gen/service.go"), "implementation");
  assert.equal(classify("service_test.go"), "implementation");
  assert.equal(classify("service.proto"), "definitions");
});
test("only PR changes/files routes are active, including commit comparisons", () => {
  assert.equal(rules.repository("/owner/repo/pull/123/changes"), "owner/repo");
  assert.equal(rules.repository("/owner/repo/pull/123/files/abc..def"), "owner/repo");
  for (const path of ["/owner/repo/pull/123", "/owner/repo/issues/123", "/owner/repo/pull/123/changes-extra"])
    assert.equal(rules.repository(path), null);
});
test("generator inputs remain visible while generated Go and TypeScript outputs are hidden", () => {
  const classify = rules.classifier();
  for (const path of ["buf.gen.yaml", "proto/buf.gen.yaml", "docs/buf.gen.yaml", "openapi/config.yaml"])
    assert.equal(classify(path), "other", path);
  for (const path of ["api/user.gen.go", "api/user.gen.ts", "api/client.mock.go", "model/status_enumer.go", "db/query_gen.go"])
    assert.equal(classify(path), "generated", path);
  assert.equal(classify("service/mock/generate.go"), "tests");
  assert.equal(classify("service/mock/storage.mock.impl.go"), "tests");
});
test("test helpers and application assets have useful default categories", () => {
  const classify = rules.classifier();
  for (const path of ["backend/testutil/assertions.go", "testdata/user.json", "suite/testcase/get.yml"])
    assert.equal(classify(path), "tests", path);
  for (const path of ["redis/script.lua", "view/login.css", "view/login.html.tmpl", "view/index.html", "scripts/run.sh"])
    assert.equal(classify(path), "implementation", path);
  assert.equal(classify("openapi.yaml"), "definitions");
  assert.equal(classify("api/service.openapi.yml"), "definitions");
  assert.equal(classify("db/migrations/001_create_items.up.sql"), "definitions");
});
test("schema filenames and test framework paths work without repository-specific presets", () => {
  const classify = rules.classifier();
  const expected = [
    ["service/mock/client.go", "tests"],
    ["service/mock/generate.go", "tests"],
    ["backend/openapi/api-schema.yaml", "definitions"],
    ["nested/api-schema.yml", "definitions"],
    ["api-schema.yaml", "definitions"],
    ["e2e/runn/helpers/create.yml", "tests"],
    ["app/e2e/playwright/fixtures/item.ts", "tests"],
    ["load-test/scenario/search/main.ts", "tests"],
    ["e2e/tools/src/App.tsx", "implementation"],
    ["e2e/playwright/helpers/gen/item_pb.ts", "generated"],
    ["e2e/playwright/buf.gen.yaml", "tests"],
    ["db/migrations/001_create_items.up.sql", "definitions"]
  ];
  for (const [path, group] of expected) assert.equal(classify(path), group, path);
});
test("local settings can identify unsuffixed outputs without changing shared defaults", () => {
  const mock = "backend/mock/client.go";
  assert.equal(rules.classifier()(mock), "tests");
  const classify = rules.classifier({ generated: [mock], tests: [] });
  assert.equal(classify(mock), "generated");
  assert.equal(classify("backend/mock/generate.go"), "implementation");
  assert.equal(classify("e2e/playwright/fixtures/setup.ts"), "implementation");
  assert.equal(classify("backend/openapi/api-schema.yaml"), "definitions");
  const value = rules.normalize();
  value.generated.length = 0;
  assert.equal(rules.classifier()("api/client.mock.go"), "generated");
});
