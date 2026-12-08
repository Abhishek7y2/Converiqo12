import { isGenericEmailDomain } from './lead.normalization';

export interface ScoringResult {
  score: number;
  breakdown: Record<string, number>;
  scoringVersion: string;
}

/**
 * Deterministic, transparent lead scoring algorithm (0 to 100).
 * Rule-based, 100% explainable, zero-hallucination.
 */
export function calculateLeadScore(params: {
  phone?: string | null;
  email?: string | null;
  companyName?: string | null;
  source?: string | null;
}): ScoringResult {
  const breakdown: Record<string, number> = {
    base: 30,
  };

  let total = 30;

  // 1. Phone completeness factor
  if (params.phone && params.phone.length >= 10) {
    breakdown['phone_provided'] = 15;
    total += 15;
  }

  // 2. Email quality factor: corporate domain vs generic webmail
  if (params.email) {
    if (!isGenericEmailDomain(params.email)) {
      breakdown['corporate_work_email'] = 20;
      total += 20;
    } else {
      breakdown['generic_webmail'] = 5;
      total += 5;
    }
  }

  // 3. Company identity completeness factor
  if (params.companyName && params.companyName.trim().length > 1) {
    breakdown['company_name_provided'] = 15;
    total += 15;
  }

  // 4. Inbound Source attribution weight
  const sourceLower = (params.source || '').toLowerCase();
  if (sourceLower.includes('website') || sourceLower.includes('direct') || sourceLower.includes('referral')) {
    breakdown['high_intent_source'] = 20;
    total += 20;
  } else if (sourceLower.includes('google') || sourceLower.includes('meta') || sourceLower.includes('ad')) {
    breakdown['paid_campaign_source'] = 15;
    total += 15;
  } else {
    breakdown['general_source'] = 5;
    total += 5;
  }

  // Clamp strictly between 0 and 100
  const finalScore = Math.max(0, Math.min(100, total));

  return {
    score: finalScore,
    breakdown,
    scoringVersion: '1.0.0-deterministic',
  };
}
