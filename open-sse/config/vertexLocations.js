// Pins for newly added custom Vertex LLMs. Never used for legacy routing.
export const DEFAULT_CUSTOM_VERTEX_LOCATION = "asia-southeast1";
export const VERTEX_LOCATION_HOSTS = Object.freeze({
  global: "aiplatform.googleapis.com",
  us: "aiplatform.us.rep.googleapis.com",
  eu: "aiplatform.eu.rep.googleapis.com",
  "asia-southeast1": "asia-southeast1-aiplatform.googleapis.com",
});

export function isVertexLocation(value) {
  return typeof value === "string" && Object.hasOwn(VERTEX_LOCATION_HOSTS, value);
}
