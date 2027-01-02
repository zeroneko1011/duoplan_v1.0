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

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  try {
    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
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

    if (!geminiResp.ok) {
      const errBody = await geminiResp.text();
      console.error('[DuoPlan Gemini API Error]', geminiResp.status, errBody);
      res.status(502).json({
        error: `Gemini API からの応答取得に失敗しました（status: ${geminiResp.status}）。`,
      });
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

    res.status(200).json({ reply: replyText });
  } catch (err) {
    console.error('[DuoPlan Gemini Unexpected Error]', err);
    res.status(500).json({
      error: '通信中にエラーが発生しました。時間をおいて再度お試しください。',
    });
  }
}
