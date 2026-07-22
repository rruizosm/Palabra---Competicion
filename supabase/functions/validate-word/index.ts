const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-word',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Origin': '*',
};

const RAE_API_URL = 'https://rae-api.com/api/words/';
const VALID_WORD_PATTERN = /^\p{L}{5}$/u;
const DIACRITIC_REPLACEMENTS: Record<string, string> = {
  a: '\u00e1',
  e: '\u00e9',
  i: '\u00ed',
  o: '\u00f3',
  u: '\u00fa\u00fc',
};

type RAEWordResponse = { ok?: unknown; data?: unknown; error?: unknown };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function accentedVariants(word: string) {
  const variants = new Set<string>();

  for (let index = 0; index < word.length; index += 1) {
    for (const replacement of DIACRITIC_REPLACEMENTS[word[index]] || '') {
      variants.add(word.slice(0, index) + replacement + word.slice(index + 1));
    }
  }

  return [...variants];
}

async function wordExists(word: string, apiKey: string) {
  const apiUrl = new URL(RAE_API_URL + encodeURIComponent(word));
  apiUrl.searchParams.set('api_key', apiKey);

  const response = await fetch(apiUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json() as RAEWordResponse;

  if (response.status === 404 || result.error === 'NOT_FOUND') return false;
  if (!response.ok || result.ok === false) throw new Error('RAE word lookup failed.');
  if (result.ok === true || result.data !== undefined) return true;
  throw new Error('Invalid RAE word lookup response.');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);

  const apiKey = Deno.env.get('RAE_API_KEY');
  if (!apiKey) return json({ error: 'Word validation is not available.' }, 500);

  try {
    const word = (new URL(request.url).searchParams.get('word') || request.headers.get('x-word') || '').trim().toLowerCase();
    if (!VALID_WORD_PATTERN.test(word)) return json({ ok: false });

    if (await wordExists(word, apiKey)) return json({ ok: true });

    const variantResults = await Promise.allSettled(
      accentedVariants(word).map((variant) => wordExists(variant, apiKey)),
    );
    if (variantResults.some((result) => result.status === 'fulfilled' && result.value)) return json({ ok: true });
    if (variantResults.some((result) => result.status === 'rejected')) {
      return json({ error: 'Could not validate the word.' }, 502);
    }

    return json({ ok: false });
  } catch (error) {
    console.error('validate-word error', error instanceof Error ? error.message : 'Unknown error');
    return json({ error: 'Could not validate the word.' }, 502);
  }
});
