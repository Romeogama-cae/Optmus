import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  History,
  Lock,
  MessageSquare,
  PackageSearch,
  Plus,
  ReceiptText,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { WorkspaceBootstrap } from '../../types/optimus';
import { askAssistant, ROBOT_HEAD_URL, ROBOT_MASCOT_URL, type ApiContext } from '../../lib/api';
import { formatDateTime, labelToolName } from '../../lib/format';
import { useProfileI18n } from '../../i18n/profile';
import type { WorkspaceTab } from './DashboardTab';

interface AssistantTabProps {
  data: WorkspaceBootstrap;
  ctx: ApiContext;
  onUpdated: (next: WorkspaceBootstrap) => void;
  onGoToSubscription: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

export function AssistantTab({
  data,
  ctx,
  onUpdated,
  onGoToSubscription,
  onNavigate,
}: AssistantTabProps) {
  const { tp } = useProfileI18n();
  const isPatron = data.currentUser.role === 'patron';
  const maxAllowed =
    isPatron &&
    (data.licence.etat === 'active' || data.licence.etat === 'essai') &&
    data.licence.optionMax;

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(data.messages.length === 0);
  const feedEndRef = useRef<HTMLDivElement>(null);

  const frequentQuestions = [
    { id: 'q1', icon: PackageSearch, text: tp('assistant.q1') },
    { id: 'q2', icon: TrendingUp, text: tp('assistant.q2') },
    { id: 'q3', icon: ReceiptText, text: tp('assistant.q3') },
    { id: 'q4', icon: History, text: tp('assistant.q4') },
  ];

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [data.messages.length, loading]);

  async function sendQuestion(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;
    setLoading(true);
    setError('');
    setShowSuggestions(false);
    try {
      const res = await askAssistant(ctx, clean);
      onUpdated(res.workspace);
      setQuestion('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erreur lors de la requête à Optimus.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(question);
  }

  if (!isPatron) {
    return (
      <div className="flex min-h-[calc(100dvh-3.75rem)] w-full flex-1 flex-col bg-[#F4F7FC] p-4 transition-colors duration-200 dark:bg-[#050608] sm:p-6">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          aria-label={tp('ws.backToDashboard')}
          title={tp('ws.backToDashboard')}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:bg-[#E9EFF8] dark:border-white/10 dark:bg-[#1C2026] dark:text-white/90 dark:hover:bg-[#272C35] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="m-auto max-w-xl rounded-2xl border border-[#DCE4F0] bg-white p-10 text-center dark:border-white/10 dark:bg-[#14181F]">
          <Lock className="mx-auto h-8 w-8 text-[#0040CC] dark:text-[#7DB8FF]" />
          <h1 className="mt-4 font-display text-xl font-bold text-[#070B2E] dark:text-white">
            Assistant Optimus réservé au Patron
          </h1>
          <p className="mt-2 text-sm text-[#52607A] dark:text-white/65">
            L’assistant hérite des droits de l’utilisateur et peut consulter les marges. Basculez sur
            le profil Patron pour l’utiliser.
          </p>
        </div>
      </div>
    );
  }

  if (!maxAllowed) {
    return (
      <div className="flex min-h-[calc(100dvh-3.75rem)] w-full flex-1 flex-col bg-[#F4F7FC] p-4 transition-colors duration-200 dark:bg-[#050608] sm:p-6">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          aria-label={tp('ws.backToDashboard')}
          title={tp('ws.backToDashboard')}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:bg-[#E9EFF8] dark:border-white/10 dark:bg-[#1C2026] dark:text-white/90 dark:hover:bg-[#272C35] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="m-auto max-w-xl rounded-2xl border border-[#DCE4F0] bg-white p-10 text-center text-[#070B2E] dark:border-white/10 dark:bg-[#0D163D] dark:text-white">
          <img
            src={ROBOT_MASCOT_URL}
            alt="Robot Optimus"
            referrerPolicy="no-referrer"
            className="mx-auto h-32 w-32 object-contain"
          />
          <h1 className="mt-5 font-display text-2xl font-bold">
            Formule ProMax requise
          </h1>
          <p className="mt-2 text-sm text-[#52607A] dark:text-white/80">
            L’assistant Optimus est inclus dans ProMax (8,99 $ / 1 mois · 23,49 $ / 3 mois ·
            41,49 $ / 6 mois · 71,99 $ / 12 mois) et avec un quota limité pendant l’essai gratuit
            de 14 jours. État actuel : {data.licence.etat} · ProMax{' '}
            {data.licence.optionMax ? 'actif' : 'inactif'}.
          </p>
          <button
            type="button"
            onClick={onGoToSubscription}
            className="mt-6 rounded-full bg-[#1D5BFF] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F46D8] cursor-pointer"
          >
            {tp('assistant.seePlans')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.75rem)] w-full flex-1 flex-col bg-[#F4F7FC] text-[#070B2E] transition-colors duration-200 dark:bg-[#050608] dark:text-white">
      {/* Minimal edge-to-edge top bar matching reference & theme */}
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            aria-label={tp('ws.backToDashboard')}
            title={tp('ws.backToDashboard')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:bg-[#E9EFF8] dark:border-transparent dark:bg-[#1C2026] dark:text-white/90 dark:hover:bg-[#272C35] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onGoToSubscription}
            className="inline-flex items-center gap-2 rounded-full border border-[#BFD6FF] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#0040CC] transition-colors hover:bg-[#DBEAFE] dark:border-transparent dark:bg-[#242C36] dark:text-[#7DB8FF] dark:hover:bg-[#2D3744] whitespace-nowrap cursor-pointer sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 fill-[#0040CC] text-[#0040CC] dark:fill-[#7DB8FF] dark:text-[#7DB8FF]" />
            <span>{tp('assistant.seePlans')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSuggestions((prev) => !prev)}
          aria-label={tp('assistant.faqToggle')}
          title={`${tp('assistant.faqToggle')} · ${data.licence.quotaMaxUtilise}/${data.licence.quotaMaxLimite}`}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:bg-[#E9EFF8] dark:border-transparent dark:bg-[#1C2026] dark:text-white/90 dark:hover:bg-[#272C35] cursor-pointer"
        >
          <MessageSquare className="h-4 w-4" />
        </button>
      </div>

      {/* Main conversation canvas */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
        {data.messages.length === 0 ? (
          <div className="flex h-full min-h-[12rem] flex-col items-center justify-center text-center">
            <img
              src={ROBOT_HEAD_URL}
              alt="Optimus"
              referrerPolicy="no-referrer"
              className="h-16 w-16 object-contain opacity-95"
            />
            <p className="mt-3 max-w-xs text-xs text-[#52607A] dark:text-white/50">
              {tp('assistant.emptyHint')}
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-5 pb-2">
            {data.messages.map((m) => (
              <div
                key={m.idMsg}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'user' ? (
                  <div className="max-w-[85%] rounded-3xl bg-[#1D5BFF] px-4 py-2.5 text-sm leading-relaxed text-white">
                    <div className="whitespace-pre-wrap">{m.texte}</div>
                    <div className="mt-1 text-[10px] text-white/70">
                      {formatDateTime(m.dateMsg)}
                    </div>
                  </div>
                ) : (
                  <div className="flex max-w-[92%] items-start gap-2.5">
                    <img
                      src={ROBOT_HEAD_URL}
                      alt="Optimus"
                      referrerPolicy="no-referrer"
                      className="mt-0.5 h-6 w-6 shrink-0 object-contain"
                    />
                    <div className="min-w-0 text-sm leading-relaxed text-[#070B2E] dark:text-white/92">
                      <div className="whitespace-pre-wrap">{m.texte}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[#52607A] dark:text-white/45">
                        <span>{formatDateTime(m.dateMsg)}</span>
                        {m.outilsUtilises && m.outilsUtilises.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0040CC] dark:text-[#7DB8FF]">
                              {tp('assistant.toolsRead')} :{' '}
                              {m.outilsUtilises.map(labelToolName).join(', ')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2.5 text-xs text-[#52607A] dark:text-white/55">
                <img
                  src={ROBOT_HEAD_URL}
                  alt="Optimus"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 shrink-0 object-contain animate-pulse"
                />
                <span>{tp('assistant.thinking')}</span>
              </div>
            )}
            <div ref={feedEndRef} />
          </div>
        )}
      </div>

      {/* Bottom dock: Frequent questions + floating rounded pill composer */}
      <div className="shrink-0 w-full px-4 pb-5 pt-2 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-4xl">
          {showSuggestions && (
            <div className="mb-3 space-y-1">
              {frequentQuestions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendQuestion(item.text)}
                    className="flex w-full items-center gap-3.5 rounded-2xl px-2.5 py-2.5 text-left text-[15px] font-medium text-[#070B2E] transition-colors hover:bg-[#E9EFF8] disabled:opacity-50 dark:text-white/90 dark:hover:bg-white/[0.06] cursor-pointer"
                  >
                    <Icon className="h-5 w-5 shrink-0 text-[#52607A] dark:text-white/80" />
                    <span className="leading-snug">{item.text}</span>
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-3 rounded-2xl bg-[#FEE2E2] px-4 py-2.5 text-xs font-medium text-[#B91C1C] dark:bg-[#450A0A]/80 dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-2.5 shadow-sm ring-1 ring-[#DCE4F0] transition-colors focus-within:ring-[#0040CC] dark:bg-[#1C1F24] dark:shadow-none dark:ring-white/10 dark:focus-within:ring-white/25"
          >
            <button
              type="button"
              onClick={() => setShowSuggestions((prev) => !prev)}
              aria-label={tp('assistant.faqToggle')}
              title={tp('assistant.faqToggle')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#52607A] transition-colors hover:bg-[#F4F7FC] hover:text-[#070B2E] dark:text-white/85 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
            >
              <Plus
                className={`h-5 w-5 transition-transform duration-150 ${
                  showSuggestions ? 'rotate-45' : ''
                }`}
              />
            </button>

            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={tp('assistant.askPlaceholder')}
              disabled={loading}
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:outline-none dark:text-white dark:placeholder:text-white/50"
            />

            <span
              className="hidden shrink-0 font-mono text-[11px] tabular-nums text-[#52607A] dark:text-white/40 sm:inline"
              title={
                data.licence.etat === 'essai'
                  ? tp('assistant.quotaTrial')
                  : tp('assistant.quotaMonthly')
              }
            >
              {data.licence.quotaMaxUtilise}/{data.licence.quotaMaxLimite}
            </span>

            <button
              type="submit"
              disabled={loading || !question.trim()}
              aria-label="Envoyer"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1D5BFF] text-white transition-colors hover:bg-[#0F46D8] disabled:opacity-45 cursor-pointer"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
