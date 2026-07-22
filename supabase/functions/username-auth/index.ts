import { createClient } from '@supabase/supabase-js';

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
};

type Credentials = {
  action: 'login' | 'register' | 'delete';
  username?: string;
  password?: string;
  email?: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeUsername(value: unknown) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function initialsFor(username: string) {
  return username.slice(0, 2).toUpperCase();
}

async function hash(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function getManagedKey(legacyEnvironmentName: string, keyMapEnvironmentName: string) {
  const legacyKey = Deno.env.get(legacyEnvironmentName);
  if (legacyKey) return legacyKey;

  try {
    const keys = JSON.parse(Deno.env.get(keyMapEnvironmentName) || '{}') as Record<string, string>;
    const defaultKey = keys.default;
    return typeof defaultKey === 'string' ? Deno.env.get(defaultKey) || defaultKey : '';
  } catch {
    return '';
  }
}

function getPublishableKey() {
  return getManagedKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS');
}

function getServiceRoleKey() {
  return getManagedKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS');
}

async function createSession(supabaseUrl: string, publishableKey: string, email: string, password: string) {
  const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${publishableKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) return null;
  return response.json();
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  try {
    const body = await request.json() as Partial<Credentials>;
    const action = body.action;
    const username = normalizeUsername(body.username);
    const password = typeof body.password === 'string' ? body.password : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = getServiceRoleKey();
    const publishableKey = getPublishableKey();
    if (!supabaseUrl || !serviceRoleKey || !publishableKey) {
      return json({ error: 'El acceso no está disponible ahora mismo.' }, 503);
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    if (action === 'delete') {
      const authorization = request.headers.get('Authorization') || '';
      const accessToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
      if (!accessToken) return json({ error: 'Tu sesión ya no es válida. Vuelve a iniciar sesión.' }, 401);
      const caller = createClient(supabaseUrl, publishableKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
      const { data: callerData, error: callerError } = await caller.auth.getUser(accessToken);
      if (callerError || !callerData.user || callerData.user.is_anonymous) return json({ error: 'Tu sesión ya no es válida. Vuelve a iniciar sesión.' }, 401);
      const { error: deleteError } = await admin.auth.admin.deleteUser(callerData.user.id, true);
      if (deleteError) return json({ error: 'No se ha podido borrar la cuenta.' }, 500);
      return json({ ok: true });
    }

    if ((action !== 'login' && action !== 'register') || !/^[a-z0-9_]{3,20}$/.test(username) || password.length < 8 || password.length > 128) {
      return json({ error: 'Revisa el ID de usuario y la contraseña.' }, 400);
    }
    if (action === 'register' && !/^\S+@\S+\.\S+$/.test(email)) {
      return json({ error: 'Introduce un correo válido.' }, 400);
    }

    const forwardedFor = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const keyHash = await hash(`${action}:${forwardedFor}`);
    const { data: allowed, error: rateLimitError } = await admin.rpc('consume_username_auth_rate_limit', {
      p_key_hash: keyHash,
      p_max_attempts: action === 'register' ? 5 : 12,
      p_window_seconds: action === 'register' ? 3600 : 900,
    });
    if (rateLimitError || !allowed) return json({ error: 'Demasiados intentos. Inténtalo más tarde.' }, 429);

    if (action === 'register') {
      const { data: existingProfile, error: existingProfileError } = await admin
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle();
      if (existingProfileError) return json({ error: 'No se ha podido crear la cuenta.' }, 500);
      if (existingProfile) return json({ error: 'Ese ID de usuario ya está en uso.' }, 409);

      const { data: createdUser, error: createUserError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createUserError || !createdUser.user) return json({ error: 'No se ha podido crear la cuenta.' }, 400);

      const { error: createProfileError } = await admin.from('profiles').insert({
        id: createdUser.user.id,
        username,
        name: username,
        initials: initialsFor(username),
      });
      if (createProfileError) {
        await admin.auth.admin.deleteUser(createdUser.user.id);
        return json({ error: 'Ese ID de usuario ya está en uso.' }, 409);
      }

      const session = await createSession(supabaseUrl, publishableKey, email, password);
      if (!session) return json({ error: 'La cuenta se ha creado, pero no se ha podido iniciar sesión.' }, 500);
      return json({ session });
    }

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    if (profileError || !profile) return json({ error: 'ID de usuario o contraseña incorrectos.' }, 401);

    const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(profile.id);
    if (authUserError || !authUser.user?.email) return json({ error: 'ID de usuario o contraseña incorrectos.' }, 401);

    const session = await createSession(supabaseUrl, publishableKey, authUser.user.email, password);
    if (!session) return json({ error: 'ID de usuario o contraseña incorrectos.' }, 401);
    return json({ session });
  } catch (error) {
    console.error('username-auth error', error instanceof Error ? error.message : 'Unknown error');
    return json({ error: 'El acceso no está disponible ahora mismo.' }, 500);
  }
});
