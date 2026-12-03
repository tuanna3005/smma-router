import { NextResponse } from "next/server";
import { pingModelByKind } from "./ping";
import { pingVertexDraft, isVertexDraft } from "./vertexDraft";

// POST /api/models/test - Ping a single model via internal completions or embeddings
export async function POST(request) {
  try {
    const { model, kind, vertexLocation } = await request.json();
    if (!model) return NextResponse.json({ error: "Model required" }, { status: 400 });
    if (vertexLocation !== undefined && !isVertexDraft(model, kind, vertexLocation)) {
      return NextResponse.json({ ok: false, error: "Invalid Vertex model or location" }, { status: 400 });
    }
    const result = vertexLocation === undefined
      ? await pingModelByKind(model, kind || "llm")
      : await pingVertexDraft(model, vertexLocation);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
