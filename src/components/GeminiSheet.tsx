import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUp,
  CalendarPlus,
  Check,
  FilePlus2,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Category, NoteTag, Priority } from '../types/board';
import type { EventInput, NoteInput } from '../hooks/useFirestoreBoard';
import { GeminiSparkIcon } from './BoardIcons';

export type GeminiActionResult = {
  label: string;
};

export type GeminiMessage = {
  id: string;
  role: 'user' | 'model';
  text: string;
  appliedActions?: GeminiActionResult[];
};

type ServerAction =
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
      category: Category;
      priority: Priority;
    }
  | {
      type: 'add_note';
      title: string;
      body: string;
      tag: NoteTag;
      url: string;
    };

type GeminiSheetProps = {
  open: boolean;
  user: User;
  boardContext: string;
  messages: GeminiMessage[];
  onMessagesChange: (next: GeminiMessage[]) => void;
  onAddEvent: (input: EventInput) => Promise<void>;
  onAddItem: (
    title: string,
    category: Category,
    priority: Priority
  ) => Promise<void>;
  onAddNote: (input: NoteInput) => Promise<void>;
  onClose: () => void;
};

const QUICK_PROMPTS = [
  '週末のデートプランを提案して',
  '今月の振り返りをまとめて',
  '未完了リストから今日のおすすめを選んで',
  '旅行の持ち物リストを作ってノートに保存して',
] as const;

function buildDefaultNoteFromReply(
  replyText: string,
  prevUserText: string
): { title: string; body: string; tag: NoteTag } {
  const now = new Date();
  const ym = `${now.getFullYear()}年${now.getMonth() + 1}月`;
  const isReview =
    prevUserText.includes('振り返り') || replyText.includes('振り返り');
  const isPlan =
    prevUserText.includes('デート') ||
    prevUserText.includes('プラン') ||
    replyText.includes('スケジュール');

  const firstLine = replyText
    .split('\n')
    .map((line) => line.replace(/^[\s#*・\-「」【】]+|[\s」】]+$/g, '').trim())
    .find((line) => line.length >= 2 && line.length <= 36);

  const title = isReview
    ? `${ym}の振り返り`
    : firstLine
      ? firstLine.slice(0, 50)
      : isPlan
        ? `${ym} デートプランしおり`
        : `${ym} Geminiメモ`;

  return {
    title,
    body: replyText.trim().slice(0, 1000),
    tag: isPlan ? 'trip' : 'memo',
  };
}

function looksLikeDatePlanReply(
  replyText: string,
  prevUserText: string
): boolean {
  if (
    prevUserText.includes('予定') &&
    prevUserText.includes('しおり')
  ) {
    return false;
  }
  return (
    prevUserText.includes('デート') ||
    prevUserText.includes('プラン') ||
    replyText.includes('しおり') ||
    replyText.includes('タイムスケジュール')
  );
}

export function GeminiSheet({
  open,
  user,
  boardContext,
  messages,
  onMessagesChange,
  onAddEvent,
  onAddItem,
  onAddNote,
  onClose,
}: GeminiSheetProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [savingNoteMsgId, setSavingNoteMsgId] = useState<string | null>(null);
  const [savedNoteMsgIds, setSavedNoteMsgIds] = useState<Set<string>>(
    () => new Set()
  );
  const [error, setError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, sending]);

  if (!open) return null;

  const executeActions = async (
    actions: ServerAction[]
  ): Promise<GeminiActionResult[]> => {
    const results: GeminiActionResult[] = [];
    for (const action of actions) {
      if (action.type === 'add_event') {
        await onAddEvent({
          title: action.title,
          date: action.date,
          memo: action.memo,
          emoji: action.emoji,
        });
        results.push({ label: `予定を追加: ${action.date} ${action.title}` });
      } else if (action.type === 'add_wish_item') {
        await onAddItem(action.title, action.category, action.priority);
        results.push({ label: `リストに追加: ${action.title}` });
      } else if (action.type === 'add_note') {
        await onAddNote({
          title: action.title,
          body: action.body,
          tag: action.tag,
          url: action.url,
        });
        results.push({ label: `ノートを保存: ${action.title}` });
      }
    }
    return results;
  };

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
          'Gemini API に接続できませんでした。Vercel デプロイ環境でお試しください。'
        );
      }

      const data = (await resp.json()) as {
        reply?: string;
        actions?: ServerAction[];
        error?: string;
      };
      if (
        !resp.ok ||
        (!data.reply && (!data.actions || data.actions.length === 0))
      ) {
        throw new Error(data.error || '回答を取得できませんでした。');
      }

      const appliedActions =
        Array.isArray(data.actions) && data.actions.length > 0
          ? await executeActions(data.actions)
          : [];

      onMessagesChange([
        ...nextHistory,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply || '反映しました。',
          appliedActions,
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

  const handleSaveReplyToNote = async (
    msg: GeminiMessage,
    prevUserText: string
  ) => {
    if (savingNoteMsgId || savedNoteMsgIds.has(msg.id)) return;
    setSavingNoteMsgId(msg.id);
    setError(null);
    try {
      const draft = buildDefaultNoteFromReply(msg.text, prevUserText);
      await onAddNote({
        title: draft.title,
        body: draft.body,
        tag: draft.tag,
        url: '',
      });
      setSavedNoteMsgIds((prev) => new Set(prev).add(msg.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ノートの保存に失敗しました。'
      );
    } finally {
      setSavingNoteMsgId(null);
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
                体調にも配慮したデート提案・振り返り・予定登録ができます
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onMessagesChange([]);
                  setSavedNoteMsgIds(new Set());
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
                  ふたりの予定や体調・記録に合わせてお手伝いします
                </p>
                <p className="text-[11.5px] text-[#5C7A8C]">
                  デート提案から予定・しおり作成や、今月の振り返り保存まで行えます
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
              {messages.map((msg, msgIndex) => {
                const prevUserText =
                  msgIndex > 0 && messages[msgIndex - 1]?.role === 'user'
                    ? messages[msgIndex - 1].text
                    : '';
                const hasApplied =
                  Boolean(msg.appliedActions && msg.appliedActions.length > 0);
                const isLatestModel =
                  msg.role === 'model' && msgIndex === messages.length - 1;
                const isPlanCandidate =
                  isLatestModel &&
                  !hasApplied &&
                  looksLikeDatePlanReply(msg.text, prevUserText);
                const isSavedManually = savedNoteMsgIds.has(msg.id);

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    } gap-1.5`}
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

                    {msg.appliedActions && msg.appliedActions.length > 0 && (
                      <div className="flex flex-col gap-1 max-w-[85%]">
                        {msg.appliedActions.map((act, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CFEBF8]/75 border border-white/85 text-[11px] font-medium text-[#1E3A4C]"
                          >
                            <Check
                              className="w-3 h-3 text-[#4AA3C2] shrink-0"
                              strokeWidth={2.2}
                            />
                            <span className="truncate">{act.label}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* モデル応答に対するワンタップ保存・予定＆しおり登録アクション */}
                    {msg.role === 'model' && !hasApplied && (
                      <div className="flex flex-wrap items-center gap-1.5 max-w-[85%]">
                        {isPlanCandidate && (
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              void sendMessage(
                                'このプランで予定の登録とタイムスケジュール付きしおりの作成をお願いします'
                              )
                            }
                            className="liquid-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium cursor-pointer"
                          >
                            <CalendarPlus
                              className="w-3 h-3 shrink-0"
                              strokeWidth={1.75}
                            />
                            <span>このプランで予定としおりを作成</span>
                          </button>
                        )}

                        {isSavedManually ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#CFEBF8]/70 border border-white/85 text-[10.5px] font-medium text-[#2B7894]">
                            <Check className="w-3 h-3" strokeWidth={2.2} />
                            <span>ノートに保存済み</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={savingNoteMsgId === msg.id}
                            onClick={() =>
                              void handleSaveReplyToNote(msg, prevUserText)
                            }
                            className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium text-[#476B80] hover:text-[#1E3A4C] cursor-pointer disabled:opacity-50"
                          >
                            <FilePlus2
                              className="w-3 h-3 text-[#4AA3C2] shrink-0"
                              strokeWidth={1.75}
                            />
                            <span>
                              {savingNoteMsgId === msg.id
                                ? '保存中...'
                                : 'ノートに保存'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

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
            placeholder="相談や「◯月◯日に予定追加して」など"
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
