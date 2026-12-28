import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Layers, Loader2, Lock, Mail, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AuthScreenProps {
  onContinueLocalDemo: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onContinueLocalDemo }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) setError(err.message);
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { workspace_name: workspaceName.trim() || 'Mi Espacio Cadencia' },
          },
        });
        if (err) {
          setError(err.message);
        } else if (!data.session) {
          setInfo('Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.');
          setMode('login');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-screen w-full items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border md:grid-cols-2" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)', boxShadow: 'var(--shadow-elevated)' }}>
        {/* Left brand panel */}
        <div
          className="hidden flex-col justify-between p-8 text-white md:flex"
          style={{
            background: 'linear-gradient(155deg, #1e1b4b 0%, #312e81 42%, #0f172a 100%)',
          }}
        >
          <div>
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ background: 'linear-gradient(135deg, #6366f1 0%, #06b6d4 100%)' }}
              >
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-semibold tracking-tight">Cadencia</div>
                <div className="text-[10px] uppercase tracking-widest text-indigo-200/80">
                  Flow OS · Cloud + Local
                </div>
              </div>
            </div>

            <h1 className="mt-10 text-2xl font-bold leading-snug tracking-tight">
              Tu sistema operativo Kanban con métricas reales de flujo.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-indigo-100/80">
              Cada cuenta dispone de su espacio privado protegido con Supabase Auth y Row Level Security (RLS), precargado con tableros demo listos para explorar.
            </p>
          </div>

          <ul className="space-y-2.5 text-xs text-indigo-100/90">
            {[
              'Flight Levels FL1 / FL2 / FL3 interconectados',
              'Subcolumnas Doing/Done, WIP estricto y Daily Walk',
              'WIP Aging, SLE p85, CFD y Monte Carlo (5.000 runs)',
              '8 plantillas por industria + sincronización en Postgres',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right auth form */}
        <div className="flex flex-col justify-center p-7 sm:p-9">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                {mode === 'login' ? 'Iniciar sesión' : 'Crear tu cuenta'}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {mode === 'login'
                  ? 'Accede a tu espacio privado sincronizado en Supabase.'
                  : 'Se creará tu espacio privado con datos demo incluidos.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Nombre del espacio
                </label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="Ej. Equipo Producto"
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@empresa.com"
                  className="w-full rounded-xl border bg-transparent py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-xl border bg-transparent py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {error}
              </div>
            )}
            {info && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {mode === 'login' ? 'Entrar' : 'Crear espacio con demo'}
            </button>
          </form>

          <div className="mt-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login');
                setError('');
                setInfo('');
              }}
              className="font-semibold text-indigo-400 hover:underline"
            >
              {mode === 'login' ? 'Regístrate gratis' : 'Inicia sesión'}
            </button>
          </div>

          <div className="my-5 flex items-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <div className="h-px flex-1" style={{ backgroundColor: 'var(--border-subtle)' }} />
            o
            <div className="h-px flex-1" style={{ backgroundColor: 'var(--border-subtle)' }} />
          </div>

          <button
            type="button"
            onClick={onContinueLocalDemo}
            className="flex w-full items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/[0.04]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Probar demo local sin cuenta (solo este navegador)
          </button>
        </div>
      </div>
    </div>
  );
};
