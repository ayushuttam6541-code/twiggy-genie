export type AiProviderName = "openai" | "gemini" | "local-commerce-agent";

export type AiProviderStatus = {
  configured: boolean;
  provider: AiProviderName;
  model: string;
  setupHint: string;
};

export interface AiChatProvider {
  name: AiProviderName;
  model: string;
  configured: boolean;
  generateText(params: {
    systemPrompt: string;
    messages: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<{ text: string; inputTokens?: number; outputTokens?: number }>;
}

export function getAiProviderStatus(): AiProviderStatus {
  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      configured: true,
      provider: "openai",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      setupHint: "Connected via OPENAI_API_KEY.",
    };
  }

  if (process.env.GEMINI_API_KEY?.trim()) {
    return {
      configured: true,
      provider: "gemini",
      model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
      setupHint: "Connected via GEMINI_API_KEY.",
    };
  }

  return {
    configured: false,
    provider: "local-commerce-agent",
    model: "deterministic-hinglish-commerce-v1",
    setupHint:
      "No external LLM API key configured (OPENAI_API_KEY or GEMINI_API_KEY). Running deterministic commerce tool-orchestration mode without fabricating LLM calls.",
  };
}

export function createAiProvider(): AiChatProvider | null {
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    return {
      name: "openai",
      model,
      configured: true,
      async generateText({ systemPrompt, messages }) {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            messages: [
              { role: "system", content: systemPrompt },
              ...messages,
            ],
          }),
        });
        if (!res.ok) {
          throw new Error(`OpenAI API error: ${res.status}`);
        }
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        return {
          text: json.choices?.[0]?.message?.content?.trim() || "",
          inputTokens: json.usage?.prompt_tokens,
          outputTokens: json.usage?.completion_tokens,
        };
      },
    };
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    return {
      name: "gemini",
      model,
      configured: true,
      async generateText({ systemPrompt, messages }) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`;

        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: messages.map((m) => ({
              role: m.role === "assistant" ? "model" : "user",
              parts: [{ text: m.content }],
            })),
            generationConfig: { temperature: 0.2 },
          }),
        });
        if (!res.ok) {
          throw new Error(`Gemini API error: ${res.status}`);
        }
        const json = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
          usageMetadata?: {
            promptTokenCount?: number;
            candidatesTokenCount?: number;
          };
        };
        const text =
          json.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || "")
            .join("")
            .trim() || "";
        return {
          text,
          inputTokens: json.usageMetadata?.promptTokenCount,
          outputTokens: json.usageMetadata?.candidatesTokenCount,
        };
      },
    };
  }

  return null;
}
