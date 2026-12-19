"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Bot, Database, Send, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { RetrievedChunk } from "@/lib/ai/rag-engine";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: RetrievedChunk[];
  mode?: "gemini-rag" | "local-rag";
}

const SUGGESTED_PROMPTS = [
  "Who has Next.js and TypeScript skills?",
  "Tell me about Graphic Design department headcount",
  "What is the configured company timezone?",
  "Summarize recent company announcements",
];

export function AssistantClient({
  userName,
  roleName,
}: {
  userName: string;
  roleName: string;
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hello ${userName.split(" ")[0]}. I am the UnderGrads OS RAG Assistant. Ask me anything about authorized employees, departments, announcements, or company settings—I retrieve vector-matched ERP records and cite every answer.`,
    },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function sendQuery(text: string) {
    const q = text.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.ok
            ? data.answer
            : data.error || "Unable to retrieve answer.",
          sources: data.sources,
          mode: data.mode,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Network error while querying the RAG index.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI ERP Assistant"
        description={`RBAC-scoped RAG & vector retrieval · Active scope: ${roleName}`}
        actions={
          <Badge variant="outline" className="gap-1.5">
            <Database className="h-3 w-3 text-primary" />
            Vector RAG Index
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chat Panel */}
        <div className="lg:col-span-8 flex flex-col rounded-2xl border border-border bg-surface overflow-hidden min-h-[480px] max-h-[68vh]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/70 text-foreground border border-border"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary mb-1">
                      <Bot className="h-3.5 w-3.5" />
                      UnderGrads AI
                      {msg.mode && (
                        <span className="font-mono text-[10px] text-subtle-foreground ml-1">
                          ({msg.mode})
                        </span>
                      )}
                    </div>
                  )}
                  {msg.content}
                </div>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[85%]">
                    {msg.sources.map((src, idx) => (
                      <Link
                        key={src.id}
                        href={src.url}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
                      >
                        <span className="font-mono text-[10px] text-primary">
                          [{idx + 1}]
                        </span>
                        <span className="truncate max-w-[160px]">
                          {src.title}
                        </span>
                        <span className="font-mono text-[10px] text-subtle-foreground">
                          {Math.round(src.score * 100)}%
                        </span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="text-xs text-muted-foreground animate-pulse">
                Searching vector index and synthesizing grounded answer...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuery(input);
            }}
            className="border-t border-border p-3 flex items-center gap-2 bg-background/60"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about employees, skills, departments, or policies..."
              className="h-9 rounded-full px-4"
            />
            <Button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-9 rounded-full px-4"
            >
              <Send className="h-3.5 w-3.5" />
              Ask
            </Button>
          </form>
        </div>

        {/* Right Info & Suggested Prompts */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Suggested Queries
            </div>
            <div className="space-y-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendQuery(prompt)}
                  className="w-full text-left rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 space-y-2 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">
              RBAC-Enforced Retrieval
            </p>
            <p className="leading-relaxed">
              The vector index only retrieves records your{" "}
              <span className="font-medium text-foreground">{roleName}</span>{" "}
              role is permitted to access. Optional live Gemini LLM synthesis activates automatically when{" "}
              <code className="font-mono text-[11px]">GEMINI_API_KEY</code> is set.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
