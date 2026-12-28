import React from 'react';
import { ChevronLeft, ChevronRight, Footprints, X } from 'lucide-react';
import { Column } from '../types';

interface WalkTheBoardBarProps {
  columns: Column[]; // ordered right-to-left for standup
  currentIndex: number;
  riskCount: number;
  blockedCount: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export const WalkTheBoardBar: React.FC<WalkTheBoardBarProps> = ({
  columns,
  currentIndex,
  riskCount,
  blockedCount,
  onPrev,
  onNext,
  onClose,
}) => {
  const col = columns[currentIndex];
  if (!col) return null;

  return (
    <div
      className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs animate-fade-in"
      style={{
        backgroundColor: 'rgba(245, 158, 11, 0.08)',
        borderColor: 'rgba(245, 158, 11, 0.35)',
      }}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
          <Footprints className="h-4 w-4" />
        </span>
        <div>
          <div className="font-semibold text-amber-300">
            Daily Walk (derecha → izquierda) · Paso {currentIndex + 1}/{columns.length}:{' '}
            <span className="text-white">{col.title}</span>
          </div>
          <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Pregunta clave: <em>«¿Qué podemos terminar o desbloquear hoy aquí antes de empezar algo nuevo?»</em>{' '}
            {(blockedCount > 0 || riskCount > 0) && (
              <span className="ml-1 font-medium text-amber-400">
                ({blockedCount} bloq. · {riskCount} cerca/sobre SLE)
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={onPrev}
          disabled={currentIndex === 0}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 disabled:opacity-30"
          aria-label="Columna anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          onClick={onNext}
          disabled={currentIndex >= columns.length - 1}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 disabled:opacity-30"
          aria-label="Siguiente columna"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          onClick={onClose}
          className="ml-1 flex h-7 items-center gap-1 rounded-lg px-2.5 text-amber-300 hover:bg-amber-500/20"
        >
          <X className="h-3.5 w-3.5" /> Salir
        </button>
      </div>
    </div>
  );
};
