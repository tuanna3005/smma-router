import { expect, it, vi } from "vitest";
vi.mock("@/lib/localDb", () => ({ getProviderConnections: vi.fn(async () => [{ apiKey: "fake", providerSpecificData: { projectId: "p", location: "legacy" } }]) }));
vi.mock("@/lib/network/connectionProxy", () => ({ resolveConnectionProxyConfig: vi.fn(async () => ({})) }));
vi.mock("open-sse/utils/proxyFetch.js", () => ({ proxyAwareFetch: vi.fn() }));
import { proxyAwareFetch } from "open-sse/utils/proxyFetch.js";
import { isVertexDraft, pingVertexDraft } from "../../src/app/api/models/test/vertexDraft.js";

it.each([["global", "aiplatform.googleapis.com"], ["us", "aiplatform.us.rep.googleapis.com"], ["eu", "aiplatform.eu.rep.googleapis.com"], ["asia-southeast1", "asia-southeast1-aiplatform.googleapis.com"]])("tests an unsaved model against %s", async (location, host) => {
  proxyAwareFetch.mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: "OK" }] } }] }));
  expect(await pingVertexDraft("vx/gemini-4-neon", location)).toMatchObject({ ok: true, status: 200 });
  const u = new URL(proxyAwareFetch.mock.lastCall[0]);
  expect(u.hostname).toBe(host);
  expect(u.pathname).toBe(`/v1/projects/p/locations/${location}/publishers/google/models/gemini-4-neon:generateContent`);
});
it("keeps errors scoped and does not leak upstream URLs or secrets", async () => {
  proxyAwareFetch.mockResolvedValueOnce(Response.json({ error: { status: "RESOURCE_EXHAUSTED", message: "secret" } }, { status: 429 }));
  expect(await pingVertexDraft("vertex/gemini-4-neon", "global")).toMatchObject({ ok: false, status: 429, error: "Vertex global: HTTP 429 RESOURCE_EXHAUSTED" });
  expect(isVertexDraft("ag/gemini", "llm", "global")).toBe(false);
  expect(isVertexDraft("vx/../gemini", "llm", "global")).toBe(false);
  expect(isVertexDraft("vx/gemini", "llm", "constructor")).toBe(false);
});
