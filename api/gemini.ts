declare const process: {
  env: Record<string, string | undefined>;
};

type VercelRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type VercelResponse = {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
};

type ChatMessage = {
  role: 'user' | 'model';
  text: string;
};

type RequestPayload = {
  messages?: ChatMessage[];
  context?: string;
};

type ModelInfo = {
  name?: string;
  supportedGenerationMethods?: string[];
};

const EXCLUDED_MODEL_PATTERNS = [
  'embedding',
  'tts',
  'image',
  'audio',
  'veo',
  'imagen',
  'aqa',
  'robotics',
  'computer-use',
  'native-audio',
  'live',
];

const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

let cachedModels: string[] = [];
let cachedModelsAt = 0;
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? '';
  return val ?? '';
}

async function verifyFirebaseUser(idToken: string): Promise<string | null> {
  const firebaseApiKey =
    process.env.FIREBASE_API_KEY?.trim() ||
    process.env.VITE_FIREBASE_API_KEY?.trim();

  if (!firebaseApiKey || !idToken) return null;

  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!resp.ok) return null;
  const data = (await resp.json()) as {
    users?: Array<{ localId?: string }>;
  };
  return data.users?.[0]?.localId ?? null;
}

function scoreModelName(id: string): number {
  let score = 0;
  if (id.includes('flash')) score += 100;
  if (id.includes('lite')) score -= 8;
  if (id.includes('preview') || id.includes('exp')) score -= 5;
  if (id.includes('gemini-3.5')) score += 45;
  else if (id.includes('gemini-3')) score += 40;
  else if (id.includes('gemini-2.5')) score += 30;
  else if (id.includes('gemini-2.0')) score += 20;
  else if (id.includes('gemini-1.5')) score += 10;
  return score;
}

async function getAvailableModels(apiKey: string): Promise<string[]> {
  if (
    cachedModels.length > 0 &&
    Date.now() - cachedModelsAt < MODEL_CACHE_TTL_MS
  ) {
    return cachedModels;
  }

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!resp.ok) return cachedModels;
    const data = (await resp.json()) as { models?: ModelInfo[] };
    const candidates = (data.models ?? [])
      .filter((m) => {
        const name = m.name ?? '';
        const methods = m.supportedGenerationMethods ?? [];
        if (!name.startsWith('models/gemini-')) return false;
        if (!methods.includes('generateContent')) return false;
        const lower = name.toLowerCase();
        return !EXCLUDED_MODEL_PATTERNS.some((pat) => lower.includes(pat));
      })
      .map((m) => (m.name ?? '').replace(/^models\//, ''))
      .filter(Boolean);

    candidates.sort((a, b) => scoreModelName(b) - scoreModelName(a));
    if (candidates.length > 0) {
      cachedModels = candidates;
      cachedModelsAt = Date.now();
    }
    return candidates;
  } catch {
    return cachedModels;
  }
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  systemInstruction: string,
  messages: ChatMessage[]
): Promise<Response> {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: messages.map((m) => ({
          role: m.role,
          parts: [{ text: m.text }],
        })),
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024,
        },
      }),
    }
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY が未設定です。Vercel の Environment Variables に Google AI Studio の API キーを追加して再デプロイしてください。',
    });
    return;
  }

  // Firebase Auth トークン検証 & 許可2UIDチェック
  const authHeader = getHeader(req.headers, 'authorization');
  const idToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const uid = await verifyFirebaseUser(idToken);
  const allowedUids = (
    process.env.ALLOWED_UIDS ||
    process.env.VITE_ALLOWED_UIDS ||
    ''
  )
    .split(',')
    .map((v: string) => v.trim())
    .filter(Boolean);

  if (!uid || (allowedUids.length > 0 && !allowedUids.includes(uid))) {
    res.status(401).json({ error: '認証に失敗しました。再ログインしてください。' });
    return;
  }

  const payload = (
    typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}
  ) as RequestPayload;

  const rawMessages = Array.isArray(payload.messages) ? payload.messages : [];
  const messages = rawMessages
    .filter(
      (m): m is ChatMessage =>
        (m.role === 'user' || m.role === 'model') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0
    )
    .slice(-16);

  if (messages.length === 0) {
    res.status(400).json({ error: 'メッセージを入力してください。' });
    return;
  }

  const contextText =
    typeof payload.context === 'string' ? payload.context.slice(0, 3000) : '';

  const systemInstruction = [
    'あなたはカップル向けアプリ「DuoPlan」に組み込まれた専属アシスタント Gemini です。',
    '丁寧で落ち着いた自然な日本語で、簡潔かつ具体的に回答してください。',
    '絵文字は使わず、見やすい改行や箇条書きを使って答えてください。',
    contextText
      ? `\n以下は現在 DuoPlan に登録されているふたりの情報です。質問に関連する場合のみ自然に参考にしてください。\n${contextText}`
      : '',
  ].join('\n');

  try {
    const discovered = await getAvailableModels(geminiApiKey);
    const configuredModel = process.env.GEMINI_MODEL?.trim();
    const candidates = Array.from(
      new Set([
        ...(configuredModel ? [configuredModel] : []),
        ...discovered,
        'gemini-2.5-flash',
      ])
    ).slice(0, 5);

    let usedModel = candidates[0] ?? 'gemini-2.5-flash';
    let geminiResp: Response | null = null;

    for (const candidate of candidates) {
      usedModel = candidate;
      geminiResp = await callGeminiModel(
        geminiApiKey,
        usedModel,
        systemInstruction,
        messages
      );
      if (geminiResp.ok || !RETRYABLE_STATUSES.has(geminiResp.status)) {
        break;
      }
    }

    if (!geminiResp || !geminiResp.ok) {
      const status = geminiResp?.status ?? 502;
      let detail = '';
      if (geminiResp) {
        try {
          const errJson = (await geminiResp.json()) as {
            error?: { message?: string };
          };
          detail = errJson.error?.message ?? '';
        } catch {
          detail = await geminiResp.text();
        }
      }
      console.error('[DuoPlan Gemini API Error]', usedModel, status, detail);

      const friendlyMessage =
        status === 503
          ? '現在 Gemini サーバーが混雑しています。少し時間を置いてもう一度お試しください。'
          : status === 429
            ? 'Gemini API の利用上限に達しています。少し時間を置いてお試しください。'
            : `Gemini API からの応答取得に失敗しました（status: ${status} / model: ${usedModel}${detail ? ` / ${detail.slice(0, 120)}` : ''}）。`;

      res.status(502).json({ error: friendlyMessage });
      return;
    }

    const result = (await geminiResp.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const replyText =
      result.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? '';

    if (!replyText) {
      res.status(502).json({
        error: '回答を生成できませんでした。表現を変えてもう一度お試しください。',
      });
      return;
    }

    res.status(200).json({ reply: replyText, model: usedModel });
  } catch (err) {
    console.error('[DuoPlan Gemini Unexpected Error]', err);
    res.status(500).json({
      error: '通信中にエラーが発生しました。時間をおいて再度お試しください。',
    });
  }
}
