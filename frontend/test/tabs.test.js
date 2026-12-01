import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("every tab has a dedicated React page component", async () => {
  const registry = await readFile(
    new URL("../src/components/tabs/TabPages.jsx", import.meta.url),
    "utf8",
  );
  const pages = [
    ["tab-dash", "dashboard"],
    ["tab-map", "map"],
    ["tab-entry", "incident-entry"],
    ["tab-list", "incident-list"],
    ["tab-black", "blackspots"],
    ["tab-compare", "period-comparison"],
    ["tab-alert", "alerts"],
    ["tab-routes", "route-data"],
    ["tab-monthly", "monthly-report"],
    ["tab-report", "reports"],
    ["tab-settings", "settings"],
    ["tab-guide", "guide"],
  ];

  assert.equal([...registry.matchAll(/"tab-[^"]+"\s*:/g)].length, pages.length);
  for (const [id, file] of pages) {
    assert.match(registry, new RegExp(`"${id}"\\s*:`), `${id} must be registered`);
    const markup = await readFile(
      new URL(`../src/components/tabs/markup/${file}.html`, import.meta.url),
      "utf8",
    );
    assert.ok(markup.trim(), `${file} page markup must not be empty`);
  }
});
