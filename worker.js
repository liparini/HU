/**
 * Cloudflare Worker — Proxy seguro para a API da Anthropic
 * Worker: hu.liparini.workers.dev
 *
 * Como usar:
 *  1. Clique em "Edit code" no painel do Worker
 *  2. Apague tudo e cole este arquivo
 *  3. Clique em "Deploy"
 *  4. Vá em Settings → Variables and Secrets e adicione:
 *       ANTHROPIC_KEY  →  sk-ant-...  (marque como Secret)
 *       ALLOWED_ORIGIN →  https://liparini.github.io  (ou sua URL do GitHub Pages)
 */

export default {
  async fetch(request, env) {

    const corsHeaders = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // Responde ao preflight CORS
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Só aceita POST
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Use POST." }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verifica se a API key está configurada
    if (!env.ANTHROPIC_KEY) {
      return new Response(
        JSON.stringify({ error: "ANTHROPIC_KEY não configurada. Vá em Settings → Variables and Secrets." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Lê o body
    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Body inválido. Envie JSON." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Monta o payload para a Anthropic
    const payload = {
      model: body.model || "claude-sonnet-4-20250514",
      max_tokens: body.max_tokens || 1000,
      system: body.system || "",
      messages: body.messages || [],
    };

    // Chama a API da Anthropic
    let anthropicRes;
    try {
      anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": env.ANTHROPIC_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ error: "Erro ao chamar Anthropic: " + err.message }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await anthropicRes.json();

    return new Response(JSON.stringify(data), {
      status: anthropicRes.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  },
};
