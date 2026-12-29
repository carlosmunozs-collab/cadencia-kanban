import React, { useEffect, useRef, useState } from 'react';
import { Bot, LoaderCircle, MessageCircle, Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { Board, Card, Member } from '../types';
import { supabase } from '../lib/supabase';

type ChatMessage = { role: 'assistant' | 'user'; content: string };

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

interface BoardChatProps {
  boards: Board[];
  cards: Card[];
  members: Member[];
  activeBoardId: string;
}

function localIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function makeBoardContext(boards: Board[], cards: Card[], members: Member[], activeBoardId: string) {
  const today = new Date();
  const weekday = today.getDay() || 7;
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - weekday + 1);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const memberNames = new Map(members.map((member) => [member.id, member.name]));
  const selectedCards = cards.slice(0, 250);

  return {
    generatedAt: today.toISOString(),
    today: localIsoDate(today),
    weekStart: localIsoDate(weekStart),
    weekEnd: localIsoDate(weekEnd),
    activeBoardId,
    boards: boards.map((board) => ({
      id: board.id,
      name: board.name,
      flightLevel: board.flightLevel,
      wipEnforcement: board.wipEnforcement,
      columns: board.columns.map((column) => ({
        id: column.id,
        name: column.title,
        stage: column.stage,
        wipLimit: column.wipLimit,
      })),
    })),
    cards: selectedCards.map((card) => {
      const board = boards.find((item) => item.id === card.boardId);
      const column = board?.columns.find((item) => item.id === card.columnId);
      return {
        code: card.code,
        title: card.title,
        board: board?.name ?? 'Tablero desconocido',
        column: column?.title ?? 'Columna desconocida',
        stage: column?.stage ?? 'unknown',
        subColumn: column?.splitDoingDone ? card.subColumn : null,
        assignee: card.assigneeId ? memberNames.get(card.assigneeId) ?? 'Responsable desconocido' : 'Sin asignar',
        serviceClass: card.serviceClass,
        dueDate: card.dueDate,
        blocked: card.blocked,
        blockedReason: card.blocked ? card.blockedReason : null,
        completedAt: card.completedAt,
        committedAt: card.committedAt,
        subtasksTotal: card.subtasks.length,
        subtasksDone: card.subtasks.filter((subtask) => subtask.done).length,
      };
    }),
    omittedCards: Math.max(0, cards.length - selectedCards.length),
    members: members.map((member) => member.name),
    measurementNote: 'No hay estimaciones de esfuerzo ni capacidad individual. La carga cuantificable es el conteo de tarjetas y sus vencimientos.',
  };
}

const suggestions = [
  '¿Quién tiene más tarjetas activas?',
  '¿Qué vence esta semana?',
  'Resume los bloqueos y riesgos.',
  '¿Cómo está distribuida la carga por persona?',
];

export const BoardChat: React.FC<BoardChatProps> = ({ boards, cards, members, activeBoardId }) => {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceOutput, setVoiceOutput] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  const speakReply = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => /^es-MX/i.test(item.lang))
      || voices.find((item) => /^es-419/i.test(item.lang))
      || voices.find((item) => /^es-(US|AR|CL|CO|PE)/i.test(item.lang))
      || voices.find((item) => /^es/i.test(item.lang));
    utterance.lang = voice?.lang || 'es-MX';
    if (voice) utterance.voice = voice;
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  };

  const startRecognition = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setError('Este navegador no incluye reconocimiento de voz. Prueba con Chrome o Edge actualizado.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'es-MX';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) void sendMessage(transcript);
    };
    recognition.onerror = (event) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(event.error === 'not-allowed'
          ? 'Permite el acceso al micrófono para usar el dictado.'
          : 'No pude reconocer la voz. Intenta de nuevo.');
      }
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = recognition;
    setError('');
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      setError('No pude iniciar el micrófono. Intenta de nuevo.');
    }
  };
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Puedo resumir responsables, carga de tarjetas, vencimientos, bloqueos y flujo del espacio. ¿Qué quieres revisar?',
    },
  ]);

  const sendMessage = async (value: string) => {
    const prompt = value.trim();
    if (!prompt || loading) return;
    setError('');
    setQuestion('');
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: prompt }];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const sessionResult = await supabase?.auth.getSession();
      const token = sessionResult?.data.session?.access_token;
      if (!token) throw new Error('Inicia sesión en Cadencia para consultar datos del tablero.');

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({
          messages: nextMessages.slice(1).slice(-10),
          boardContext: makeBoardContext(boards, cards, members, activeBoardId),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'No pude consultar NVIDIA. Intenta de nuevo.');
      if (typeof result.answer !== 'string' || !result.answer.trim()) {
        throw new Error('El modelo no devolvió una respuesta. Intenta reformular la consulta.');
      }
      const answer = result.answer.trim();
      setMessages((current) => [...current, { role: 'assistant', content: answer }]);
      if (voiceOutput) speakReply(answer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falló la consulta al asistente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed bottom-5 right-5 z-40 flex h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white shadow-xl transition-transform hover:scale-[1.03]"
        style={{ backgroundColor: 'var(--accent)' }}
        aria-label={open ? 'Cerrar chat con el tablero' : 'Chatear con el tablero'}
        title="Consultar el tablero con IA"
      >
        {open ? <X className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
        {open ? 'Cerrar' : 'Chat del tablero'}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Chat con el tablero"
          className="fixed bottom-[4.5rem] right-5 z-40 flex h-[min(620px,calc(100vh-6rem))] w-[min(410px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border shadow-2xl"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
        >
          <header className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl text-white" style={{ backgroundColor: 'var(--accent)' }}>
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">Chat del tablero</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Nemotron · contexto del espacio actual</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVoiceOutput((enabled) => {
                if (enabled) window.speechSynthesis?.cancel();
                return !enabled;
              })}
              className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/5"
              aria-label={voiceOutput ? 'Desactivar respuestas por voz' : 'Activar respuestas por voz'}
              aria-pressed={voiceOutput}
              title={voiceOutput ? 'Respuestas por voz activadas' : 'Activar respuestas por voz'}
            >
              {voiceOutput ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/5" aria-label="Cerrar chat">
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="border-b px-4 py-2 text-[11px]" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}>
            El contexto de tableros y tarjetas se envía a NVIDIA para responder. La API key permanece en el servidor.
          </div>

          <div className="custom-scroll flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((message, index) => (
              <div key={index} className={'max-w-[92%] rounded-2xl px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ' + (message.role === 'user' ? 'ml-auto text-white' : 'mr-auto')} style={message.role === 'user' ? { backgroundColor: 'var(--accent)' } : { backgroundColor: 'var(--bg-column-inner)', color: 'var(--text-primary)' }}>
                {message.content}
              </div>
            ))}
            {loading && (
              <div className="mr-auto flex items-center gap-2 rounded-2xl px-3 py-2.5 text-xs" style={{ backgroundColor: 'var(--bg-column-inner)', color: 'var(--text-muted)' }}>
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                Analizando el flujo…
              </div>
            )}
            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-2 pt-1">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => void sendMessage(suggestion)} className="rounded-full border px-2.5 py-1.5 text-left text-[11px] transition-colors hover:border-indigo-400" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <Sparkles className="mr-1 inline h-3 w-3 text-indigo-400" />
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="mx-3 mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}

          <form
            className="flex items-end gap-2 border-t p-3"
            style={{ borderColor: 'var(--border-subtle)' }}
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(question);
            }}
          >
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage(question);
                }
              }}
              rows={2}
              maxLength={1200}
              placeholder="Pregunta por voz o escribe sobre carga, vencimientos…"
              aria-label="Pregunta para el chat del tablero"
              className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
            <button
              type="button"
              onClick={startRecognition}
              disabled={loading}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors disabled:opacity-40"
              style={{ backgroundColor: listening ? '#dc2626' : 'var(--bg-column-inner)', color: listening ? '#fff' : 'var(--text-secondary)' }}
              aria-label={listening ? 'Detener dictado' : 'Dictar pregunta'}
              aria-pressed={listening}
              title={listening ? 'Detener dictado' : 'Dictar pregunta en español'}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button type="submit" disabled={loading || !question.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40" style={{ backgroundColor: 'var(--accent)' }} aria-label="Enviar pregunta">
              {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </section>
      )}
    </>
  );
};

