import { VertexExecutor } from "open-sse/executors/vertex.js";
import { isVertexLocation } from "open-sse/config/vertexLocations.js";
import { getProviderConnections } from "@/lib/localDb";
import { resolveConnectionProxyConfig } from "@/lib/network/connectionProxy";

export function isVertexDraft(model, kind, location) {
  return (kind === undefined || kind === "llm") && isVertexLocation(location)
    && typeof model === "string" && /^(?:vx|vertex)\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(model);
}

export async function pingVertexDraft(model, location) {
  const id = model.split("/")[1];
  const start = Date.now();
  const result = (status, error) => ({ ok: !error, status, error, latencyMs: Date.now() - start });
  try {
    const [credentials] = await getProviderConnections({ provider: "vertex", isActive: true });
    if (!credentials) return result(404, "No active Vertex connection");
    const data = await resolveConnectionProxyConfig(credentials.providerSpecificData || {});
    const { response } = await new VertexExecutor().execute({
      model: id, stream: false,
      credentials: { ...credentials, vertexModelLocation: location },
      body: {
        contents: [{ role: "user", parts: [{ text: "Reply with only OK." }] }],
        generationConfig: { maxOutputTokens: 1024 },
      },
      signal: AbortSignal.timeout(20000),
      proxyOptions: {
        connectionProxyEnabled: data.connectionProxyEnabled === true,
        connectionProxyUrl: data.connectionProxyUrl || "",
        connectionNoProxy: data.connectionNoProxy || "",
        vercelRelayUrl: data.vercelRelayUrl || "",
        proxyPoolId: data.proxyPoolId || null,
        strictProxy: data.strictProxy === true,
      },
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const code = payload?.error?.status;
      return result(response.status, `Vertex ${location}: HTTP ${response.status}${typeof code === "string" && /^[A-Z_]{1,48}$/.test(code) ? ` ${code}` : ""}`);
    }
    const hasText = payload?.candidates?.some?.((c) => c?.content?.parts?.some?.((p) => !p?.thought && typeof p?.text === "string" && p.text.trim()));
    return result(response.status, hasText ? null : `Vertex ${location}: no completion text returned`);
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") return result(504, `Vertex ${location}: request timed out`);
    return result(502, `Vertex ${location}: could not complete the request`);
  }
}
