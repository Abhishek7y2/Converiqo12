// S3 Configuration for ORBIT logos and bot images
// All S3 bases come from environment variables — no hardcoded hosts
// Use static process.env.NEXT_PUBLIC_* access for Next.js browser inlining
import { getS3BaseUrl } from '@/config/urls';

function requirePublic(value: string | undefined, name: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) {
    throw new Error(
      `Missing required environment variable '${name}'. Set it in .env.local and restart Next.js.`
    );
  }
  return trimmed;
}

const S3_BASE_URL = getS3BaseUrl();
const S3_BUCKET_NAME = requirePublic(
  process.env.NEXT_PUBLIC_S3_BUCKET_NAME,
  'NEXT_PUBLIC_S3_BUCKET_NAME'
);
const S3_REGION = requirePublic(process.env.NEXT_PUBLIC_S3_REGION, 'NEXT_PUBLIC_S3_REGION');

export const S3_CONFIG = {
  BUCKET_NAME: S3_BUCKET_NAME,
  REGION: S3_REGION,
  LOGOS: {
    PRIMARY:
      process.env.NEXT_PUBLIC_S3_LOGO_PRIMARY_URL?.trim() ||
      `${S3_BASE_URL}/logos/Converiqo-logo.png`,
    ALTERNATIVE:
      process.env.NEXT_PUBLIC_S3_LOGO_ALTERNATIVE_URL?.trim() ||
      `${S3_BASE_URL}/logos/Converiqo-logo-alt.png`,
  },
  BOTS: {
    BOT1: process.env.NEXT_PUBLIC_S3_BOT1_URL?.trim() || `${S3_BASE_URL}/logos/bot1.png`,
    BOT2: process.env.NEXT_PUBLIC_S3_BOT2_URL?.trim() || `${S3_BASE_URL}/logos/bot2.png`,
    BOT3: process.env.NEXT_PUBLIC_S3_BOT3_URL?.trim() || `${S3_BASE_URL}/logos/bot3.png`,
    BOT4: process.env.NEXT_PUBLIC_S3_BOT4_URL?.trim() || `${S3_BASE_URL}/logos/bot4.png`,
  },
};

export const getLogoUrl = (type: 'primary' | 'alternative' = 'primary') => {
  return type === 'primary' ? S3_CONFIG.LOGOS.PRIMARY : S3_CONFIG.LOGOS.ALTERNATIVE;
};

export const getBotUrl = (botNumber: 1 | 2 | 3 | 4) => {
  return S3_CONFIG.BOTS[`BOT${botNumber}` as keyof typeof S3_CONFIG.BOTS];
};
