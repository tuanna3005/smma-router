import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

let repo, post, dir;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "9router-vertex-test-"));
  vi.stubEnv("DATA_DIR", dir);
  repo = await import("@/lib/db/repos/aliasRepo.js");
  ({ POST: post } = await import("@/app/api/models/custom/route.js"));
});
afterAll(() => {
  vi.unstubAllEnvs();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const add = (body) => post(new Request("http://localhost/api/models/custom", { method: "POST", body: JSON.stringify(body) }));

it("saves and retrieves the pin only for the requested Vertex model", async () => {
  expect((await add({ providerAlias: "vx", id: "gemini-4-neon", vertexLocation: "global" })).status).toBe(200);
  expect((await add({ providerAlias: "vertex", id: "gemini-4-carbon", vertexLocation: "us" })).status).toBe(200);
  expect(await repo.getCustomVertexLocation("gemini-4-neon")).toBe("global");
  expect(await repo.getCustomVertexLocation("gemini-4-carbon")).toBe("us");
  expect(await repo.getCustomVertexLocation("gemini-4-argon")).toBeNull();
  await repo.deleteCustomModel({ providerAlias: "vx", id: "gemini-4-neon" });
  expect(await repo.getCustomVertexLocation("gemini-4-neon")).toBeNull();
});

it("rejects pins on built-ins, existing custom entries, other providers and invalid locations", async () => {
  expect((await add({ providerAlias: "vx", id: "gemini-4-argon", vertexLocation: "eu" })).status).toBe(409);
  await repo.addCustomModel({ providerAlias: "vx", id: "gemini-3.6-flash" });
  expect((await add({ providerAlias: "vx", id: "gemini-3.6-flash", name: "Legacy" })).status).toBe(200);
  expect((await add({ providerAlias: "vertex", id: "gemini-3.6-flash", vertexLocation: "eu" })).status).toBe(409);
  expect(await repo.getCustomVertexLocation("gemini-3.6-flash")).toBeNull();
  expect((await add({ providerAlias: "ag", id: "example", vertexLocation: "eu" })).status).toBe(400);
  expect((await add({ providerAlias: "vx", id: "example", vertexLocation: "constructor" })).status).toBe(400);
});


it("persists the default for a new model and never retrofits existing routes", async () => {
  expect((await add({ providerAlias: "vx", id: "gemini-4-hydrogen" })).status).toBe(200);
  expect(await repo.getCustomVertexLocation("gemini-4-hydrogen")).toBe("asia-southeast1");
  expect((await add({ providerAlias: "vx", id: "gemini-4-hydrogen", name: "Hydrogen" })).status).toBe(200);
  expect(await repo.getCustomVertexLocation("gemini-4-hydrogen")).toBe("asia-southeast1");
  expect((await add({ providerAlias: "vertex", id: "gemini-3.6-flash" })).status).toBe(409);
  expect(await repo.getCustomVertexLocation("gemini-3.6-flash")).toBeNull();
  await add({ providerAlias: "vx", id: "gemini-4-argon" });
  expect(await repo.getCustomVertexLocation("gemini-4-argon")).toBeNull();
});
