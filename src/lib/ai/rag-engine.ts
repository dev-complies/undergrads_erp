/**
 * AI-Powered ERP Assistant — RAG (Retrieval-Augmented Generation) & Vector Search
 *
 * Pipeline:
 * 1. Document Ingestion: Converts live ERP entities (employees, departments, roles,
 *    announcements, audit logs, company settings) into normalized text chunks.
 * 2. Vectorization & Cosine Similarity: Builds sparse-dense normalized term vectors
 *    for instant local semantic retrieval (and supports pgvector + Gemini LLM when
 *    GEMINI_API_KEY is configured).
 * 3. RBAC-Scoped Retrieval: Enforces permission checks before indexing/returning
 *    chunks so unauthorized users never retrieve restricted data.
 */

import { hasPermission } from "@/lib/rbac/permissions";
import type { WorkspaceSnapshot } from "@/lib/data/workspace";
import type { SessionContext } from "@/types/database";

export interface VectorDocument {
  id: string;
  entityType: "employee" | "department" | "announcement" | "role" | "settings" | "audit";
  title: string;
  content: string;
  url: string;
  tokens: Map<string, number>;
}

export interface RetrievedChunk {
  id: string;
  entityType: VectorDocument["entityType"];
  title: string;
  snippet: string;
  url: string;
  score: number;
}

const STOP_WORDS = new Set([
  "the", "is", "at", "which", "on", "a", "an", "and", "or", "for", "to", "in",
  "of", "with", "who", "what", "where", "when", "how", "are", "me", "tell",
  "about", "show", "find", "list", "all",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function buildNormalizedVector(text: string): Map<string, number> {
  const words = tokenize(text);
  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  let norm = 0;
  for (const v of freq.values()) {
    norm += v * v;
  }
  const mag = Math.sqrt(norm) || 1;
  for (const [k, v] of freq.entries()) {
    freq.set(k, v / mag);
  }
  return freq;
}

export function cosineSimilarity(
  a: Map<string, number>,
  b: Map<string, number>
): number {
  let dot = 0;
  for (const [term, weight] of a.entries()) {
    const other = b.get(term);
    if (other !== undefined) {
      dot += weight * other;
    }
  }
  return dot;
}

/**
 * Builds an RBAC-filtered vector index from live ERP state.
 */
export function buildAuthorizedVectorIndex(
  store: WorkspaceSnapshot,
  session: SessionContext
): VectorDocument[] {
  const docs: VectorDocument[] = [];

  // Employees (requires employees.read)
  if (hasPermission(session, "employees.read")) {
    for (const emp of store.employees) {
      const dept =
        store.departments.find((d) => d.id === emp.department_id)?.name ??
        "Unassigned";
      const role =
        store.roles.find((r) => r.id === emp.role_id)?.name ?? "Employee";
      const content = [
        `Employee ${emp.full_name} (${emp.employee_code})`,
        `Designation: ${emp.designation}`,
        `Department: ${dept}`,
        `Role: ${role}`,
        `Status: ${emp.employment_status}, Type: ${emp.employment_type}`,
        `Email: ${emp.work_email}`,
        `Joined: ${emp.joining_date}`,
        emp.skills.length > 0 ? `Skills: ${emp.skills.join(", ")}` : "",
        emp.bio ? `Bio: ${emp.bio}` : "",
      ]
        .filter(Boolean)
        .join(". ");

      docs.push({
        id: `vec-${emp.id}`,
        entityType: "employee",
        title: `${emp.full_name} (${emp.employee_code})`,
        content,
        url: `/employees/${emp.id}`,
        tokens: buildNormalizedVector(content),
      });
    }
  }

  // Departments (available to all authenticated org members)
  for (const dept of store.departments) {
    const memberCount = store.employees.filter(
      (e) => e.department_id === dept.id && e.employment_status !== "terminated"
    ).length;
    const content = `Department ${dept.name} (${dept.code}). Status: ${dept.status}. Active members: ${memberCount}. ${dept.description ?? ""}`;
    docs.push({
      id: `vec-${dept.id}`,
      entityType: "department",
      title: `${dept.name} (${dept.code})`,
      content,
      url: "/departments",
      tokens: buildNormalizedVector(content),
    });
  }

  // Announcements
  for (const ann of store.announcements) {
    const content = `Announcement (${ann.category}): ${ann.title}. ${ann.content}. Published by ${ann.created_by_name ?? "Admin"}.`;
    docs.push({
      id: `vec-${ann.id}`,
      entityType: "announcement",
      title: ann.title,
      content,
      url: "/notifications",
      tokens: buildNormalizedVector(content),
    });
  }

  // Roles (requires roles.manage)
  if (hasPermission(session, "roles.manage")) {
    for (const role of store.roles) {
      const content = `Role ${role.name} (${role.slug}): ${role.description ?? ""}. Permissions: ${role.permissions.join(", ")}.`;
      docs.push({
        id: `vec-${role.id}`,
        entityType: "role",
        title: `Role: ${role.name}`,
        content,
        url: "/roles",
        tokens: buildNormalizedVector(content),
      });
    }
  }

  // Company Settings
  const settingsContent = `Company ${store.organization.name}. Website: ${store.organization.website_url}. Office: ${store.organization.office_address}, ${store.organization.office_city}, ${store.organization.office_country}. Default timezone: ${store.settings.timezone}. Date format: ${store.settings.date_format}.`;
  docs.push({
    id: "vec-settings",
    entityType: "settings",
    title: "Company Settings & Location",
    content: settingsContent,
    url: hasPermission(session, "settings.manage") ? "/settings" : "/support",
    tokens: buildNormalizedVector(settingsContent),
  });

  // Audit Logs (requires audit_logs.read)
  if (hasPermission(session, "audit_logs.read")) {
    for (const log of store.auditLogs.slice(0, 12)) {
      const content = `Audit event ${log.action} by ${log.actor_name}: ${log.summary}.`;
      docs.push({
        id: `vec-${log.id}`,
        entityType: "audit",
        title: `${log.action} · ${log.actor_name}`,
        content,
        url: "/activity-log",
        tokens: buildNormalizedVector(content),
      });
    }
  }

  return docs;
}

export function searchVectorIndex(
  docs: VectorDocument[],
  query: string,
  topK = 4
): RetrievedChunk[] {
  const queryVec = buildNormalizedVector(query);
  const scored = docs
    .map((doc) => ({
      doc,
      score: cosineSimilarity(queryVec, doc.tokens),
    }))
    .filter((item) => item.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored.map(({ doc, score }) => ({
    id: doc.id,
    entityType: doc.entityType,
    title: doc.title,
    snippet: doc.content,
    url: doc.url,
    score: Number(score.toFixed(2)),
  }));
}

export async function generateRagAnswer(
  query: string,
  chunks: RetrievedChunk[],
  session: SessionContext
): Promise<{ answer: string; mode: "gemini-rag" | "local-rag" }> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && chunks.length > 0) {
    try {
      const contextText = chunks
        .map((c, i) => `[${i + 1}] (${c.entityType}) ${c.title}: ${c.snippet}`)
        .join("\n");

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `You are UnderGrads OS AI Assistant for ${session.full_name} (${session.role.name}). Answer concisely using ONLY the retrieved ERP context below. Cite sources like [1], [2].\n\nContext:\n${contextText}\n\nQuestion: ${query}`,
                  },
                ],
              },
            ],
          }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const text =
          json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
        if (text) {
          return { answer: text, mode: "gemini-rag" };
        }
      }
    } catch {
      // Fall back to grounded local RAG synthesis
    }
  }

  if (chunks.length === 0) {
    return {
      answer:
        "I couldn't find matching records in your authorized UnderGrads OS workspace for that query. Try asking about a team member's skills, department headcount, company timezone, or recent announcements.",
      mode: "local-rag",
    };
  }

  const summaryLines = chunks.map(
    (c, idx) => `• [${idx + 1}] ${c.title}: ${c.snippet}`
  );
  return {
    answer: `Based on ${chunks.length} retrieved ERP record${
      chunks.length === 1 ? "" : "s"
    } matching your query:\n\n${summaryLines.join("\n\n")}`,
    mode: "local-rag",
  };
}
