const DIMENSIONS = 1024;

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

function embedDeployment(): string {
  return process.env.AZURE_DEPLOYMENT_EMBED?.trim() || "text-embedding-3-large";
}

/**
 * Azure text-embedding-3-large @ 1024 dims — matches existing pgvector schema.
 */
export async function embedText(text: string): Promise<number[]> {
  const trimmed = text.replace(/\s+/g, " ").trim().slice(0, 8000);
  if (!trimmed) {
    return Array.from({ length: DIMENSIONS }, () => 0);
  }

  const url =
    `${endpointBase()}/openai/deployments/${encodeURIComponent(embedDeployment())}/embeddings` +
    `?api-version=${encodeURIComponent(apiVersion())}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "api-key": apiKey(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: trimmed,
      dimensions: DIMENSIONS,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Azure embeddings ${res.status}: ${errText.slice(0, 400)}`);
  }

  const parsed = (await res.json()) as {
    data?: Array<{ embedding?: number[] }>;
  };
  const emb = parsed.data?.[0]?.embedding;
  if (!Array.isArray(emb) || emb.length !== DIMENSIONS) {
    throw new Error("Unexpected embedding shape from Azure OpenAI");
  }
  return emb;
}

export function embeddingToPgLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
