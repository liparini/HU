/**
 * Cloudflare Worker — Proxy seguro para a API da Anthropic
 *
 * Passos para deploy:
 *  1. Acesse https://workers.cloudflare.com e crie uma conta (grátis)
 *  2. Crie um novo Worker e cole este código
 *  3. Vá em Settings → Variables → adicione a variável de ambiente:
 *       Nome:  ANTHROPIC_KEY
 *       Valor: sk-ant-... (sua API key da Anthropic)
 *       Marque como "Encrypt"
 *  4. Em Settings → Variables, adicione também:
 *       Nome:  ALLOWED_ORIGIN
 *       Valor: https://SEU-USUARIO.github.io  (URL do seu GitHub Pages)
 *  5. Salve e publique (Deploy)
 *  6. Copie a URL gerada (ex: https://req-agents.seu-usuario.workers.dev)
 *     e cole no campo "URL do Worker" no index.html
 */

export default {
  async fetch(request, env) {

    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "*";

    // Headers CORS
    const corsHeaders = {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // Preflight CORS
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Só aceita POST
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Método não permitido. Use POST." }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Valida origin (se ALLOWED_ORIGIN não for "*")
    if (allowedOrigin !== "*" && origin !== allowedOrigin) {
      return new Response(
        JSON.stringify({ error: "Origin não autorizada." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Lê e valida o body
    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Body inválido. Envie JSON." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Garante que model e max_tokens estão definidos
    const payload = {
      model: body.model || "claude-sonnet-4-20250514",
      max_tokens: body.max_tokens || 1000,
      system: body.system || "",
      messages: body.messages || [],
    };

    // Chama a API da Anthropic (a key fica segura no Worker)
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
        JSON.stringify({ error: "Erro ao chamar a API da Anthropic: " + err.message }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Repassa a resposta ao cliente
    const data = await anthropicRes.json();
    return new Response(JSON.stringify(data), {
      status: anthropicRes.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  },
};
