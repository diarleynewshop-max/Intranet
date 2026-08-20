import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || "";
    const googleClientId = Deno.env.get("GOOGLE_CLIENT_ID") || "";
    const googleClientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET") || "";

    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "sync";

    // Check if Supabase connection secrets are configured
    if (!supabaseUrl || !supabaseKey) {
      return new Response(JSON.stringify({
        error: "SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não configurados no ambiente da Edge Function.",
        needsConfig: true,
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if Google OAuth secrets are configured
    if (!googleClientId || !googleClientSecret) {
      return new Response(JSON.stringify({
        error: "GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET não configurados no Supabase. Configure as variáveis GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nas Secrets do Supabase.",
        needsConfig: true,
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // OAuth callback - exchange code for tokens
    if (action === "callback") {
      const code = url.searchParams.get("code");
      const employeeId = url.searchParams.get("state");
      const redirectUri = url.searchParams.get("redirect_uri") || `${supabaseUrl}/functions/v1/google-calendar-sync?action=callback`;

      if (!code || !employeeId) {
        return new Response(JSON.stringify({ error: "Missing code or state" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: googleClientId,
          client_secret: googleClientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });

      const tokens = await tokenRes.json();

      if (tokens.error) {
        return new Response(JSON.stringify({ error: tokens.error }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get user's Google email
      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      const userInfo = await userInfoRes.json();

      await supabase.from("google_calendar_tokens").upsert({
        employee_id: employeeId,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_expires_at: new Date(Date.now() + (tokens.expires_in || 3600) * 1000).toISOString(),
        google_email: userInfo.email || null,
      }, { onConflict: "employee_id" });

      return new Response(JSON.stringify({ success: true, email: userInfo.email }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Sync event to Google Calendar
    if (action === "sync") {
      const body = await req.json();
      const { employeeId, event } = body;

      if (!employeeId || !event) {
        return new Response(JSON.stringify({ error: "Missing employeeId or event" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: tokenRow } = await supabase
        .from("google_calendar_tokens")
        .select("*")
        .eq("employee_id", employeeId)
        .maybeSingle();

      if (!tokenRow || !tokenRow.access_token) {
        return new Response(JSON.stringify({ error: "Google Calendar not connected", needsAuth: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let accessToken = tokenRow.access_token;

      // Check if token expired, refresh if needed
      if (tokenRow.token_expires_at && new Date(tokenRow.token_expires_at) < new Date() && tokenRow.refresh_token) {
        const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: googleClientId,
            client_secret: googleClientSecret,
            refresh_token: tokenRow.refresh_token,
            grant_type: "refresh_token",
          }),
        });
        const refreshData = await refreshRes.json();
        if (refreshData.access_token) {
          accessToken = refreshData.access_token;
          await supabase.from("google_calendar_tokens").update({
            access_token: accessToken,
            token_expires_at: new Date(Date.now() + (refreshData.expires_in || 3600) * 1000).toISOString(),
          }).eq("employee_id", employeeId);
        }
      }

      const gEvent = {
        summary: event.title,
        description: event.description || "",
        location: event.location || "",
        start: {
          dateTime: event.start_time,
          timeZone: "America/Sao_Paulo",
        },
        end: {
          dateTime: event.end_time || event.start_time,
          timeZone: "America/Sao_Paulo",
        },
        reminders: {
          useDefault: false,
          overrides: [
            { method: "popup", minutes: 30 },
            { method: "email", minutes: 30 },
          ],
        },
        attendees: (event.attendees || []).map((a: { email: string }) => ({ email: a.email })),
      };

      const gRes = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(gEvent),
      });

      const gData = await gRes.json();

      if (!gRes.ok) {
        return new Response(JSON.stringify({ error: gData.error?.message || "Google API error" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true, googleEventId: gData.id }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get auth URL
    if (action === "auth-url") {
      const employeeId = url.searchParams.get("employeeId");
      const redirectUri = `${supabaseUrl}/functions/v1/google-calendar-sync?action=callback`;

      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` + new URLSearchParams({
        client_id: googleClientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/userinfo.email",
        state: employeeId || "",
        access_type: "offline",
        prompt: "consent",
      }).toString();

      return new Response(JSON.stringify({ authUrl }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check connection status
    if (action === "status") {
      const employeeId = url.searchParams.get("employeeId");
      const { data } = await supabase
        .from("google_calendar_tokens")
        .select("google_email, token_expires_at")
        .eq("employee_id", employeeId)
        .maybeSingle();

      return new Response(JSON.stringify({ connected: !!data, email: data?.google_email || null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Disconnect
    if (action === "disconnect") {
      const employeeId = url.searchParams.get("employeeId");
      await supabase.from("google_calendar_tokens").delete().eq("employee_id", employeeId);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
