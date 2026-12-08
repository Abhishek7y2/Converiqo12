import { ALLOWED_CONDITION_OPERATORS } from '../automation.schema';

export interface ConditionConfig {
  field: string;
  operator: typeof ALLOWED_CONDITION_OPERATORS[number];
  value: any;
}

/**
 * Resolves a dotted field path from context payload (e.g., "lead.status" or "status").
 */
function resolveContextValue(context: Record<string, any>, path: string): any {
  if (!context || !path) return undefined;
  if (path in context) return context[path];

  const parts = path.split('.');
  let current: any = context;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = current[part];
  }
  return current;
}

/**
 * Pure, deterministic condition evaluator using an explicit allowlisted set of operators.
 */
export function evaluateCondition(
  config: ConditionConfig,
  contextPayload: Record<string, any>
): boolean {
  if (!config || !config.operator) {
    throw new Error('INVALID_CONDITION_CONFIG: Operator is required');
  }

  const { field, operator, value } = config;
  const actualValue = resolveContextValue(contextPayload, field);

  switch (operator) {
    case 'EQUALS':
      // Loose comparison for numbers as strings or case-insensitive strings if both strings
      if (typeof actualValue === 'string' && typeof value === 'string') {
        return actualValue.toLowerCase() === value.toLowerCase();
      }
      return actualValue == value;

    case 'NOT_EQUALS':
      if (typeof actualValue === 'string' && typeof value === 'string') {
        return actualValue.toLowerCase() !== value.toLowerCase();
      }
      return actualValue != value;

    case 'GREATER_THAN': {
      const numActual = Number(actualValue);
      const numExpected = Number(value);
      if (isNaN(numActual) || isNaN(numExpected)) return false;
      return numActual > numExpected;
    }

    case 'LESS_THAN': {
      const numActual = Number(actualValue);
      const numExpected = Number(value);
      if (isNaN(numActual) || isNaN(numExpected)) return false;
      return numActual < numExpected;
    }

    case 'CONTAINS':
      if (typeof actualValue === 'string') {
        return actualValue.toLowerCase().includes(String(value).toLowerCase());
      }
      if (Array.isArray(actualValue)) {
        return actualValue.includes(value);
      }
      return false;

    case 'IN':
      if (Array.isArray(value)) {
        return value.some((v) => (typeof v === 'string' && typeof actualValue === 'string' ? v.toLowerCase() === actualValue.toLowerCase() : v == actualValue));
      }
      if (typeof value === 'string') {
        const items = value.split(',').map((s) => s.trim().toLowerCase());
        return items.includes(String(actualValue).toLowerCase());
      }
      return false;

    default:
      throw new Error(`UNSUPPORTED_CONDITION_OPERATOR: Operator "${operator}" is not allowlisted.`);
  }
}
