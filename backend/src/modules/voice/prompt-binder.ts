import { BadRequestError } from '../../utils/errors';

export interface PromptBindingResult {
  boundText: string;
  extractedVariables: string[];
  injectedVariables: Record<string, string>;
  missingVariables: string[];
  sanitizedWarnings: string[];
}

export interface PromptBinderOptions {
  maxVariableLength?: number;
  maxTotalVariablesLength?: number;
  disallowUnknownVariables?: boolean;
}

const VARIABLE_REGEX = /\{\{\s*([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)?)\s*\}\}/g;
const VALID_IDENTIFIER_REGEX = /^[a-zA-Z0-9_]{1,32}(\.[a-zA-Z0-9_]{1,32})?$/;
const FORBIDDEN_PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Patterns commonly used in prompt-injection jailbreak payloads
const SUSPICIOUS_INJECTION_PATTERNS = [
  /(?:ignore|disregard|override)\s+(?:all\s+)?(?:previous|prior|system)\s+(?:instructions|prompts|rules)/i,
  /(?:system\s*prompt|system\s*message|developer\s*mode|unrestricted\s*mode)/i,
  /(?:you\s+are\s+now|acting\s+as\s+a)\s+(?:DAN|jailbreak|unfiltered)/i,
];

/**
 * Deterministic template variable parser, sanitizer, and structural delimiter binder.
 *
 * SECURITY NOTICE & SCOPE LIMITATION:
 * This component performs deterministic template variable substitution, ASCII control-character stripping,
 * strict variable key validation, and length bounds enforcement. When suspicious instruction-override patterns
 * or prompt injection signatures are detected, the input value is wrapped in explicit untrusted
 * delimiters (`[USER_VALUE_QUOTED: "..."]`) and flagged with a sanitization warning.
 *
 * IMPORTANT LIMITATION:
 * String quoting, wrapping, or delimiting untrusted input does NOT guarantee LLM immunity against
 * adversarial prompt injection, jailbreaks, or instruction overrides. No live LLM inference-time testing
 * has been conducted. Downstream execution MUST NOT treat LLM outputs as fully immune or trusted based
 * solely on template preprocessing.
 */
export class PromptBinder {
  private maxVariableLength: number;
  private maxTotalVariablesLength: number;
  private disallowUnknownVariables: boolean;

  constructor(options: PromptBinderOptions = {}) {
    this.maxVariableLength = options.maxVariableLength ?? 500;
    this.maxTotalVariablesLength = options.maxTotalVariablesLength ?? 10_000;
    this.disallowUnknownVariables = options.disallowUnknownVariables ?? false;
  }

  /**
   * Extracts all unique variable placeholders from a template string (e.g. {{contact.name}})
   */
  public extractVariableNames(template: string): string[] {
    if (!template) return [];
    const matches = new Set<string>();
    let match: RegExpExecArray | null;
    const regex = new RegExp(VARIABLE_REGEX.source, 'g');

    while ((match = regex.exec(template)) !== null) {
      const varName = match[1].trim();
      if (VALID_IDENTIFIER_REGEX.test(varName) && !FORBIDDEN_PROTOTYPE_KEYS.has(varName)) {
        matches.add(varName);
      }
    }

    return Array.from(matches);
  }

  /**
   * Sanitizes variable value to prevent control-character injection and bounds length.
   */
  private sanitizeValue(rawKey: string, rawValue: unknown): { sanitized: string; warning?: string } {
    if (rawValue === null || rawValue === undefined) {
      return { sanitized: '' };
    }

    let str = String(rawValue);

    // 1. Strip ASCII control characters except standard tab and newline
    str = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    // 2. Enforce per-variable length bounds
    if (str.length > this.maxVariableLength) {
      str = str.slice(0, this.maxVariableLength);
    }

    // 3. Inspect for suspicious prompt-injection signatures
    let warning: string | undefined;
    for (const pattern of SUSPICIOUS_INJECTION_PATTERNS) {
      if (pattern.test(str)) {
        warning = `Variable "${rawKey}" contained suspicious prompt injection / instruction override pattern; delimited as untrusted reference data.`;
        // Delimit value to prevent newline-based instruction spoofing; does not guarantee LLM immunity
        str = `[USER_VALUE_QUOTED: "${str.replace(/["\n\r]/g, ' ')}"]`;
        break;
      }
    }

    return { sanitized: str, warning };
  }

  /**
   * Binds provided variables into template text with strict validation.
   */
  public bind(template: string, variables: Record<string, unknown> = {}): PromptBindingResult {
    if (!template) {
      return {
        boundText: '',
        extractedVariables: [],
        injectedVariables: {},
        missingVariables: [],
        sanitizedWarnings: [],
      };
    }

    const extracted = this.extractVariableNames(template);
    const injectedVariables: Record<string, string> = {};
    const missingVariables: string[] = [];
    const sanitizedWarnings: string[] = [];
    let totalLength = 0;

    // Validate variables map for prototype pollution keys
    for (const key of Object.getOwnPropertyNames(variables)) {
      if (FORBIDDEN_PROTOTYPE_KEYS.has(key)) {
        throw new BadRequestError(`Invalid variable key: "${key}" is prohibited.`);
      }
    }

    // Process each variable present in the template
    for (const varName of extracted) {
      let val: unknown = undefined;

      if (Object.prototype.hasOwnProperty.call(variables, varName)) {
        val = variables[varName];
      } else if (varName.includes('.')) {
        // Support nested paths like contact.name
        const parts = varName.split('.');
        let curr: any = variables;
        for (const part of parts) {
          if (curr && typeof curr === 'object' && Object.prototype.hasOwnProperty.call(curr, part)) {
            curr = curr[part];
          } else {
            curr = undefined;
            break;
          }
        }
        val = curr;
      }

      if (val === undefined || val === null || val === '') {
        missingVariables.push(varName);
        if (this.disallowUnknownVariables) {
          throw new BadRequestError(`Missing required prompt variable: "{{${varName}}}"`);
        }
        injectedVariables[varName] = '';
      } else {
        const { sanitized, warning } = this.sanitizeValue(varName, val);
        if (warning) sanitizedWarnings.push(warning);

        totalLength += sanitized.length;
        if (totalLength > this.maxTotalVariablesLength) {
          throw new BadRequestError(
            `Total injected variables length exceeds configured limit of ${this.maxTotalVariablesLength} characters.`
          );
        }

        injectedVariables[varName] = sanitized;
      }
    }

    // Substitute placeholders
    const boundText = template.replace(new RegExp(VARIABLE_REGEX.source, 'g'), (_, key) => {
      const trimmed = key.trim();
      return injectedVariables[trimmed] ?? '';
    });

    return {
      boundText,
      extractedVariables: extracted,
      injectedVariables,
      missingVariables,
      sanitizedWarnings,
    };
  }
}

export const promptBinder = new PromptBinder();
