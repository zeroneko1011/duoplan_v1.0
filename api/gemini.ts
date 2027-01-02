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

type GeminiFunctionCall = {
  name?: string;
  args?: Record<string, unknown>;
};

type GeminiPart = {
  text?: string;
  functionCall?: GeminiFunctionCall;
};

export type DuoPlanAction =
  | {
      type: 'add_event';
      title: string;
      date: string;
      memo: string;
      emoji: string;
    }
  | {
      type: 'add_wish_item';
      title: string;
      category: 'eat' | 'go' | 'watch' | 'buy';
      priority: 'high' | 'medium' | 'low';
    }
  | {
      type: 'add_note';
      title: string;
      body: string;
      tag: 'trip' | 'place' | 'preference' | 'memo';
      url: string;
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

const VALID_EVENT_ICONS = new Set([
  'calendar',
  'heart',
  'cake',
  'plane',
  'utensils',
  'film',
  'compass',
  'snowflake',
]);

const VALID_CATEGORIES = new Set(['eat', 'go', 'watch', 'buy']);
const VALID_PRIORITIES = new Set(['high', 'medium', 'low']);
const VALID_NOTE_TAGS = new Set(['trip', 'place', 'preference', 'memo']);

const DUOPLAN_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'add_event',
        description:
          'DuoPlanのカレンダーに新しい予定を追加します。ユーザーから予定の追加を頼まれたら必ずこの関数を呼び出してください。',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: '予定のタイトル（40文字以内）' },
            date: {
              type: 'STRING',
              description: '日付（必ず YYYY-MM-DD 形式。今日の日付を基準に算出）',
            },
            memo: { type: 'STRING', description: 'ひとことメモ（任意）' },
            emoji: {
              type: 'STRING',
              enum: [
                'calendar',
                'heart',
                'cake',
                'plane',
                'utensils',
                'film',
                'compass',
                'snowflake',
              ],
              description: '予定に合うアイコン種別',
            },
          },
          required: ['title', 'date'],
        },
      },
      {
        name: 'add_wish_item',
        description:
          'DuoPlanのやりたいこと・欲しいものリストに項目を追加します。ユーザーからリスト追加を頼まれたら必ずこの関数を呼び出してください。',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: '追加する項目のタイトル' },
            category: {
              type: 'STRING',
              enum: ['eat', 'go', 'watch', 'buy'],
              description: 'eat=ごはん, go=おでかけ, watch=映画・動画, buy=欲しいもの',
            },
            priority: {
              type: 'STRING',
              enum: ['high', 'medium', 'low'],
              description: '優先度（指定なければ medium）',
            },
          },
          required: ['title', 'category'],
        },
      },
      {
        name: 'add_note',
        description:
          'DuoPlanの共有ノートを新規作成します。持ち物リストや旅行しおり・今月の振り返りメモの保存を頼まれたらこの関数を呼び出してください。',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'ノートのタイトル' },
            body: { type: 'STRING', description: 'ノートの本文' },
            tag: {
              type: 'STRING',
              enum: ['trip', 'place', 'preference', 'memo'],
              description:
                'trip=旅行しおり, place=お店・URL, preference=好み・メモ, memo=その他',
            },
            url: { type: 'STRING', description: '関連URL（任意）' },
          },
          required: ['title', 'body'],
        },
      },
      {
        name: 'create_date_plan',
        description:
          'デートプランを「予定」への登録と「タイムスケジュール付きしおり（ノート）」の作成を同時に実行します。ユーザーが提案したデートプランを気に入って登録・しおり作成を頼んだときに呼び出してください。',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: {
              type: 'STRING',
              description: '予定のタイトル（40文字以内）',
            },
            date: {
              type: 'STRING',
              description: '予定日（必ず YYYY-MM-DD 形式。今日の日付を基準に算出）',
            },
            eventMemo: {
              type: 'STRING',
              description: '予定欄に表示する簡潔なメモ（120文字以内）',
            },
            emoji: {
              type: 'STRING',
              enum: [
                'calendar',
                'heart',
                'cake',
                'plane',
                'utensils',
                'film',
                'compass',
                'snowflake',
              ],
              description: '予定に合うアイコン種別',
            },
            itineraryTitle: {
              type: 'STRING',
              description:
                'しおりノートのタイトル（50文字以内。省略時は「{title} しおり」）',
            },
            itineraryBody: {
              type: 'STRING',
              description:
                'タイムスケジュール・立ち寄りスポット・休憩や体調配慮のポイントを含むしおり本文（1000文字以内）',
            },
            url: { type: 'STRING', description: '関連URL（任意）' },
          },
          required: ['title', 'date', 'itineraryBody'],
        },
      },
    ],
  },
];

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

function parseActions(parts: GeminiPart[]): DuoPlanAction[] {
  const actions: DuoPlanAction[] = [];

  for (const part of parts) {
    const fc = part.functionCall;
    if (!fc?.name || !fc.args) continue;
    const args = fc.args;

    if (fc.name === 'add_event') {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const date = typeof args.date === 'string' ? args.date.trim() : '';
      if (title && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const rawIcon = typeof args.emoji === 'string' ? args.emoji.trim() : '';
        actions.push({
          type: 'add_event',
          title: title.slice(0, 40),
          date,
          memo:
            typeof args.memo === 'string' ? args.memo.trim().slice(0, 120) : '',
          emoji: VALID_EVENT_ICONS.has(rawIcon) ? rawIcon : 'calendar',
        });
      }
    } else if (fc.name === 'add_wish_item') {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const rawCat =
        typeof args.category === 'string' ? args.category.trim() : 'eat';
      const rawPrio =
        typeof args.priority === 'string' ? args.priority.trim() : 'medium';
      if (title) {
        actions.push({
          type: 'add_wish_item',
          title: title.slice(0, 60),
          category: (VALID_CATEGORIES.has(rawCat) ? rawCat : 'eat') as
            | 'eat'
            | 'go'
            | 'watch'
            | 'buy',
          priority: (VALID_PRIORITIES.has(rawPrio) ? rawPrio : 'medium') as
            | 'high'
            | 'medium'
            | 'low',
        });
      }
    } else if (fc.name === 'add_note') {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const body = typeof args.body === 'string' ? args.body.trim() : '';
      const rawTag =
        typeof args.tag === 'string' ? args.tag.trim() : 'memo';
      if (title) {
        actions.push({
          type: 'add_note',
          title: title.slice(0, 50),
          body: body.slice(0, 1000),
          tag: (VALID_NOTE_TAGS.has(rawTag) ? rawTag : 'memo') as
            | 'trip'
            | 'place'
            | 'preference'
            | 'memo',
          url: typeof args.url === 'string' ? args.url.trim() : '',
        });
      }
    } else if (fc.name === 'create_date_plan') {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const date = typeof args.date === 'string' ? args.date.trim() : '';
      const itineraryBody =
        typeof args.itineraryBody === 'string' ? args.itineraryBody.trim() : '';
      if (title && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const rawIcon = typeof args.emoji === 'string' ? args.emoji.trim() : '';
        actions.push({
          type: 'add_event',
          title: title.slice(0, 40),
          date,
          memo:
            typeof args.eventMemo === 'string'
              ? args.eventMemo.trim().slice(0, 120)
              : '',
          emoji: VALID_EVENT_ICONS.has(rawIcon) ? rawIcon : 'compass',
        });
        if (itineraryBody) {
          const rawNoteTitle =
            typeof args.itineraryTitle === 'string' && args.itineraryTitle.trim()
              ? args.itineraryTitle.trim()
              : `${title} しおり`;
          actions.push({
            type: 'add_note',
            title: rawNoteTitle.slice(0, 50),
            body: itineraryBody.slice(0, 1000),
            tag: 'trip',
            url: typeof args.url === 'string' ? args.url.trim() : '',
          });
        }
      }
    }
  }

  return actions;
}

function summarizeActions(actions: DuoPlanAction[]): string {
  return actions
    .map((a) => {
      if (a.type === 'add_event') {
        return `予定「${a.title}」（${a.date}）を追加しました。`;
      }
      if (a.type === 'add_wish_item') {
        return `リストに「${a.title}」を追加しました。`;
      }
      return `ノート「${a.title}」を保存しました。`;
    })
    .join('\n');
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
        tools: DUOPLAN_TOOLS,
        contents: messages.map((m) => ({
          role: m.role,
          parts: [{ text: m.text }],
        })),
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1536,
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
    typeof payload.context === 'string' ? payload.context.slice(0, 4500) : '';

  const systemInstruction = [
    'あなたはカップル向けアプリ「DuoPlan」に組み込まれた専属アシスタント Gemini です。',
    '丁寧で落ち着いた自然な日本語で、簡潔かつ具体的に回答してください。',
    '絵文字は一切使わず、見やすい改行や箇条書きを使って答えてください。',
    '【体調・周期情報への配慮と医療免責】',
    '- コンテキストに周期フェーズ・PMS目安・生理予定・最近の体調記録がある場合は、デートプランの負荷調整（移動を少なくする、屋内やカフェ中心にする、休憩を挟む、温かい飲み物を提案するなど）にさりげなく活かしてください。',
    '- 医療上の診断、症状の原因断定、治療や服薬の指示は一切行わないでください。医療的な判断が必要な話題では産婦人科など専門機関への相談を静かに案内してください。',
    '【デートプラン提案としおり作成】',
    '- 週末のデートプランを求められたら、空き日程・未完了リスト・体調や周期目安を踏まえた具体的なタイムスケジュール案を提案し、最後に「このプランで予定登録としおり作成を行いますか？」と簡潔に添えてください。',
    '- ユーザーがプランを気に入って登録・しおり作成を依頼したら、必ず create_date_plan（または add_event と add_note）を呼び出してください。',
    '【今月の振り返りまとめ】',
    '- 今月の振り返りを求められたら、誇張した表現やAIらしい定型挨拶を避け、ふたりのデート記録や完了したリストをもとに静かで温かい日本語の振り返りメモを作成してください。',
    '【操作ツールについて】',
    '- 予定の追加・リスト項目の追加・共有ノートの作成・デートプランの予定＆しおり作成を頼まれた場合は、必ず対応する関数（add_event / add_wish_item / add_note / create_date_plan）を呼び出してください。',
    '- 関数を呼び出さずに「追加しました」「登録しました」「保存しました」と答えてはいけません。',
    '- 予定や項目の削除・編集などツールがない操作を頼まれた場合は、アプリ画面から直接操作するよう丁寧に案内してください。',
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
          parts?: GeminiPart[];
        };
      }>;
    };

    const parts = result.candidates?.[0]?.content?.parts ?? [];
    const actions = parseActions(parts);
    const rawText = parts
      .map((p) => p.text ?? '')
      .join('')
      .trim();

    const replyText =
      rawText || (actions.length > 0 ? summarizeActions(actions) : '');

    if (!replyText && actions.length === 0) {
      res.status(502).json({
        error: '回答を生成できませんでした。表現を変えてもう一度お試しください。',
      });
      return;
    }

    res.status(200).json({ reply: replyText, actions, model: usedModel });
  } catch (err) {
    console.error('[DuoPlan Gemini Unexpected Error]', err);
    res.status(500).json({
      error: '通信中にエラーが発生しました。時間をおいて再度お試しください。',
    });
  }
}
