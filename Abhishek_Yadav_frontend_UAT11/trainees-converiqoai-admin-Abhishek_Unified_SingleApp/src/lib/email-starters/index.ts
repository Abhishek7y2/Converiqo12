export type EmailStarterBrand = {
  brandName: string;
  logoUrl: string;
  headerColor: string;
  supportEmail?: string;
  footerText?: string;
};

export type EmailStarter = {
  id: string;
  label: string;
  description: string;
  subject: string;
  preheader: string;
  build: (brand: EmailStarterBrand) => string;
};

const escapeAttr = (s: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function wrapDocument(
  brand: EmailStarterBrand,
  preheader: string,
  inner: string
): string {
  const color = brand.headerColor || '#465fff';
  const logo = escapeAttr(brand.logoUrl || '/images/logo/converiqossss-logo.png');
  const name = escapeAttr(brand.brandName || 'ORBIT');
  const footer = escapeAttr(brand.footerText || 'Conversations Re-imagined.');
  const support = escapeAttr(brand.supportEmail || 'support@converiqo.ai');
  const pre = escapeAttr(preheader);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${name}</title>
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
              <img src="${logo}" alt="${name}" height="36" style="display:block;height:36px;max-width:180px;border:0;" />
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px;">
              ${inner}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.5;">
              ${footer}<br />
              Questions? Contact <a href="mailto:${support}">${support}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const EMAIL_STARTERS: EmailStarter[] = [
  {
    id: 'welcome',
    label: 'Welcome',
    description: 'Onboarding welcome for new sign-ups',
    subject: 'Welcome aboard, {{name}}!',
    preheader: 'We’re glad you’re here — here’s how to get started.',
    build: (brand) =>
      wrapDocument(
        brand,
        'We’re glad you’re here — here’s how to get started.',
        `<h1 style="margin:0 0 12px;font-size:24px;color:#111827;">Welcome, {{name}}!</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Thanks for joining ${escapeAttr(brand.brandName || 'us')}. We’re excited to help {{company}} move faster.</p>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;">Click below to explore your next steps.</p>
<p style="margin:0;"><a class="btn" href="{{link}}">Get started</a></p>`
      ),
  },
  {
    id: 'announcement',
    label: 'Announcement',
    description: 'Product or feature announcement',
    subject: 'What’s new — for {{company}}',
    preheader: 'A quick update we think you’ll find useful.',
    build: (brand) =>
      wrapDocument(
        brand,
        'A quick update we think you’ll find useful.',
        `<h1 style="margin:0 0 12px;font-size:24px;color:#111827;">Something new for you</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hi {{name}},</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">We’ve shipped improvements designed for teams like {{company}}. Take a look and tell us what you think.</p>
<p style="margin:0;"><a class="btn" href="{{link}}">See what’s new</a></p>`
      ),
  },
  {
    id: 'promo',
    label: 'Promo',
    description: 'Limited-time offer or campaign CTA',
    subject: '{{name}}, a special offer for {{company}}',
    preheader: 'Limited-time offer — don’t miss out.',
    build: (brand) =>
      wrapDocument(
        brand,
        'Limited-time offer — don’t miss out.',
        `<h1 style="margin:0 0 12px;font-size:24px;color:#111827;">An offer just for you</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hi {{name}},</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">For a limited time, unlock exclusive value for {{company}}. Tap the button to claim your offer.</p>
<p style="margin:0;"><a class="btn" href="{{link}}">Claim offer</a></p>`
      ),
  },
  {
    id: 'followup',
    label: 'Follow-up',
    description: 'Post-demo or trial follow-up',
    subject: 'Following up, {{name}}',
    preheader: 'Quick check-in after our conversation.',
    build: (brand) =>
      wrapDocument(
        brand,
        'Quick check-in after our conversation.',
        `<h1 style="margin:0 0 12px;font-size:24px;color:#111827;">Great connecting with you</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hi {{name}},</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Thanks for your time with the {{company}} team. Here’s a link to continue the conversation or book a next step.</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Interest noted: {{interest}}</p>
<p style="margin:0;"><a class="btn" href="{{link}}">Continue</a></p>`
      ),
  },
];

export function getStarterById(id: string): EmailStarter | undefined {
  return EMAIL_STARTERS.find((s) => s.id === id);
}
