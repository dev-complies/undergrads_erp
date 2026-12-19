import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import {
  buildAuthorizedVectorIndex,
  generateRagAnswer,
  searchVectorIndex,
} from "@/lib/ai/rag-engine";

const querySchema = z.object({
  query: z.string().trim().min(2, "Enter a question").max(500),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = querySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid query" },
        { status: 400 }
      );
    }

    const store = await getWorkspaceData(session);
    const index = buildAuthorizedVectorIndex(store, session);
    const sources = searchVectorIndex(index, parsed.data.query, 4);
    const { answer, mode } = await generateRagAnswer(
      parsed.data.query,
      sources,
      session
    );

    return NextResponse.json({
      answer,
      sources,
      mode,
      indexedDocuments: index.length,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process AI assistant query" },
      { status: 500 }
    );
  }
}
