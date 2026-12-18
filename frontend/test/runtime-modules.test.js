import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";
import { visibleTabs } from "../src/runtime/navigation.js";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { installHandlers } from "../src/runtime/handlers.js";

function sources(folder, extension) {
  const root = fileURLToPath(new URL(folder, import.meta.url));
  return new Map(
    readdirSync(root, { recursive: true })
      .filter((file) => file.endsWith(extension))
      .map((file) => [resolve(root, file), readFileSync(resolve(root, file), "utf8")]),
  );
}

const modules = sources("../src/runtime/", ".js");

test("runtime loads without a DOM and has no circular static imports", async () => {
  const { startRuntime } = await import("../src/runtime/index.js");
  assert.equal(typeof startRuntime, "function");

  const checked = new Set();
  const pending = new Set();
  function visit(file) {
    if (checked.has(file)) return;
    assert.ok(!pending.has(file), "Circular import: " + [...pending, file].join(" -> "));
    pending.add(file);
    for (const [, path] of modules
      .get(file)
      .matchAll(/^import\s+[^;]*?from\s+["']([^"']+)["']/gm)) {
      const target = resolve(dirname(file), path);
      if (modules.has(target)) visit(target);
    }
    pending.delete(file);
    checked.add(file);
  }
  for (const file of modules.keys()) visit(file);
});

test("lazy pages bind React events without global action handlers", async (t) => {
  const server = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  const { loaders } = await server.ssrLoadModule("/src/routes/PageRouter.jsx");
  const previous = () => {};
  globalThis.window = { show: previous };
  t.after(() => {
    delete globalThis.window;
  });
  const controller = new AbortController();
  installHandlers(controller.signal);
  assert.notEqual(window.show, previous);

  assert.equal(window.gmapsView, undefined);
  assert.equal(window.saveSettings, undefined);
  assert.equal(window.toggleListNarrative, undefined);
  for (const [id] of visibleTabs("ADMIN")) {
    const page = await loaders["tab-" + id]();
    assert.equal(typeof page.default, "function", id);
    assert.equal(page.actions, undefined);
  }

  assert.deepEqual(Object.keys(window), ["show"]);
  for (const [file, source] of [
    ...modules,
    ...sources("../src/components/", ".jsx"),
    ...sources("../src/pages/", ".jsx"),
  ]) {
    assert.doesNotMatch(
      source,
      /\.innerHTML\s*=|insertAdjacentHTML|dangerouslySetInnerHTML|\bon(?:click|change|input|submit)\s*=\s*"/,
      file,
    );
  }
  const replacement = () => {};
  window.showInc = replacement;
  controller.abort();
  assert.deepEqual(window, { show: previous, showInc: replacement });
});
