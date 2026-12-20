const HAIR_STYLES = [
  "buzz",
  "short",
  "quiff",
  "fringe",
  "sidePart",
  "undercut",
  "messy",
  "curly",
  "wavy",
  "long",
  "layered",
  "bob",
  "ponytail",
  "bun",
  "dreads",
  "mohawk",
  "hijab",
];
const COLOR_FIELDS = ["hairColor", "eyeColor", "skinColor", "shirtColor", "trousersColor", "shoesColor"];
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function respond(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeCharacters(value: unknown): Array<Record<string, unknown>> | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 60) return null;
  const characters: Array<Record<string, unknown>> = [];

  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== "string" || item.id.length > 100 || typeof item.name !== "string") return null;
    const name = item.name.trim();
    if (!name || name.length > 60 || !isRecord(item.avatar)) return null;
    const avatar = item.avatar;
    if (
      typeof avatar.hairStyle !== "string"
      || !HAIR_STYLES.includes(avatar.hairStyle)
      || typeof avatar.height !== "number"
      || !Number.isInteger(avatar.height)
      || avatar.height < 140
      || avatar.height > 200
      || !COLOR_FIELDS.every((field) => typeof avatar[field] === "string" && /^#[\da-f]{6}$/i.test(avatar[field] as string))
    ) return null;

    characters.push({
      id: item.id,
      name,
      avatar: {
        hairStyle: avatar.hairStyle,
        height: avatar.height,
        hairColor: avatar.hairColor,
        eyeColor: avatar.eyeColor,
        skinColor: avatar.skinColor,
        shirtColor: avatar.shirtColor,
        trousersColor: avatar.trousersColor,
        shoesColor: avatar.shoesColor,
      },
    });
  }
  return characters;
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.replace(/\/+$/, "");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return respond({ error: "Class sharing is not configured on the server." }, 503);

  const rawBody = await request.text();
  if (rawBody.length > 100_000) return respond({ error: "Class data is too large." }, 413);

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return respond({ error: "Invalid request data." }, 400);
  }
  if (!isRecord(body) || (body.action !== "save" && body.action !== "load") || typeof body.code !== "string") {
    return respond({ error: "Invalid class-sharing request." }, 400);
  }

  const code = body.code.trim().toUpperCase();
  if (!/^[A-Z0-9]{7}$/.test(code)) return respond({ error: "Code must be exactly 7 letters or numbers." }, 400);

  const forwardedIp = request.headers.get("cf-connecting-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",").map((ip) => ip.trim()).pop()
    ?? "unknown";
  const ipHash = toHex(await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${serviceRoleKey}:${forwardedIp}`),
  ));
  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    "Content-Type": "application/json",
  };
  const rateResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_class_share_rate_limit`, {
    method: "POST",
    headers,
    body: JSON.stringify({ p_ip_hash: ipHash }),
  });
  if (!rateResponse.ok) {
    console.error("Class-share rate-limit check failed.", rateResponse.status);
    return respond({ error: "Class sharing is temporarily unavailable." }, 503);
  }
  if (await rateResponse.json() !== true) return respond({ error: "Too many class-code requests. Try again in a minute." }, 429);

  if (body.action === "save") {
    const characters = normalizeCharacters(body.characters);
    if (!characters) return respond({ error: "The class must contain 1–60 valid named characters." }, 400);

    const saveResponse = await fetch(`${supabaseUrl}/rest/v1/class_shares`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({ code, characters }),
    });
    if (saveResponse.status === 409) return respond({ error: "That code is already in use. Try another code." }, 409);
    if (!saveResponse.ok) {
      console.error("Class save failed.", saveResponse.status);
      return respond({ error: "Could not save this class." }, 503);
    }
    return respond({ code }, 201);
  }

  const loadResponse = await fetch(
    `${supabaseUrl}/rest/v1/class_shares?code=eq.${encodeURIComponent(code)}&select=characters&limit=1`,
    { headers },
  );
  if (!loadResponse.ok) {
    console.error("Class load failed.", loadResponse.status);
    return respond({ error: "Could not load this class." }, 503);
  }
  const rows: unknown = await loadResponse.json();
  if (!Array.isArray(rows) || rows.length === 0 || !isRecord(rows[0])) {
    return respond({ error: "No class was found for that code." }, 404);
  }
  return respond({ characters: rows[0].characters });
});
