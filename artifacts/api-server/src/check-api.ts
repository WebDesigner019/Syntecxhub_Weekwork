/**
 * Non-browser API checks. Writes and deletes only one uniquely named test item.
 * Never prints credentials or response bodies.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { HealthCheckResponse, CreateProductResponse, GetProductResponse, ListProductsResponse, UpdateProductResponse, GetCatalogSummaryResponse } from "@workspace/api-zod";

const base = (process.env.CATALOG_TEST_URL ?? "http://localhost:80/api").replace(/\/$/, "");
const key = process.env.CATALOG_API_KEY;
if (!key) throw new Error("CATALOG_API_KEY is required");
const name = `API Check ${randomUUID()}`;
let id: string | undefined;
let checks = 0;

async function request(path: string, expected: number, method = "GET", body?: unknown, authenticated = true) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(authenticated ? { authorization: `Bearer ${key}` } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  assert.equal(response.status, expected, `${method} ${path.split("?")[0]} expected ${expected}, got ${response.status}`);
  checks += 1;
  return expected === 204 ? undefined : response.json();
}

try {
  const health = HealthCheckResponse.parse(await request("/healthz", 200));
  assert.equal(health.database, "connected");
  await request("/products", 401, "POST", {}, false);
  await request("/products", 400, "POST", { name: " ", category: "Tests", description: "", price: -1, stock: 1 });
  await request("/products?page=0", 400);
  await request("/products?limit=101", 400);
  await request("/products?search=a&search=b", 400);
  await request("/products?minPrice=10&maxPrice=1", 400);
  await request("/products/not-an-id", 400);
  const product = CreateProductResponse.parse(await request("/products", 201, "POST", { name, description: "Temporary API check", category: "Automated Checks", price: 10.25, stock: 3 }));
  id = product.id;
  assert.match(id!, /^[a-f0-9]{24}$/);
  const found = GetProductResponse.parse(await request(`/products/${id}`, 200));
  assert.equal(found.name, name);
  const page = ListProductsResponse.parse(await request(`/products?search=${encodeURIComponent(name)}&limit=1`, 200));
  assert.equal(page.pagination.total, 1);
  assert.equal(page.data[0].id, id);
  const category = ListProductsResponse.parse(await request("/products?category=automated%20checks&minPrice=10&maxPrice=11", 200));
  assert.ok(category.data.some((p: { id: string }) => p.id === id));
  await request(`/products/${id}`, 401, "PATCH", { stock: 9 }, false);
  await request(`/products/${id}`, 400, "PATCH", {});
  await request(`/products/${id}`, 400, "PATCH", { price: 1.234 });
  await request(`/products/${id}`, 400, "PATCH", { stock: "9" });
  await request(`/products/${id}`, 400, "PATCH", { unexpected: true });
  const updated = UpdateProductResponse.parse(await request(`/products/${id}`, 200, "PATCH", { price: 12.5, stock: 9 }));
  assert.equal(updated.price, 12.5);
  assert.equal(updated.name, name);
  const persisted = GetProductResponse.parse(await request(`/products/${id}`, 200));
  assert.equal(persisted.stock, 9);
  const summary = GetCatalogSummaryResponse.parse(await request("/catalog/summary", 200));
  assert.equal(summary.categories.reduce((sum: number, c: { productCount: number }) => sum + c.productCount, 0), summary.totalProducts);
  assert.ok(summary.totalStock >= 9);
  await request(`/products/${id}`, 401, "DELETE", undefined, false);
  await request(`/products/${id}`, 204, "DELETE");
  const deletedId = id;
  id = undefined;
  await request(`/products/${deletedId}`, 404);
  await request("/not-an-endpoint", 404);
  process.stdout.write(`PASS: ${checks} HTTP checks; CRUD persistence, search, pagination, aggregation, authentication, validation, and cleanup verified.\n`);
} catch (error) {
  process.stderr.write(`FAIL: ${error instanceof Error ? error.message : "API check failed"}\n`);
  process.exitCode = 1;
} finally {
  if (id) {
    try { await request(`/products/${id}`, 204, "DELETE"); }
    catch { process.stderr.write(`Cleanup failed; remove the temporary API Check product after restoring database access.\n`); }
  }
}
