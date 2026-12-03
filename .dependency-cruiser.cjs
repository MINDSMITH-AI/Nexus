/** Architecture rules from AGENTS.md §1, enforced by `pnpm arch`. */
const ctx = "^apps/api/src/contexts/([^/]+)";
module.exports = {
  forbidden: [
    {
      name: "domain-is-pure",
      comment: "domain imports nothing from other layers, the framework or the ORM",
      severity: "error",
      from: { path: `${ctx}/domain` },
      to: {
        path: [
          `${ctx}/(application|infrastructure|presentation)`,
          "node_modules/(@nestjs|@prisma|prisma|zod|fastify)",
        ],
      },
    },
    {
      name: "application-depends-on-domain-only",
      severity: "error",
      from: { path: `${ctx}/application` },
      to: { path: [`${ctx}/(infrastructure|presentation)`, "node_modules/(@prisma|prisma)"] },
    },
    {
      name: "presentation-not-infrastructure",
      severity: "error",
      from: { path: `${ctx}/presentation` },
      to: { path: [`${ctx}/infrastructure`, "node_modules/(@prisma|prisma)"] },
    },
    {
      name: "orm-only-in-infrastructure",
      severity: "error",
      from: { path: "^apps/api/src", pathNot: `${ctx}/infrastructure|^apps/api/src/shared/infrastructure` },
      to: { path: "node_modules/(@prisma|prisma)" },
    },
    {
      name: "no-cross-context-internals",
      comment: "contexts talk through application public APIs, events or packages/contracts",
      severity: "error",
      from: { path: `${ctx}/` },
      to: {
        path: "^apps/api/src/contexts/([^/]+)/(domain|infrastructure|presentation)",
        pathNot: "^apps/api/src/contexts/$1/",
      },
    },
    {
      name: "apps-do-not-import-apps",
      severity: "error",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/([^/]+)/", pathNot: "^apps/$1/" },
    },
    {
      name: "packages-do-not-import-apps",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "web-components-do-not-fetch",
      comment: "components are presentational; data flows through feature hooks",
      severity: "error",
      from: { path: "^apps/web/src/features/[^/]+/components" },
      to: { path: ["^apps/web/src/features/[^/]+/api", "node_modules/@tanstack/react-query"] },
    },
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.base.json" },
    exclude: { path: "(\\.test\\.|/dist/|/\\.next/|/generated/)" },
  },
};
