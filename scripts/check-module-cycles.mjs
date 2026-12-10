// Fails when two modules (folders) depend on each other, directly or in a loop.
// dependency-cruiser checks cycles between files; this checks them between
// API modules (apps/api/src/<module>) and desktop features (src/features/<name>).
// Type-only imports are ignored: they vanish at runtime.
import { execFileSync } from "node:child_process";

const groups = [
  { name: "api", module: /^apps\/api\/src\/([^/]+)\// },
  { name: "desktop", module: /^apps\/desktop\/src\/(features\/[^/]+|[^/]+)\// },
];

const out = execFileSync(
  process.execPath,
  [
    "node_modules/dependency-cruiser/bin/dependency-cruise.mjs",
    "apps/api/src",
    "apps/desktop/src",
    "--config", ".dependency-cruiser.cjs",
    "--output-type", "json",
  ],
  { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
);
const files = JSON.parse(out).modules;

let failed = false;
for (const { name, module } of groups) {
  const moduleOf = (path) => path.match(module)?.[1];

  // Module graph: module A → module B when a file of A imports (at runtime) a file of B.
  const graph = new Map();
  for (const file of files) {
    const from = moduleOf(file.source);
    if (!from) continue;
    if (!graph.has(from)) graph.set(from, new Set());
    for (const dep of file.dependencies) {
      if (dep.dependencyTypes.includes("type-only")) continue;
      const to = moduleOf(dep.resolved);
      if (to && to !== from) graph.get(from).add(to);
    }
  }

  // Tarjan's strongly connected components: any component with 2+ modules is a cycle.
  let index = 0;
  const stack = [];
  const info = new Map();
  const cycles = [];
  const visit = (v) => {
    info.set(v, { index, low: index, onStack: true });
    index++;
    stack.push(v);
    for (const w of graph.get(v) ?? []) {
      if (!info.has(w)) {
        visit(w);
        info.get(v).low = Math.min(info.get(v).low, info.get(w).low);
      } else if (info.get(w).onStack) {
        info.get(v).low = Math.min(info.get(v).low, info.get(w).index);
      }
    }
    if (info.get(v).low === info.get(v).index) {
      const component = [];
      let w;
      do {
        w = stack.pop();
        info.get(w).onStack = false;
        component.push(w);
      } while (w !== v);
      if (component.length > 1) cycles.push(component);
    }
  };
  for (const v of graph.keys()) if (!info.has(v)) visit(v);

  if (cycles.length) {
    failed = true;
    for (const c of cycles) console.error(`✘ ${name}: módulos em ciclo: ${c.sort().join(" ↔ ")}`);
  } else {
    console.log(`✔ ${name}: nenhum ciclo entre módulos (${graph.size} módulos)`);
  }
}
if (failed) {
  console.error("\nMova a parte compartilhada para um módulo de baixo (API: ledger/common; desktop: components/lib).");
  process.exit(1);
}
