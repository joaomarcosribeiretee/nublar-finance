/**
 * Architecture rules checked in CI (`pnpm arch`). Why: docs/tecnico.md, rule 10
 * ("Módulos independentes, sem ciclo") and CLAUDE.md.
 *
 * Type-only imports are ignored for cycles: they vanish at runtime.
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "A imports B and B imports A (directly or through others). Move the shared piece down.",
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
    },
    {
      name: "api-core-independent",
      severity: "error",
      comment: "ledger, common and prisma are the core: they never depend on a feature module.",
      from: { path: "^apps/api/src/(ledger|common|prisma)/" },
      to: {
        path: "^apps/api/src/",
        pathNot: "^apps/api/src/(ledger|common|prisma|generated)/",
      },
    },
    {
      name: "desktop-shared-independent",
      severity: "error",
      comment: "components, lib, hooks and services are shared: they never import a feature.",
      from: { path: "^apps/desktop/src/(components|lib|hooks|services)/" },
      to: { path: "^apps/desktop/src/features/" },
    },
    {
      name: "desktop-feature-to-feature",
      severity: "warn",
      comment:
        "A feature should not import another feature; move the shared piece to components/ or lib/. Warning for now: existing cases are tracked in an issue.",
      from: { path: "^apps/desktop/src/features/([^/]+)/", pathNot: "^apps/desktop/src/features/shell/" },
      to: { path: "^apps/desktop/src/features/", pathNot: "^apps/desktop/src/features/$1/" },
    },
    {
      name: "no-app-to-app",
      severity: "error",
      comment: "Apps talk over HTTP, never by importing each other.",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
    {
      name: "qa-is-outside",
      severity: "error",
      comment: "The QA client agent knows only URLs and screens.",
      from: { path: "^qa/" },
      to: { path: "^(apps|packages)/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(node_modules|dist|generated|\\.spec\\.ts$|\\.test\\.tsx?$)" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.depcruise.json" },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require", "node", "default"] },
  },
};
