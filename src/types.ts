export type ServiceClass = 'expedite' | 'fixed_date' | 'standard' | 'intangible';

export type FlightLevel = 1 | 2 | 3;

export type ColumnStage = 'backlog' | 'active' | 'done';

export type SubColumnKey = 'doing' | 'done';

export type SwimlaneMode = 'none' | 'service_class' | 'assignee' | 'tag';

export type DensityMode = 'comfortable' | 'compact';

export type ThemeMode = 'dark' | 'light';

export type ActiveView = 'board' | 'list' | 'analytics' | 'portfolio' | 'settings';

export type PortfolioBucket = 'run' | 'grow' | 'transform';

export interface Member {
  id: string;
  name: string;
  initials: string;
  role: string;
  color: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Comment {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface MovementEvent {
  id: string;
  at: string;
  fromColumnId: string | null;
  fromSub?: SubColumnKey;
  toColumnId: string;
  toSub?: SubColumnKey;
  note?: string;
}

export interface Column {
  id: string;
  title: string;
  stage: ColumnStage;
  wipLimit: number | null; // null = unlimited
  splitDoingDone: boolean;
  policy: string; // Explicit DoR / DoD / Pull Policy
  isCommitmentPoint?: boolean; // Right side of backlog / start of Cycle Time
  isDeliveryPoint?: boolean; // Start of Done / end of Cycle Time
}

export interface Card {
  id: string;
  code: string; // e.g., ENG-104
  boardId: string;
  columnId: string;
  subColumn: SubColumnKey; // used when column.splitDoingDone === true
  order: number;
  title: string;
  description: string;
  serviceClass: ServiceClass;
  assigneeId: string | null;
  tags: string[];
  dueDate: string | null; // ISO YYYY-MM-DD
  blocked: boolean;
  blockedReason: string;
  blockedAt: string | null;
  totalBlockedMs: number;
  subtasks: Subtask[];
  comments: Comment[];
  initiativeId: string | null; // FL3 link
  createdAt: string; // ISO datetime
  committedAt: string | null; // ISO datetime (Cycle Time start)
  completedAt: string | null; // ISO datetime (Cycle Time end)
  history: MovementEvent[];
}

export interface Board {
  id: string;
  name: string;
  prefix: string;
  description: string;
  industry: string;
  flightLevel: FlightLevel;
  accent: string;
  icon: string;
  wipEnforcement: 'soft' | 'hard';
  sleTargetDays: number | null; // optional manual override; null = auto p85
  nextSeq: number;
  columns: Column[];
  createdAt: string;
}

export interface Initiative {
  id: string;
  code: string;
  title: string;
  description: string;
  bucket: PortfolioBucket;
  status: 'intake' | 'evaluating' | 'ready' | 'executing' | 'realized';
  ownerId: string | null;
  targetQuarter: string;
  outcomeMetric: string;
  linkedBoardIds: string[];
  createdAt: string;
}

export interface AppSettings {
  theme: ThemeMode;
  density: DensityMode;
  wipGlobalShowAlerts: boolean;
  portfolioTargets: {
    run: number; // %
    grow: number; // %
    transform: number; // %
  };
  portfolioExecutingWipLimit: number;
}

export interface AppState {
  version: number;
  activeBoardId: string;
  members: Member[];
  boards: Board[];
  cards: Card[];
  initiatives: Initiative[];
  settings: AppSettings;
  updatedAt: string;
}

export const SERVICE_CLASS_META: Record<
  ServiceClass,
  {
    label: string;
    short: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    rule: string;
    order: number;
  }
> = {
  expedite: {
    label: 'Expedite (Urgente)',
    short: 'Urgente',
    color: '#ef4444',
    badgeBg: 'var(--sc-expedite-bg)',
    badgeText: 'var(--sc-expedite-fg)',
    rule: 'Prioridad absoluta. Salta colas. Límite sugerido: 1.',
    order: 0,
  },
  fixed_date: {
    label: 'Fecha Fija',
    short: 'Fecha fija',
    color: '#f59e0b',
    badgeBg: 'var(--sc-fixed-bg)',
    badgeText: 'var(--sc-fixed-fg)',
    rule: 'El costo de retraso se dispara tras la fecha límite.',
    order: 1,
  },
  standard: {
    label: 'Estándar',
    short: 'Estándar',
    color: '#6366f1',
    badgeBg: 'var(--sc-standard-bg)',
    badgeText: 'var(--sc-standard-fg)',
    rule: 'Flujo normal FIFO según capacidad disponible.',
    order: 2,
  },
  intangible: {
    label: 'Intangible / Deuda',
    short: 'Intangible',
    color: '#14b8a6',
    badgeBg: 'var(--sc-intangible-bg)',
    badgeText: 'var(--sc-intangible-fg)',
    rule: 'Mejora técnica o de proceso. Cuota protegida 10–20%.',
    order: 3,
  },
};

export const BUCKET_META: Record<
  PortfolioBucket,
  { label: string; subtitle: string; color: string }
> = {
  run: { label: 'Run the Business', subtitle: 'Operación y continuidad', color: '#38bdf8' },
  grow: { label: 'Grow the Business', subtitle: 'Innovación incremental', color: '#6366f1' },
  transform: { label: 'Transform the Business', subtitle: 'Cambio estratégico', color: '#a855f7' },
};
