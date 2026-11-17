/**
 * Azure AI Foundry / Azure OpenAI client.
 * Keeps the same exports as the old Bedrock helper so agents can stay unchanged.
 */

export type ChatMessage = {
  role: "user" | "assistant" | "system";
  /** Plain string, or legacy Bedrock-style content blocks */
  content: string | Array<{ text?: string }>;
};

function requireEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

function endpointBase(): string {
  return requireEnv("AZURE_OPENAI_ENDPOINT").replace(/\/+$/, "");
}

function apiKey(): string {
  return requireEnv("AZURE_OPENAI_API_KEY");
}

function apiVersion(): string {
  return process.env.AZURE_OPENAI_API_VERSION?.trim() || "2024-10-21";
}

/** Deployment aliases — same names agents already import */
export const MODEL_SONNET =
  process.env.AZURE_DEPLOYMENT_CHAT?.trim() || "gpt-4.1";
export const MODEL_HAIKU =
  process.env.AZURE_DEPLOYMENT_FAST?.trim() || "gpt-4.1-mini";
/** Fast retrieval / search — reuse the mini deployment */
export const MODEL_NOVA_MICRO = MODEL_HAIKU;
/** Multilingual / translate — reuse the mini deployment */
export const MODEL_NOVA_PRO = MODEL_HAIKU;

function stripEmDashes(text: string): string {
  return text.replace(/\u2014/g, ",").replace(/\u2013/g, "-");
}

function normalizeContent(content: ChatMessage["content"]): string {
  if (typeof content === "string") return content;
  return content.map((c) => c.text ?? "").join("");
}

function deploymentUrl(deployment: string): string {
  return `${endpointBase()}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${encodeURIComponent(apiVersion())}`;
}

export async function invokeAgent(
  systemPrompt: string,
  userMessage: string,
  maxTokens = 1024,
  model = MODEL_SONNET
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);

  try {
    const res = await fetch(deploymentUrl(model), {
      method: "POST",
      headers: {
        "api-key": apiKey(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        max_tokens: maxTokens,
        temperature: 0.3,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Azure OpenAI ${res.status}: ${errText.slice(0, 400)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return stripEmDashes(data.choices?.[0]?.message?.content ?? "");
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Azure OpenAI request timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/** Streaming chat: yields text chunks as they arrive from Azure */
export async function streamChat(
  systemPrompt: string,
  messages: ChatMessage[],
  model = MODEL_SONNET
): Promise<ReadableStream<string>> {
  const res = await fetch(deploymentUrl(model), {
    method: "POST",
    headers: {
      "api-key": apiKey(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({
          role: m.role,
          content: normalizeContent(m.content),
        })),
      ],
      max_tokens: 1024,
      temperature: 0.5,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Azure OpenAI stream ${res.status}: ${errText.slice(0, 400)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  return new ReadableStream<string>({
    async start(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              const parsed = JSON.parse(payload) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const text = parsed.choices?.[0]?.delta?.content;
              if (text) controller.enqueue(stripEmDashes(text));
            } catch {
              /* ignore partial JSON */
            }
          }
        }
      } catch (err) {
        controller.error(err);
      } finally {
        controller.close();
      }
    },
  });
}
