import { EMAIL_STARTERS } from '@/lib/email-starters';
import { SAFE_PREVIEW_LINK_URL } from '@/utils/sanitizeEmailHtml';

export type VisualLayoutId = 'welcome' | 'announcement' | 'promo' | 'followup';

export type VisualBuilderConfig = {
  layout_id: VisualLayoutId;
  logo_url: string;
  header_color: string;
  headline: string;
  body_html: string;
  cta_label: string;
  cta_url: string;
  footer_text: string;
  support_email: string;
  brand_name?: string;
  /** Optional social profile URLs — icons render in footer only when set */
  social_linkedin?: string;
  social_twitter?: string;
  social_facebook?: string;
  social_instagram?: string;
  social_youtube?: string;
  source: 'visual' | 'advanced';
};

/** PNG icons hosted for email-client compatibility (table + img pattern). */
const SOCIAL_ICON_CDN =
  'https://cdn-images.mailchimp.com/icons/social-block-v2';

export const SOCIAL_NETWORKS = [
  {
    key: 'social_linkedin' as const,
    label: 'LinkedIn',
    placeholder: 'https://linkedin.com/company/…',
    icon: `${SOCIAL_ICON_CDN}/color-linkedin-48.png`,
    alt: 'LinkedIn',
  },
  {
    key: 'social_twitter' as const,
    label: 'X (Twitter)',
    placeholder: 'https://x.com/…',
    icon: `${SOCIAL_ICON_CDN}/color-twitter-48.png`,
    alt: 'X',
  },
  {
    key: 'social_facebook' as const,
    label: 'Facebook',
    placeholder: 'https://facebook.com/…',
    icon: `${SOCIAL_ICON_CDN}/color-facebook-48.png`,
    alt: 'Facebook',
  },
  {
    key: 'social_instagram' as const,
    label: 'Instagram',
    placeholder: 'https://instagram.com/…',
    icon: `${SOCIAL_ICON_CDN}/color-instagram-48.png`,
    alt: 'Instagram',
  },
  {
    key: 'social_youtube' as const,
    label: 'YouTube',
    placeholder: 'https://youtube.com/@…',
    icon: `${SOCIAL_ICON_CDN}/color-youtube-48.png`,
    alt: 'YouTube',
  },
];

function normalizeHttpUrl(raw: string): string {
  const u = (raw || '').trim();
  if (!u) return '';
  const lower = u.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return '';
  }
  if (/^\{\{.*\}\}$/.test(u)) {
    return u;
  }
  if (!/^https?:\/\//i.test(u)) {
    return `https://${u.replace(/^\/+/, '')}`;
  }
  return u;
}

function buildSocialIconsRow(config: VisualBuilderConfig): string {
  const cells: string[] = [];
  for (const net of SOCIAL_NETWORKS) {
    const href = normalizeHttpUrl(config[net.key] || '');
    if (!href) continue;
    cells.push(
      `<td style="padding:0 6px;">
        <a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
          <img src="${escapeAttr(net.icon)}" width="32" height="32" alt="${escapeAttr(net.alt)}" style="display:block;border:0;width:32px;height:32px;" />
        </a>
      </td>`
    );
  }
  if (!cells.length) return '';
  return `
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:16px auto 0;">
                <tr>
                  ${cells.join('\n                  ')}
                </tr>
              </table>`;
}

export type VisualBuilderDefaults = {
  brandName: string;
  logoUrl: string;
  headerColor: string;
  supportEmail: string;
  footerText: string;
};

const escapeAttr = (s: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const escapeText = (s: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export const DEFAULT_PUBLIC_EMAIL_LOGO_URL =
  'https://stgadmin.converiqo.tech/images/logo/converiqossss-logo.png';

/** Make logo/asset URLs absolute for email clients. */
export function absoluteAssetUrl(url: string): string {
  const u = (url || '').trim();
  if (!u) return DEFAULT_PUBLIC_EMAIL_LOGO_URL;
  if (/^https?:\/\//i.test(u) || u.startsWith('data:')) return u;
  if (u.startsWith('/')) return `https://stgadmin.converiqo.tech${u}`;
  return `https://stgadmin.converiqo.tech/${u}`;
}

const LAYOUT_DEFAULTS: Record<
  VisualLayoutId,
  { headline: string; body_html: string; cta_label: string; subject: string; preheader: string }
> = {
  welcome: {
    subject: 'Welcome aboard, {{name}}!',
    preheader: "We're glad you're here — here's how to get started.",
    headline: 'Welcome, {{name}}!',
    body_html:
      '<p>Thanks for joining us. We\'re excited to help {{company}} move faster.</p><p>Click below to explore your next steps.</p>',
    cta_label: 'Get started',
  },
  announcement: {
    subject: "What's new — for {{company}}",
    preheader: "A quick update we think you'll find useful.",
    headline: 'Something new for you',
    body_html:
      '<p>Hi {{name}},</p><p>We\'ve shipped improvements designed for teams like {{company}}. Take a look and tell us what you think.</p>',
    cta_label: "See what's new",
  },
  promo: {
    subject: '{{name}}, a special offer for {{company}}',
    preheader: "Limited-time offer — don't miss out.",
    headline: 'An offer just for you',
    body_html:
      '<p>Hi {{name}},</p><p>For a limited time, unlock exclusive value for {{company}}. Tap the button to claim your offer.</p>',
    cta_label: 'Claim offer',
  },
  followup: {
    subject: 'Following up, {{name}}',
    preheader: 'Quick check-in after our conversation.',
    headline: 'Great connecting with you',
    body_html:
      '<p>Hi {{name}},</p><p>Thanks for your time with the {{company}} team. Here\'s a link to continue the conversation or book a next step.</p><p>Interest noted: {{interest}}</p>',
    cta_label: 'Continue',
  },
};

export function defaultBuilderConfig(
  defaults: VisualBuilderDefaults,
  layoutId: VisualLayoutId = 'welcome'
): VisualBuilderConfig {
  const layout = LAYOUT_DEFAULTS[layoutId];
  return {
    layout_id: layoutId,
    logo_url: defaults.logoUrl,
    header_color: defaults.headerColor || '#465fff',
    headline: layout.headline,
    body_html: layout.body_html,
    cta_label: layout.cta_label,
    cta_url: '{{link}}',
    footer_text: defaults.footerText,
    support_email: defaults.supportEmail,
    brand_name: defaults.brandName,
    social_linkedin: '',
    social_twitter: '',
    social_facebook: '',
    social_instagram: '',
    social_youtube: '',
    source: 'visual',
  };
}

export function layoutMeta(layoutId: VisualLayoutId) {
  const starter = EMAIL_STARTERS.find((s) => s.id === layoutId);
  const layout = LAYOUT_DEFAULTS[layoutId];
  return {
    id: layoutId,
    label: starter?.label || layoutId,
    description: starter?.description || '',
    subject: layout.subject,
    preheader: layout.preheader,
  };
}

export function applyLayoutDefaults(
  config: VisualBuilderConfig,
  layoutId: VisualLayoutId
): VisualBuilderConfig {
  const layout = LAYOUT_DEFAULTS[layoutId];
  return {
    ...config,
    layout_id: layoutId,
    headline: layout.headline,
    body_html: layout.body_html,
    cta_label: layout.cta_label,
    cta_url: config.cta_url || '{{link}}',
    source: 'visual',
  };
}

/** Compile visual builder fields into professional table-based email HTML. */
export function compileVisualEmail(
  config: VisualBuilderConfig,
  opts?: { preheader?: string; forPreview?: boolean }
): string {
  const color = config.header_color || '#465fff';
  const logo = escapeAttr(
    absoluteAssetUrl(config.logo_url || DEFAULT_PUBLIC_EMAIL_LOGO_URL)
  );
  const brand = escapeAttr(config.brand_name || 'ORBIT');
  const footer = escapeText(config.footer_text || '');
  const support = escapeAttr(config.support_email || 'support@converiqo.ai');
  const pre = escapeText(opts?.preheader || '');
  const headline = escapeText(config.headline || '');
  // body_html is Quill fragment — already HTML; do not double-escape tags
  const bodyFragment = config.body_html || '<p></p>';
  const ctaLabel = escapeText(config.cta_label || 'Learn more');
  const rawCta = (config.cta_url || '{{link}}').trim();
  const isCtaVariable = /\{\{\s*[\w_.-]+\s*\}\}/i.test(rawCta);
  const ctaUrl = escapeAttr(opts?.forPreview && isCtaVariable ? SAFE_PREVIEW_LINK_URL : rawCta);
  const ctaTitle = isCtaVariable
    ? ` title="Preview link for variable: ${escapeAttr(rawCta)} (resolves dynamically at send time)" data-template-variable="${escapeAttr(rawCta)}"`
    : '';
  const socialRow = buildSocialIconsRow(config);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${brand}</title>
  <style type="text/css">
    body { margin: 0; padding: 0; background: #f4f6fb; font-family: Arial, Helvetica, sans-serif; color: #1f2937; }
    .preheader { display: none !important; visibility: hidden; opacity: 0; height: 0; width: 0; overflow: hidden; }
    .container { width: 100%; max-width: 600px; margin: 0 auto; }
    .btn { display: inline-block; padding: 12px 24px; background: ${color}; color: #ffffff !important; text-decoration: none; border-radius: 6px; font-weight: bold; }
    a { color: ${color}; }
  </style>
</head>
<body>
  <div class="preheader">${pre}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f6fb;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="background:${color};padding:20px 28px;text-align:left;">
              <img src="${logo}" alt="${brand}" height="36" style="display:block;height:36px;max-width:180px;border:0;" />
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px;">
              <h1 style="margin:0 0 12px;font-size:24px;color:#111827;">${headline}</h1>
              <div style="font-size:15px;line-height:1.6;color:#374151;">${bodyFragment}</div>
              <p style="margin:24px 0 0;">
                <a class="btn" href="${ctaUrl}" target="_blank" rel="noopener noreferrer"${ctaTitle}>${ctaLabel}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.5;text-align:center;">
              ${footer}<br />
              Questions? Contact <a href="mailto:${support}">${support}</a>
              ${socialRow}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
