/**
 * Credit & Billing Module Types
 * Extends and complements src/services/billingService.ts
 */

import {
  BillingFilterParams,
  BillingHistoryParams,
  BillingOverview,
  DailyUsageItem,
  BillingUsage,
  DailyCostItem,
  BillingCosts,
  BillingProjections,
} from '@/services/billingService';

// Re-export existing billingService types for module-wide reuse
export type {
  BillingFilterParams,
  BillingHistoryParams,
  BillingOverview,
  DailyUsageItem,
  BillingUsage,
  DailyCostItem,
  BillingCosts,
  BillingProjections,
};

// ---------------------------------------------------------------------------
// 1. Credit Balance & Overview Models
// ---------------------------------------------------------------------------

export interface CreditBalanceSummary {
  availableBalanceInr: number;
  availableBalanceUsd: number;
  includedCreditsInr: number; // Phase 4: Allowance from active subscription
  purchasedCreditsInr: number; // Phase 4: Non-expiring / carry-forward top-up credits
  reservedCreditsInr: number;
  monthlyBurnRateInr: number;
  averageDailyBurnInr: number | null;
  estimatedRunwayDays: number | null;
  isLowBalance: boolean;
  lowBalanceThresholdInr: number;
  lastTopUpDate: string | null;
  lastTopUpAmountInr: number | null;
  currency: 'INR' | 'USD';
  billingCycleStart: string;
  billingCycleEnd: string;
  nextCreditExpiryDate?: string | null;
  expiringCreditsSoonInr?: number;
  purchasedCarryForwardPolicy?: string;
}

// ---------------------------------------------------------------------------
// 1b. Credit Lots & Expiry Tracking Models (Phase 4)
// ---------------------------------------------------------------------------

export type CreditLotType = 'included_subscription' | 'purchased_top_up' | 'promotional_grant';
export type CreditLotStatus = 'active' | 'depleted' | 'expired';

export interface CreditLot {
  id: string; // e.g. "LOT-2026-SUB-10"
  type: CreditLotType;
  description: string;
  initialCreditsInr: number;
  remainingCreditsInr: number;
  grantedAt: string; // ISO 8601
  expiresAt: string | null; // null for non-expiring/carry-forward
  status: CreditLotStatus;
  burnPriority: number; // 1 = burn expiring included credits first, 2 = burn purchased credits
  isExpiringThisCycle: boolean;
  expiryPolicyLabel: string;
}

export interface SpendVelocityDataPoint {
  date: string;
  spendInr: number;
  creditsRemainingInr: number | null;
  voiceCost: number;
  llmCost: number;
  messagingCost: number;
}

// ---------------------------------------------------------------------------
// 2. Multi-Channel Usage & Consumption Models
// ---------------------------------------------------------------------------

export type ConsumptionChannel = 'voice' | 'llm' | 'whatsapp' | 'email' | 'synthesis' | 'phone_number';

export interface ChannelUsageBreakdown {
  channel: ConsumptionChannel;
  displayName: string;
  totalCostInr: number;
  percentageOfTotal: number;
  unitsLabel: string;
  totalUnits: number;
  averageCostPerUnit: number;
  changeVsLastPeriodPercent: number;
  details: {
    label: string;
    value: string | number;
  }[];
}

export interface MultiChannelUsageResponse {
  dateRange: {
    from: string;
    to: string;
  };
  totalSpendInr: number;
  channels: ChannelUsageBreakdown[];
  dailyConsumption: {
    date: string;
    voiceMinutes: number;
    voiceCost: number;
    llmTokens: number;
    llmCost: number;
    whatsappMessages: number;
    whatsappCost: number;
    emailMessages?: number;
    emailCost?: number;
    synthesisSeconds: number;
    synthesisCost: number;
    totalCost: number;
  }[];
}

// ---------------------------------------------------------------------------
// 2b. Phase 5: Metered Usage Records & Rounding Boundary Models
// ---------------------------------------------------------------------------

export type MeteredServiceCategory =
  | 'voice'
  | 'llm'
  | 'whatsapp'
  | 'email'
  | 'synthesis'
  | 'phone_number';

export type UsageRecordStatus = 'settled' | 'pending' | 'disputed' | 'refunded';

export type RoundingBoundaryPolicy =
  | 'exact_paise'
  | 'ceiling_second'
  | 'ceiling_minute'
  | 'ceiling_paise'
  | 'configurable_draft_estimate';

export interface MeteredUsageRecord {
  id: string; // e.g. "USG-2026-VC-001"
  serviceCategory: MeteredServiceCategory;
  serviceName: string;
  timestamp: string; // ISO 8601
  rawQuantity: number;
  unit: string; // "seconds", "tokens", "messages", "emails", "characters", "numbers/month"
  displayQuantity: string; // e.g. "134 sec", "45,200 tokens", "1,200 msgs", "8,500 emails"
  providerReference: string; // e.g. "exotel-call-923812", "gemini-req-49102", "meta-waba-msg-19401", "sendgrid-msg-88231"
  providerName: string; // "Exotel Telephony", "Google Gemini Flash", "Meta Cloud WABA", "SendGrid Email"
  rateVersion: string; // "v2026.10-retail-std"
  unitRateInr: number; // e.g. 0.02 (per sec), 0.00004 (per token), 0.15 (per msg), 0.08 (per email)
  rawChargeInr: number; // unrounded raw charge
  estimatedChargeInr: number; // rounded charge at defined billing boundary (1 credit = ₹1)
  roundingPolicy: RoundingBoundaryPolicy;
  isEstimate: boolean;
  status: UsageRecordStatus;
  campaignId?: string;
  campaignName?: string;
  campaignProgress?: {
    completed: number;
    targeted: number;
    pct: number;
    remaining: number;
    estimatedRemainingChargeInr: number;
    isLive: boolean;
    campaignStatus?: string;
  };
}

export interface MeteredUsageFilterParams {
  category?: MeteredServiceCategory | 'all';
  status?: UsageRecordStatus | 'all';
  search?: string;
  dateRange?: '7d' | '30d' | 'mtd' | 'all';
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedMeteredUsageResponse {
  items: MeteredUsageRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: {
    totalQuantity: number;
    totalRawChargeInr: number;
    totalEstimatedChargeInr: number;
    roundingDiscrepancyInr: number;
    roundingPolicyApplied: RoundingBoundaryPolicy;
    isEstimate: boolean;
    /** Channel settled charges (credits) for Usage cards — always 2-dp ready. */
    byChannelCredits?: {
      voice: number;
      email: number;
      whatsapp: number;
    };
  };
}

// ---------------------------------------------------------------------------
// 3. Transactions & Ledger Models
// ---------------------------------------------------------------------------

export type TransactionType =
  | 'top_up'
  | 'auto_recharge'
  | 'credit_grant'
  | 'usage_debit'
  | 'voice_deduction'
  | 'llm_deduction'
  | 'whatsapp_deduction'
  | 'email_deduction'
  | 'synthesis_deduction'
  | 'expiry'
  | 'refund'
  | 'credit_adjustment';

export type TransactionStatus = 'completed' | 'pending' | 'failed';

export interface CreditTransaction {
  id: string; // e.g. "TXN-2026-10492"
  timestamp: string; // ISO String
  type: TransactionType;
  channel?: ConsumptionChannel;
  description: string;
  referenceId?: string; // e.g. Campaign SID, Invoice ID
  amountInr: number; // Positive for credits added, negative for deductions
  balanceAfterInr: number;
  status: TransactionStatus;
  paymentMethod?: string; // e.g. "HDFC Corp Card •••• 4242"
  actor: string; // e.g. "System Auto-Recharge", "Admin User"
  campaignProgress?: {
    completed: number;
    targeted: number;
    pct: number;
    remaining: number;
    estimatedRemainingChargeInr: number;
    isLive: boolean;
    campaignStatus?: string;
  };
}

export interface TransactionFilterParams extends BillingHistoryParams {
  type?: TransactionType | 'all';
  status?: TransactionStatus | 'all';
  search?: string;
  sortBy?: keyof CreditTransaction;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedTransactionsResponse {
  items: CreditTransaction[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SimulateTopUpResult {
  success: boolean;
  newBalance: number;
  transaction?: CreditTransaction;
  errorMessage?: string;
}

// ---------------------------------------------------------------------------
// 4. Invoices & Statements Models
// ---------------------------------------------------------------------------

export type StatementStatus = 'paid' | 'due' | 'processing';

export interface InvoiceLineItem {
  id: string; // e.g. "ITEM-2026-10-VOICE"
  description: string;
  serviceCategory: 'voice' | 'llm' | 'whatsapp' | 'synthesis' | 'platform_fee' | 'adjustment';
  quantity: number;
  unit: string; // e.g., "Minutes", "Seconds", "Tokens", "Messages"
  billableSeconds?: number;
  unitPriceMinor?: number; // Integer minor currency units (e.g., Paise or USD Cents)
  unitPriceInr: number;
  currency: 'INR' | 'USD';
  subtotalInr: number;
  discountInr?: number;
  taxRatePercent?: number; // e.g. 18 for 18% GST
  taxAmountInr?: number;
  totalInr: number;
  referenceId?: string; // e.g. Campaign SID, Ledger Batch ID
  auditMetadata?: {
    sourcePeriodFrom?: string;
    sourcePeriodTo?: string;
    rateVersionApplied?: string;
    isSimulatedLineItem?: boolean;
    notes?: string;
  };
}

export interface BillingStatementItem {
  id: string; // e.g. "INV-2026-10"
  periodLabel: string; // e.g. "01 Oct 2026 – 31 Oct 2026"
  periodStart: string;
  periodEnd: string;
  issueDate: string;
  dueDate: string;
  subtotalInr: number;
  gstAmountInr: number;
  totalInr: number;
  status: StatementStatus;
  paymentMethodUsed: string;
  pdfDownloadUrl?: string;
  lineItems?: InvoiceLineItem[];
}

export interface PaymentMethodDetails {
  id: string;
  brand: 'visa' | 'mastercard' | 'amex' | 'upi';
  last4: string;
  expiryMonth: number;
  expiryYear: number;
  holderName: string;
  isDefault: boolean;
  bankName?: string;
}

// ---------------------------------------------------------------------------
// 5. Rate Card & Provider Allocation Models (Wholesale vs Retail Pricing)
// ---------------------------------------------------------------------------

export interface RateCardPricingStructure {
  // Retail (Customer Facing)
  customerRetailRateInr: number;
  customerRetailRateUsd: number;
  customerBillingUnit: string; // e.g. "Per Minute", "Per Second", "Per 1K Tokens"

  // Wholesale (Provider Facing - Internal only)
  providerWholesaleCostInr?: number; // Explicitly marked as mock/unverified or pending provider contract
  providerWholesaleCostUsd?: number;
  providerBillingUnit?: string;      // e.g. "Per Second", "Per 60-Second Pulse"

  currency: 'INR' | 'USD';
  effectiveFrom: string; // ISO 8601 Date
  rateVersion: string;   // e.g. "v2026.10-retail-std"
  marginMetadata?: {
    grossMarginPercentage?: number; // (Retail - Wholesale) / Retail * 100
    markupPercentage?: number;      // (Retail - Wholesale) / Wholesale * 100
    marginType?: 'fixed' | 'percentage';
    notes?: string;
  };
}

export interface RateCardTier {
  id: string;
  category:
    | 'Voice Telephony'
    | 'LLM Intelligence'
    | 'WhatsApp Messaging'
    | 'Email Campaigns'
    | 'Speech Synthesis'
    | 'Phone Numbers & DIDs'
    | string;
  serviceName: string;
  provider: string;
  unit: string;
  rateInr: number;
  rateUsd: number;
  description: string;
  minimumCommitment?: string;
  isCustomRate?: boolean;
  pricingStructure?: RateCardPricingStructure;
  rateVersion?: string;
  effectiveDate?: string;
  isConfigurableDraft?: boolean;
  roundingPolicy?: string;
}

export type VoiceProviderId = 'converiqo_native' | 'twilio' | 'exotel' | '';
export type LlmRoutingModeId = 'hybrid_latency_optimized' | 'gemini_primary' | 'openai_fallback' | '';
export type SpeechSynthesisEngineId = 'gemini_multimodal' | 'google_cloud_tts' | 'elevenlabs' | '';
export type WhatsappApiTierId = 'meta_cloud_direct' | 'enterprise_on_prem' | '';

export interface ProviderAllocationConfig {
  voiceProvider: VoiceProviderId;
  llmRoutingMode: LlmRoutingModeId;
  speechSynthesisEngine: SpeechSynthesisEngineId;
  whatsappApiTier: WhatsappApiTierId;
  autoFailoverEnabled: boolean;
}

// ---------------------------------------------------------------------------
// 6. Billing Settings Models
// ---------------------------------------------------------------------------

export interface BillingSettingsConfig {
  autoRechargeEnabled: boolean;
  lowBalanceThresholdInr: number;
  autoRechargeAmountInr: number;
  paymentMethodId: string;
  alertEmails: string[];
  sendDailySummary: boolean;
  sendLowBalanceAlerts: boolean;
  billingCompanyName: string;
  gstinNumber: string;
  billingAddress: string;
  city: string;
  state: string;
  pincode: string;
  preferredCurrency: 'INR' | 'USD';
}

// ---------------------------------------------------------------------------
// 7. Per-Second Voice Billing Contracts (Phase 3A)
// ---------------------------------------------------------------------------

export type VoiceCallStatus = 'completed' | 'failed' | 'cancelled' | 'in_progress';

export type VoiceRoundingPolicy =
  | 'exact_second'
  | 'ceiling_second'
  | 'ceiling_60_second'
  | 'pending_policy_decision';

export type VoiceMinimumChargePolicy =
  | 'none'
  | 'minimum_1_second'
  | 'minimum_30_second'
  | 'minimum_60_second'
  | 'pending_policy_decision';

export interface VoiceUsageCalculationBreakdown {
  rawDurationSeconds: number;
  billableSeconds: number;
  retailRatePerSecondMinor: number; // In minor units (e.g. Paise: 1 INR = 100 Paise)
  wholesaleRatePerSecondMinor?: number; // In minor units (e.g. Paise)
  roundingPolicyApplied: VoiceRoundingPolicy;
  minimumChargePolicyApplied: VoiceMinimumChargePolicy;
  wholesaleCostMinor?: number; // Total wholesale cost in minor currency units
  retailChargeMinor: number;   // Total retail customer charge in minor currency units
  wholesaleCostInr?: number;
  retailChargeInr: number;
  isPendingBusinessDecision: boolean;
  policyNotes?: string;
}

export interface VoiceCallUsageRecord {
  callId: string;
  providerCallId?: string;
  idempotencyKey: string;
  startedAt: string; // ISO 8601
  endedAt?: string;  // ISO 8601
  status: VoiceCallStatus;
  providerId: 'converiqo_native' | 'twilio' | 'exotel' | string;
  agentId?: string;
  campaignId?: string;
  billableSeconds: number;
  currency: 'INR' | 'USD';
  rateVersion: string;
  wholesaleCostMinor?: number; // Integer minor currency units (e.g., Paise)
  retailChargeMinor: number;   // Integer minor currency units (e.g., Paise)
  wholesaleCostInr?: number;
  retailChargeInr: number;
  roundingPolicy: VoiceRoundingPolicy;
  minimumChargePolicy: VoiceMinimumChargePolicy;
  calculationBreakdown: VoiceUsageCalculationBreakdown;
  isSimulatedDemo?: boolean;
}

// ---------------------------------------------------------------------------
// 8. Plans & Feature Entitlements Models (Phase 2)
// ---------------------------------------------------------------------------

export type PlanTierId = 'free' | 'monthly' | 'half_yearly' | 'yearly';
export type PlanBillingCycle = 'free' | 'monthly' | 'half_yearly' | 'yearly';

export interface CreditGrantPolicy {
  grantFrequency: 'monthly' | 'per_cycle' | 'one_time';
  includedCreditsInr: number; // 1 credit = ₹1 of service value
  rolloverPolicy: 'expires_at_cycle_end' | 'carry_forward_capped' | 'non_expiring';
  expiryPeriodDays: number | null; // e.g. 30 days for monthly/free, 180 for half-yearly, 365 for yearly
  isDraftPlaceholder: boolean;
  notes: string;
}

export interface PlanQuantitativeLimits {
  concurrentVoiceChannels: number;
  voiceAgentsLimit: number | 'Unlimited';
  includedVoiceMinutesApprox: number;
  whatsappMessageTier: string;
  apiRateLimitRps: number;
  dataRetentionMonths: number;
}

export interface PlanFeatureEntitlement {
  featureKey: string;
  category: 'Voice Telephony' | 'LLM & AI Reasoning' | 'Omnichannel Messaging' | 'Platform & Infrastructure' | 'Support & SLA';
  displayName: string;
  included: boolean;
  limitLabel?: string;
  tooltip?: string;
}

export interface SubscriptionPlan {
  id: PlanTierId;
  name: string;
  badge?: string;
  tagline: string;
  billingCycle: PlanBillingCycle;
  billingCycleMonths: number; // 0 for free, 1 for monthly, 6 for half-yearly, 12 for yearly
  priceInr: number;
  effectiveMonthlyPriceInr: number;
  savingsPercentage?: number;
  creditGrantPolicy: CreditGrantPolicy;
  quantitativeLimits: PlanQuantitativeLimits;
  entitlements: PlanFeatureEntitlement[];
  isCurrentPlan?: boolean;
  isPopular?: boolean;
  isDraftPlaceholder: boolean;
  draftPricingDisclaimer: string;
}

export interface SimulatedPlanChangeRequest {
  targetPlanId: PlanTierId;
  effectiveImmediately?: boolean;
  paymentMethodId?: string;
}

export interface SimulatedPlanChangeResult {
  success: boolean;
  previousPlanId: PlanTierId;
  newPlanId: PlanTierId;
  effectiveDate: string;
  message: string;
  proratedCreditAdjustmentInr: number;
  isSimulated: boolean;
  errorMessage?: string;
}

// ---------------------------------------------------------------------------
// 9. Subscription Lifecycle & Management Models (Phase 3)
// ---------------------------------------------------------------------------

export type SubscriptionStatus = 'active' | 'cancelled' | 'past_due' | 'trialing' | 'paused';

export interface SubscriptionIncludedCreditPolicy {
  allowanceInr: number;
  grantFrequency: 'monthly' | 'per_cycle' | 'one_time';
  expiryRule: string;
  isConfigurableDraft: boolean;
  draftNotes: string;
}

export interface UserSubscription {
  subscriptionId: string;
  planId: PlanTierId;
  planName: string;
  status: SubscriptionStatus;
  billingCycle: PlanBillingCycle;
  currentPeriodStart: string; // ISO 8601
  currentPeriodEnd: string;   // ISO 8601
  nextRenewalDate: string;    // ISO 8601
  autoRenew: boolean;
  cancelAtPeriodEnd: boolean;
  cancelledAt?: string;
  monthlyAllowanceInr: number;
  priceInr: number;
  includedCreditsPolicy: SubscriptionIncludedCreditPolicy;
  unresolvedRuleNotes: string;
  paymentMethodLast4?: string;
  paymentMethodBrand?: string;
  isSimulated: boolean;
}

export interface SimulateCancelSubscriptionRequest {
  immediateCancellation?: boolean;
  cancellationReason?: string;
  feedbackNotes?: string;
}

export interface SimulateCancelSubscriptionResult {
  success: boolean;
  subscription: UserSubscription;
  message: string;
  isSimulated: boolean;
  errorMessage?: string;
}

export interface SimulateReactivateSubscriptionResult {
  success: boolean;
  subscription: UserSubscription;
  message: string;
  isSimulated: boolean;
  errorMessage?: string;
}

export interface SimulateToggleAutoRenewResult {
  success: boolean;
  autoRenew: boolean;
  subscription: UserSubscription;
  message: string;
  isSimulated: boolean;
}

// Tab navigation identifiers
export type CreditBillingTabId =
  | 'overview'
  | 'plans'
  | 'usage'
  | 'transactions'
  | 'statements'
  | 'rates'
  | 'settings';

// ---------------------------------------------------------------------------
// 10. Customer Billing Statements & Wallet Reconciliation (Phase 6)
// ---------------------------------------------------------------------------

export type WalletStatementStatus = 'active' | 'closed' | 'reconciled';

export interface WalletStatementUsageDebits {
  voiceInr: number;
  llmInr: number;
  whatsappInr: number;
  emailInr: number;
  synthesisInr: number;
  phoneNumberInr: number;
  totalUsageDebitsInr: number;
}

export interface WalletStatementInflows {
  includedGrantsInr: number;          // Subscription included allowance & promo vouchers
  purchasedTopUpsInr: number;         // Prepaid top-ups funded via card/UPI
  refundsInr: number;                 // Refunds or carrier reversals credited back to wallet
  authorizedAdjustmentsInr: number;   // Manual or system credit adjustments
  totalInflowsInr: number;
}

export interface WalletStatementOutflows {
  usageDebits: WalletStatementUsageDebits;
  expiriesInr: number;                // Lot expiries at cycle boundary (non-cash removal)
  reversalsInr: number;               // Disputed or clawback debit adjustments
  totalOutflowsInr: number;
}

export interface WalletStatementPaymentRef {
  id: string;                         // e.g. "INV-AUTO-1044", "PAY-RZP-9921", "PAY-SUB-20261001"
  date: string;
  type: 'subscription_fee' | 'top_up_purchase' | 'auto_recharge';
  description: string;
  cashAmountInr: number;              // Real money paid
  taxGstInr: number;                  // Tax component
  paymentMethod: string;
  associatedCreditsGrantedInr: number;
  note: string;                       // Clarifies that usage draws down credits and is not a second cash charge
}

export interface WalletStatementSubscriptionInfo {
  subscriptionId: string;
  planName: string;
  billingCycle: PlanBillingCycle;
  planPriceInr: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  renewalDate: string;
  includedMonthlyCreditsInr: number;
  cashInvoiceRef: string;             // e.g. "INV-2026-10"
}

export interface WalletStatement {
  id: string;                         // e.g. "STMT-2026-10"
  statementNumber: string;            // "STMT-2026-10"
  accountReference: string;           // "ACC-CONVERIQO-8821"
  accountName: string;                // "Acme Enterprise Corp"
  statementPeriod: {
    start: string;                    // ISO 8601
    end: string;
    label: string;                    // e.g. "01 Oct 2026 – 31 Oct 2026"
  };
  generatedAt: string;
  status: WalletStatementStatus;

  // Credit Ledger Balances
  openingCreditBalanceInr: number;
  closingCreditBalanceInr: number;

  // Inflows & Outflows
  inflows: WalletStatementInflows;
  outflows: WalletStatementOutflows;

  // Mathematical Reconciliation Check
  isReconciled: boolean;
  reconciliationDiscrepancyInr: number; // Must be 0.00

  // Subscription Context & Linked Cash Payments
  subscriptionInfo?: WalletStatementSubscriptionInfo;
  linkedCashPayments: WalletStatementPaymentRef[];

  // Statistics
  lineItemsCount: number;

  // Safeguard notices
  isMockDocument: boolean;
  disclaimer: string;
}

export interface WalletStatementFilterParams {
  status?: WalletStatementStatus | 'all';
  search?: string;
  dateRange?: 'current' | 'previous' | 'all';
  sortBy?: 'period' | 'statementNumber' | 'status' | 'closingBalance';
  sortOrder?: 'asc' | 'desc';
}

export interface StatementReconciliationResult {
  isReconciled: boolean;
  discrepancyInr: number;
  formula: string;
  expectedClosingBalanceInr: number;
  actualClosingBalanceInr: number;
}



