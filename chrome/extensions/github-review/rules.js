(() => {
  // Key order is the classification priority; the first matching category wins.
  const defaults = {
    // *.gen.* also matches generator inputs such as buf.gen.yaml.
    generated: ["**/gen/**", "**/generated/**", "**/__generated__/**", "**/*.pb.go", "**/*_grpc.pb.go", "**/*.pb.ts", "**/*_pb.ts", "**/*_pb.js", "**/*.gen.go", "**/*.gen.ts", "**/*.gen.tsx", "**/*.gen.js", "**/*.generated.*", "**/*_generated.*", "**/*_gen.go", "**/*.sql.go", "**/*.mock.go", "**/*_enumer.go"],
    // *.lock covers yarn, Cargo, Poetry, uv, Pipfile, Gemfile, composer, flake, bun, deno and pubspec.
    locks: ["**/*.lock", "**/go.sum", "**/go.work.sum", "**/package-lock.json", "**/npm-shrinkwrap.json", "**/pnpm-lock.yaml", "**/bun.lockb", "**/.terraform.lock.hcl", "**/Package.resolved", "**/gradle.lockfile", "**/packages.lock.json"],
    definitions: ["**/*.proto", "**/*.sql", "**/*.graphql", "**/*.gql", "**/openapi.yaml", "**/openapi.yml", "**/swagger.yaml", "**/swagger.yml", "**/*.openapi.yaml", "**/*.openapi.yml", "**/api-schema.yaml", "**/api-schema.yml"],
    tests: ["**/*_test.go", "**/*.test.*", "**/*.spec.*", "**/test/**", "**/tests/**", "**/__tests__/**", "**/testutil/**", "**/testdata/**", "**/testcase/**", "**/mock/**", "**/mocks/**", "**/test_*.py", "**/*_test.py", "**/e2e/runn/**", "**/e2e/playwright/**", "**/load-test/scenario/**"],
    dependencies: ["**/go.mod", "**/go.work", "**/package.json", "**/Cargo.toml", "**/pyproject.toml", "**/requirements*.txt", "**/requirements/*.txt", "**/constraints*.txt", "**/Pipfile", "**/Gemfile", "**/*.gemspec", "**/composer.json", "**/pom.xml", "**/build.gradle", "**/build.gradle.kts", "**/Package.swift", "**/Podfile", "**/.github/dependabot.yml", "**/.github/dependabot.yaml", "**/renovate.json", "**/renovate.json5", "**/.renovaterc", "**/.renovaterc.json"],
    // Leading ! excludes build and web files that share the .txt extension.
    docs: ["**/*.md", "**/*.mdx", "**/*.markdown", "**/*.txt", "!**/CMakeLists.txt", "!**/robots.txt", "**/.github/ISSUE_TEMPLATE/**", "**/.github/DISCUSSION_TEMPLATE/**", "**/.github/FUNDING.yml", "**/LICENSE"],
    ci: ["**/.github/workflows/**", "**/.github/actions/**", "**/action.yml", "**/action.yaml", "**/.circleci/**", "**/.gitlab-ci.yml", "**/.buildkite/**", "**/Jenkinsfile", "**/azure-pipelines.yml", "**/cloudbuild.yaml", "**/cloudbuild.yml", "**/buildspec.yml", "**/Dockerfile", "**/Dockerfile.*", "**/*.dockerfile", "**/.dockerignore", "**/compose.yaml", "**/compose.yml", "**/compose.*.yaml", "**/compose.*.yml", "**/docker-compose*.yaml", "**/docker-compose*.yml"],
    implementation: ["**/*.go", "**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx", "**/*.mjs", "**/*.cjs", "**/*.py", "**/*.rs", "**/*.rb", "**/*.java", "**/*.kt", "**/*.swift", "**/*.c", "**/*.h", "**/*.cpp", "**/*.cs", "**/*.vue", "**/*.svelte", "**/*.lua", "**/*.css", "**/*.scss", "**/*.sass", "**/*.less", "**/*.html", "**/*.htm", "**/*.tmpl", "**/*.sh"],
    // After implementation so application code in k8s/ or CDK sources stays implementation.
    infra: ["**/*.tf", "**/*.tfvars", "**/*.tf.json", "**/terragrunt.hcl", "**/charts/*/Chart.yaml", "**/charts/*/values*.yaml", "**/charts/*/templates/**", "**/k8s/**", "**/kubernetes/**", "**/kustomization.yaml", "**/kustomization.yml", "**/Pulumi.yaml", "**/Pulumi.*.yaml", "**/cdk.json"]
  };
  const groups = [
    ["definitions", "定義"], ["implementation", "実装"], ["tests", "テスト"],
    ["dependencies", "依存関係"], ["ci", "CI/CD"], ["infra", "インフラ"], ["docs", "ドキュメント"],
    ["other", "その他"], ["locks", "ロックファイル"], ["generated", "生成ファイル"]
  ];
  // * matches one path component; ** matches any depth; **/ also matches root.
  function glob(pattern) {
    let source = "^";
    for (let i = 0; i < pattern.length; i++) {
      const char = pattern[i];
      if (char === "*" && pattern[i + 1] === "*") {
        if (pattern[i + 2] === "/") { source += "(?:.*/)?"; i += 2; }
        else { source += ".*"; i++; }
      } else if (char === "*") source += "[^/]*";
      else if (char === "?") source += "[^/]";
      else source += char.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
    }
    return new RegExp(source + "$");
  }
  function normalize(value) {
    return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [
      key, Array.isArray(value?.[key]) && value[key].every(p => typeof p === "string")
        ? value[key].map(p => p.trim()).filter(Boolean) : [...fallback]
    ]));
  }
  // A path joins a category when it matches an include and no !exclude of that category.
  function matcher(patterns) {
    const include = patterns.filter(p => !p.startsWith("!")).map(glob);
    const exclude = patterns.filter(p => p.startsWith("!")).map(p => glob(p.slice(1)));
    return path => include.some(rule => rule.test(path)) && !exclude.some(rule => rule.test(path));
  }
  function classifier(value) {
    const rules = Object.fromEntries(Object.entries(normalize(value)).map(([key, patterns]) => [key, matcher(patterns)]));
    return (path, generated = false) => {
      if (generated) return "generated";
      return Object.keys(rules).find(key => rules[key](path)) ?? "other";
    };
  }
  function repository(pathname) {
    return pathname.match(/^\/([^/]+\/[^/]+)\/pull\/\d+\/(?:changes|files)(?:\/|$)/)?.[1] ?? null;
  }
  const api = { defaults, groups, glob, normalize, classifier, repository };
  globalThis.GitHubReviewRules = api;
  if (typeof module !== "undefined") module.exports = api;
})();
