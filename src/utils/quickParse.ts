import { Member, ServiceClass } from '../types';

export interface ParsedQuickCard {
  title: string;
  serviceClass: ServiceClass;
  assigneeId: string | null;
  tags: string[];
  dueDate: string | null;
}

/**
 * Frictionless inline parser:
 * Examples:
 *  "Fix checkout timeout !urgente @ana #api #pagos ^2026-12-31"
 *  "Actualizar política privacidad !fija @luis #legal"
 */
export function parseQuickInput(raw: string, members: Member[]): ParsedQuickCard {
  let text = raw.trim();
  let serviceClass: ServiceClass = 'standard';
  let assigneeId: string | null = null;
  const tags: string[] = [];
  let dueDate: string | null = null;

  // Service class tokens (!urgente, !expedite, !fija, !fixed, !deuda, !intangible)
  text = text.replace(/!([a-záéíóúñ_-]+)/gi, (match, token: string) => {
    const t = token.toLowerCase();
    if (['urgente', 'expedite', 'critico', 'crítico', 'p0', 'sev1'].includes(t)) {
      serviceClass = 'expedite';
      return '';
    }
    if (['fija', 'fecha', 'fixed', 'deadline', 'p1'].includes(t)) {
      serviceClass = 'fixed_date';
      return '';
    }
    if (['deuda', 'intangible', 'mejora', 'techdebt', 'refactor'].includes(t)) {
      serviceClass = 'intangible';
      return '';
    }
    if (['estandar', 'estándar', 'standard', 'normal'].includes(t)) {
      serviceClass = 'standard';
      return '';
    }
    return match;
  });

  // Assignee tokens (@name)
  text = text.replace(/@([a-záéíóúñ0-9_-]+)/gi, (match, token: string) => {
    const q = token.toLowerCase();
    const found = members.find(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.initials.toLowerCase() === q
    );
    if (found) {
      assigneeId = found.id;
      return '';
    }
    return match;
  });

  // Tags (#tag)
  text = text.replace(/#([a-záéíóúñ0-9_-]+)/gi, (_, tag: string) => {
    const clean = tag.toLowerCase();
    if (!tags.includes(clean)) tags.push(clean);
    return '';
  });

  // Due date (^YYYY-MM-DD)
  text = text.replace(/\^(\d{4}-\d{2}-\d{2})/g, (_, d: string) => {
    dueDate = d;
    return '';
  });

  const cleanTitle = text.replace(/\s{2,}/g, ' ').trim();
  return {
    title: cleanTitle || raw.trim(),
    serviceClass,
    assigneeId,
    tags,
    dueDate,
  };
}
