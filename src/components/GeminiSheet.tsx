import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, Loader2, RotateCcw, X } from 'lucide-react';
import type { User } from 'firebase/auth';

export type GeminiMessage = {
  id: string;
  role: 'user' | 'model';
  text: string;
};

type GeminiSheetProps = {
  open: boolean;
  user: User;
  boardContext: string;
  messages: GeminiMessage[];
  onMessagesChange: (next: GeminiMessage[]) => void;
  onClose: () => void;
};

const QUICK_PROMPTS = [
  '次のデートのプランを提案して',
  '未完了リストから今日のおすすめを選んで',
  '今週末にできるちょっとした楽しみを考えて',
  '旅行の持ち物チェックリストを作って',
] as const;

export function GeminiSparkIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="geminiSparkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4AA3C2" />
          <stop offset="55%" stopColor="#5D8CE0" />
          <stop offset="100%" stopColor="#9A7CE8" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5C12.9 7.8 16.2 11.1 21.5 12C16.2 12.9 12.9 16.2 12 21.5C11.1 16.2 7.8 12.9 2.5 12C7.8 11.1 11.1 7.8 12 2.5Z"
        fill="url(#geminiSparkGrad)"
      />
    </svg>
  );
}

export function GeminiSheet({
  open,
  user,
  boardContext,
  messages,
  onMessagesChange,
  onClose,
}: GeminiSheetProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, sending]);

  if (!open) return null;

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    setError(null);
    const userMsg: GeminiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    onMessagesChange(nextHistory);
    setInput('');
    setSending(true);

    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          context: boardContext,
        }),
      });

      const contentType = resp.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Gemini API に接続できませんでした。Vercel デプロイ環境（または vercel dev）でお試しください。'
        );
      }

      const data = (await resp.json()) as { reply?: string; error?: string };
      if (!resp.ok || !data.reply) {
        throw new Error(data.error || '回答を取得できませんでした。');
      }

      onMessagesChange([
        ...nextHistory,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '通信中にエラーが発生しました。時間をおいて再度お試しください。'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1E3A4C]/35 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gemini アシスタント"
        onClick={(e) => e.stopPropagation()}
        className="liquid-glass w-full max-w-md h-[84dvh] sm:h-[640px] rounded-t-[32px] sm:rounded-[32px] flex flex-col overflow-hidden"
        style={{
          background: 'rgba(248, 252, 255, 0.84)',
        }}
      >
        {/* シートヘッダー */}
        <div className="px-5 pt-4 pb-3.5 border-b border-white/75 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="liquid-surface w-9 h-9 rounded-2xl flex items-center justify-center shrink-0">
              <GeminiSparkIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
                Gemini
              </h2>
              <p className="text-[10.5px] text-[#5C7A8C]">
                予定・リストをもとに相談できます
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onMessagesChange([]);
                  setError(null);
                }}
                title="会話をクリア"
                aria-label="会話をクリア"
                className="liquid-pill p-2 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="閉じる"
              aria-label="閉じる"
              className="liquid-pill p-2 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* メッセージエリア */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col justify-center items-center text-center px-2 space-y-5">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-[#1E3A4C]">
                  ふたりの予定やリストについて相談できます
                </p>
                <p className="text-[11.5px] text-[#5C7A8C]">
                  会話はこの画面を閉じ直すまで保持され、保存されません
                </p>
              </div>

              <div className="w-full space-y-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="liquid-surface w-full text-left px-4 py-2.5 rounded-2xl text-xs font-medium text-[#1E3A4C] hover:bg-white/85 transition cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                      msg.role === 'user'
                        ? 'liquid-btn-primary rounded-br-md'
                        : 'liquid-surface text-[#1E3A4C] rounded-bl-md'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start">
                  <div className="liquid-surface rounded-2xl rounded-bl-md px-3.5 py-2.5 text-xs text-[#5C7A8C] inline-flex items-center gap-2">
                    <Loader2
                      className="w-3.5 h-3.5 text-[#4AA3C2] animate-spin"
                      strokeWidth={1.75}
                    />
                    <span>考え中...</span>
                  </div>
                </div>
              )}
            </>
          )}

          {error && (
            <div className="rounded-2xl bg-rose-50/90 border border-rose-200/80 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* 入力バー */}
        <form
          onSubmit={handleSubmit}
          className="px-4 pt-3 border-t border-white/75 flex items-center gap-2 shrink-0"
          style={{
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Gemini に相談する"
            disabled={sending}
            className="liquid-input flex-1 min-w-0 px-4 py-2.5 rounded-full text-sm"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            aria-label="送信"
            className="liquid-btn-primary w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" strokeWidth={2} />
          </button>
        </form>
      </div>
    </div>
  );
}
