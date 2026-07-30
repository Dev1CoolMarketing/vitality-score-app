import { TRADEMARK_NAME } from '@/lib/branding';

const LAST_AUTH_BRAND_METADATA_KEY = 'last_auth_brand';
const TSHOTS_AUTH_EMAIL_BRAND = 'tshots';
const VITALITY_AUTH_EMAIL_BRAND = 'vitality';

export type AuthEmailBrand = typeof TSHOTS_AUTH_EMAIL_BRAND | typeof VITALITY_AUTH_EMAIL_BRAND;

type HookUser = {
  email?: string;
  new_email?: string;
  user_metadata?: Record<string, unknown> | null;
};

type HookEmailData = {
  email_action_type?: string;
  redirect_to?: string;
  site_url?: string;
  token?: string;
  token_hash?: string;
  token_new?: string;
  token_hash_new?: string;
  old_email?: string;
  old_phone?: string;
  provider?: string;
  factor_type?: string;
};

export type SupabaseSendEmailHookPayload = {
  user: HookUser;
  email_data: HookEmailData;
};

export type SupabaseSendEmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type SendEmailHookOptions = {
  supabaseUrl: string;
  tshotsSiteUrl: string;
  vitalitySiteUrl: string;
  supportEmail: string;
};

type BrandConfig = {
  accentColor: string;
  footerCopy: string;
  homeUrl: string;
  logoUrl: string;
  name: string;
  privacyUrl: string;
  supportEmail: string;
  supportLabel: string;
  supportMailto: string;
  termsUrl: string;
};

type VerificationType =
  | 'signup'
  | 'invite'
  | 'magiclink'
  | 'recovery'
  | 'email_change_current'
  | 'email_change_new';

type LinkMessageConfig = {
  actionLabel: string;
  body: string;
  preview: string;
  subject: string;
  title: string;
};

function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

function normalizeBrand(value: unknown): AuthEmailBrand | null {
  if (typeof value !== 'string') {
    return null;
  }
  return value.trim().toLowerCase() === VITALITY_AUTH_EMAIL_BRAND
    ? VITALITY_AUTH_EMAIL_BRAND
    : value.trim().toLowerCase() === TSHOTS_AUTH_EMAIL_BRAND
      ? TSHOTS_AUTH_EMAIL_BRAND
      : null;
}

function readAuthEmailBrand(value?: string | null): string | null {
  if (!value?.trim()) {
    return null;
  }

  try {
    const parsed = new URL(value);
    return parsed.searchParams.get('brand');
  } catch {
    return null;
  }
}

export function resolveSupabaseAuthEmailBrand(
  payload: SupabaseSendEmailHookPayload,
): AuthEmailBrand {
  const redirectBrand = normalizeBrand(readAuthEmailBrand(payload.email_data.redirect_to));
  if (redirectBrand) {
    return redirectBrand;
  }

  const metadataBrand = normalizeBrand(
    payload.user.user_metadata?.[LAST_AUTH_BRAND_METADATA_KEY],
  );
  if (metadataBrand) {
    return metadataBrand;
  }

  return TSHOTS_AUTH_EMAIL_BRAND;
}

function buildBrandConfig(
  brand: AuthEmailBrand,
  options: SendEmailHookOptions,
): BrandConfig {
  const homeUrl =
    brand === VITALITY_AUTH_EMAIL_BRAND
      ? trimTrailingSlash(options.vitalitySiteUrl)
      : trimTrailingSlash(options.tshotsSiteUrl);
  const supportEmail = options.supportEmail;

  return {
    accentColor: brand === VITALITY_AUTH_EMAIL_BRAND ? '#3C6B3C' : '#0EA5E9',
    footerCopy:
      brand === VITALITY_AUTH_EMAIL_BRAND
        ? `You received this email because of activity connected to your ${TRADEMARK_NAME} account.`
        : 'You received this email because of activity on your T-Shots account.',
    homeUrl,
    logoUrl: `${homeUrl}/email-logo.png`,
    name: brand === VITALITY_AUTH_EMAIL_BRAND ? TRADEMARK_NAME : 'T-Shots',
    privacyUrl:
      brand === VITALITY_AUTH_EMAIL_BRAND
        ? `${homeUrl}/privacy`
        : `${homeUrl}/privacy-policy`,
    supportEmail,
    supportLabel:
      brand === VITALITY_AUTH_EMAIL_BRAND ? `${TRADEMARK_NAME} Support` : 'T-Shots Support',
    supportMailto: `mailto:${supportEmail}`,
    termsUrl:
      brand === VITALITY_AUTH_EMAIL_BRAND ? `${homeUrl}/terms` : `${homeUrl}/terms-of-use`,
  };
}

export function buildSupabaseVerificationUrl(params: {
  redirectTo?: string;
  supabaseUrl: string;
  tokenHash: string;
  verificationType: VerificationType;
}): string {
  const url = new URL('/auth/v1/verify', trimTrailingSlash(params.supabaseUrl));
  url.searchParams.set('token', params.tokenHash);
  url.searchParams.set('type', params.verificationType);
  if (params.redirectTo?.trim()) {
    url.searchParams.set('redirect_to', params.redirectTo);
  }
  return url.toString();
}

function buildLinkMessageConfig(
  actionType: string,
  brand: AuthEmailBrand,
): LinkMessageConfig {
  const brandName = brand === VITALITY_AUTH_EMAIL_BRAND ? TRADEMARK_NAME : 'T-Shots';
  switch (actionType) {
    case 'signup':
      return {
        actionLabel: 'Confirm your email',
        body: `Finish creating your ${brandName} account by confirming your email address.`,
        preview: `Confirm your ${brandName} account`,
        subject:
          brand === VITALITY_AUTH_EMAIL_BRAND
            ? `Confirm your ${TRADEMARK_NAME} account`
            : 'Confirm your T-Shots account',
        title: 'Confirm your email',
      };
    case 'invite':
      return {
        actionLabel: 'Accept invitation',
        body: `Use the secure link below to accept your invitation and continue into ${brandName}.`,
        preview: `Accept your ${brandName} invitation`,
        subject:
          brand === VITALITY_AUTH_EMAIL_BRAND
            ? `Your ${TRADEMARK_NAME} invitation`
            : 'Your T-Shots invitation',
        title: 'You are invited',
      };
    case 'magiclink':
      return {
        actionLabel: 'Sign in',
        body: `Use the secure sign-in link below to continue into ${brandName}.`,
        preview: `Your ${brandName} sign-in link`,
        subject:
          brand === VITALITY_AUTH_EMAIL_BRAND
            ? `Your ${TRADEMARK_NAME} sign-in link`
            : 'Your T-Shots sign-in link',
        title: 'Your sign-in link',
      };
    case 'recovery':
      return {
        actionLabel: 'Reset password',
        body: `We received a request to reset your ${brandName} password. Use the secure link below to choose a new one.`,
        preview: `Reset your ${brandName} password`,
        subject:
          brand === VITALITY_AUTH_EMAIL_BRAND
            ? `Reset your ${TRADEMARK_NAME} password`
            : 'Reset your T-Shots password',
        title: 'Reset your password',
      };
    case 'email_change_current':
      return {
        actionLabel: 'Approve email change',
        body: `We received a request to update the email on your ${brandName} account. Approve this change from your current email address.`,
        preview: `Approve your ${brandName} email change`,
        subject:
          brand === VITALITY_AUTH_EMAIL_BRAND
            ? `Approve your ${TRADEMARK_NAME} email change`
            : 'Approve your T-Shots email change',
        title: 'Approve this email change',
      };
    case 'email_change_new':
      return {
        actionLabel: 'Confirm new email',
        body: `Confirm your new email address to complete the update for your ${brandName} account.`,
        preview: `Confirm your new ${brandName} email`,
        subject:
          brand === VITALITY_AUTH_EMAIL_BRAND
            ? `Confirm your new ${TRADEMARK_NAME} email`
            : 'Confirm your new T-Shots email',
        title: 'Confirm your new email',
      };
    default:
      return {
        actionLabel: 'Continue',
        body: `Use the secure link below to continue with your ${brandName} account.`,
        preview: `Continue with ${brandName}`,
        subject: `Continue with ${brandName}`,
        title: 'Continue',
      };
  }
}

function renderLinkTemplate(params: {
  actionUrl: string;
  brandConfig: BrandConfig;
  config: LinkMessageConfig;
}): { html: string; text: string } {
  const { actionUrl, brandConfig, config } = params;
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(config.title)}</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f4f1e8;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f1e8;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px; background-color:#ffffff; border-radius:28px; overflow:hidden; font-family:Arial, sans-serif; color:#0f140e; border:1px solid rgba(15, 20, 14, 0.08);">
            <tr>
              <td style="background-color:#ede7d6; padding:22px 24px; text-align:center;">
                <img src="${escapeHtml(brandConfig.logoUrl)}" alt="${escapeHtml(brandConfig.name)} logo" width="72" height="72" style="display:block; margin:0 auto; background-color:transparent;" />
                <div style="margin-top:10px; font-size:12px; letter-spacing:4px; text-transform:uppercase; color:${brandConfig.accentColor}; font-weight:700;">${escapeHtml(brandConfig.name)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px; text-align:center;">
                <div style="font-size:24px; font-weight:700; color:${brandConfig.accentColor};">${escapeHtml(config.title)}</div>
                <div style="margin-top:10px; font-size:16px; color:#495646;">
                  ${escapeHtml(config.body)}
                </div>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:14px 32px 8px;">
                <a href="${escapeHtml(actionUrl)}" style="background-color:${brandConfig.accentColor}; color:#ffffff; text-decoration:none; padding:12px 28px; border-radius:999px; display:inline-block; font-weight:700; font-size:15px;">
                  ${escapeHtml(config.actionLabel)}
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 0; text-align:center; font-size:13px; color:#64715f;">
                If the button doesn't work, copy and paste this link into your browser:
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 0; text-align:center; font-size:12px; color:#0f140e; word-break:break-all;">
                ${escapeHtml(actionUrl)}
              </td>
            </tr>
            <tr>
              <td style="padding:22px 32px 10px; text-align:center; font-size:12px; color:#8a9388;">
                If you didn't request this, you can ignore this email.
              </td>
            </tr>
            <tr>
              <td style="padding:12px 32px 28px; text-align:center; font-size:11px; color:#8a9388; border-top:1px solid #ece6d8;">
                <strong style="color:#495646; font-weight:700; letter-spacing:0.18em;">${escapeHtml(brandConfig.name)}</strong><br/>
                <a href="${escapeHtml(brandConfig.privacyUrl)}" style="color:${brandConfig.accentColor}; text-decoration:none;">Privacy Policy</a>
                &nbsp;·&nbsp;
                <a href="${escapeHtml(brandConfig.termsUrl)}" style="color:${brandConfig.accentColor}; text-decoration:none;">Terms of Use</a>
                &nbsp;·&nbsp;
                <a href="${escapeHtml(brandConfig.supportMailto)}" style="color:${brandConfig.accentColor}; text-decoration:none;">${escapeHtml(brandConfig.supportEmail)}</a><br/>
                <span style="display:inline-block; margin-top:8px; color:#8a9388;">${escapeHtml(brandConfig.footerCopy)}</span>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  const text = [
    config.preview,
    '',
    config.body,
    '',
    actionUrl,
    '',
    `Support: ${brandConfig.supportEmail}`,
  ].join('\n');
  return { html, text };
}

function buildNotificationTemplate(params: {
  brandConfig: BrandConfig;
  body: string;
  subject: string;
  title: string;
}): { html: string; text: string } {
  const { brandConfig, body, subject, title } = params;
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f4f1e8;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f1e8;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px; background-color:#ffffff; border-radius:28px; overflow:hidden; font-family:Arial, sans-serif; color:#0f140e; border:1px solid rgba(15, 20, 14, 0.08);">
            <tr>
              <td style="background-color:#ede7d6; padding:22px 24px; text-align:center;">
                <img src="${escapeHtml(brandConfig.logoUrl)}" alt="${escapeHtml(brandConfig.name)} logo" width="72" height="72" style="display:block; margin:0 auto; background-color:transparent;" />
                <div style="margin-top:10px; font-size:12px; letter-spacing:4px; text-transform:uppercase; color:${brandConfig.accentColor}; font-weight:700;">${escapeHtml(brandConfig.name)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px; text-align:center;">
                <div style="font-size:24px; font-weight:700; color:${brandConfig.accentColor};">${escapeHtml(title)}</div>
                <div style="margin-top:10px; font-size:16px; color:#495646;">
                  ${escapeHtml(body)}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 28px; text-align:center; font-size:11px; color:#8a9388; border-top:1px solid #ece6d8;">
                <a href="${escapeHtml(brandConfig.supportMailto)}" style="color:${brandConfig.accentColor}; text-decoration:none;">${escapeHtml(brandConfig.supportEmail)}</a><br/>
                <span style="display:inline-block; margin-top:8px; color:#8a9388;">${escapeHtml(brandConfig.footerCopy)}</span>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  const text = [subject, '', body, '', `Support: ${brandConfig.supportEmail}`].join('\n');
  return { html, text };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildPrimaryLinkMessage(params: {
  payload: SupabaseSendEmailHookPayload;
  actionType: VerificationType;
  brand: AuthEmailBrand;
  brandConfig: BrandConfig;
  options: SendEmailHookOptions;
  to: string;
  tokenHash: string;
}): SupabaseSendEmailMessage {
  const config = buildLinkMessageConfig(params.actionType, params.brand);
  const actionUrl = buildSupabaseVerificationUrl({
    redirectTo: params.payload.email_data.redirect_to,
    supabaseUrl: params.options.supabaseUrl,
    tokenHash: params.tokenHash,
    verificationType: params.actionType,
  });
  const template = renderLinkTemplate({
    actionUrl,
    brandConfig: params.brandConfig,
    config,
  });
  return {
    to: params.to,
    subject: config.subject,
    html: template.html,
    text: template.text,
  };
}

function buildNotificationMessage(params: {
  actionType: string;
  brandConfig: BrandConfig;
  brand: AuthEmailBrand;
  payload: SupabaseSendEmailHookPayload;
  to: string;
}): SupabaseSendEmailMessage {
  const brandName =
    params.brand === VITALITY_AUTH_EMAIL_BRAND ? TRADEMARK_NAME : 'T-Shots';
  const notification = resolveNotificationCopy(params.actionType, brandName, params.payload);
  const template = buildNotificationTemplate({
    brandConfig: params.brandConfig,
    body: notification.body,
    subject: notification.subject,
    title: notification.title,
  });
  return {
    to: params.to,
    subject: notification.subject,
    html: template.html,
    text: template.text,
  };
}

function resolveNotificationCopy(
  actionType: string,
  brandName: string,
  payload: SupabaseSendEmailHookPayload,
): { body: string; subject: string; title: string } {
  switch (actionType) {
    case 'password_changed':
      return {
        body: `Your ${brandName} password was changed. If you did not make this change, contact support immediately.`,
        subject: `${brandName} password changed`,
        title: 'Password changed',
      };
    case 'email_changed':
      return {
        body: `The email address on your ${brandName} account was changed. Previous email: ${payload.email_data.old_email || 'unknown'}.`,
        subject: `${brandName} email changed`,
        title: 'Email changed',
      };
    case 'phone_changed':
      return {
        body: `The phone number on your ${brandName} account was changed. Previous phone: ${payload.email_data.old_phone || 'unknown'}.`,
        subject: `${brandName} phone changed`,
        title: 'Phone changed',
      };
    case 'sign_in_method_linked':
      return {
        body: `A new sign-in method was linked to your ${brandName} account${payload.email_data.provider ? ` (${payload.email_data.provider})` : ''}.`,
        subject: `${brandName} sign-in method linked`,
        title: 'Sign-in method linked',
      };
    case 'sign_in_method_removed':
      return {
        body: `A sign-in method was removed from your ${brandName} account${payload.email_data.provider ? ` (${payload.email_data.provider})` : ''}.`,
        subject: `${brandName} sign-in method removed`,
        title: 'Sign-in method removed',
      };
    case 'verification_method_added':
      return {
        body: `A verification method was added to your ${brandName} account${payload.email_data.factor_type ? ` (${payload.email_data.factor_type})` : ''}.`,
        subject: `${brandName} verification method added`,
        title: 'Verification method added',
      };
    case 'verification_method_removed':
      return {
        body: `A verification method was removed from your ${brandName} account${payload.email_data.factor_type ? ` (${payload.email_data.factor_type})` : ''}.`,
        subject: `${brandName} verification method removed`,
        title: 'Verification method removed',
      };
    default:
      return {
        body: `There was new security-related activity on your ${brandName} account.`,
        subject: `${brandName} account notice`,
        title: 'Account notice',
      };
  }
}

export function buildSupabaseSendEmailMessages(
  payload: SupabaseSendEmailHookPayload,
  options: SendEmailHookOptions,
): SupabaseSendEmailMessage[] {
  const brand = resolveSupabaseAuthEmailBrand(payload);
  const brandConfig = buildBrandConfig(brand, options);
  const actionType = (payload.email_data.email_action_type || '').trim().toLowerCase();
  const primaryEmail = payload.user.email?.trim();
  const newEmail = payload.user.new_email?.trim();

  if (actionType === 'email_change') {
    const jobs: SupabaseSendEmailMessage[] = [];
    if (primaryEmail && payload.email_data.token_hash_new?.trim()) {
      jobs.push(
        buildPrimaryLinkMessage({
          payload,
          actionType: 'email_change_current',
          brand,
          brandConfig,
          options,
          to: primaryEmail,
          tokenHash: payload.email_data.token_hash_new.trim(),
        }),
      );
    }
    const newEmailHash =
      payload.email_data.token_hash?.trim() ||
      payload.email_data.token_hash_new?.trim() ||
      '';
    if (newEmail && newEmailHash) {
      jobs.push(
        buildPrimaryLinkMessage({
          payload,
          actionType: 'email_change_new',
          brand,
          brandConfig,
          options,
          to: newEmail,
          tokenHash: newEmailHash,
        }),
      );
    }
    return jobs;
  }

  if (
    primaryEmail &&
    payload.email_data.token_hash?.trim() &&
    (actionType === 'signup' ||
      actionType === 'invite' ||
      actionType === 'magiclink' ||
      actionType === 'recovery')
  ) {
    return [
      buildPrimaryLinkMessage({
        payload,
        actionType,
        brand,
        brandConfig,
        options,
        to: primaryEmail,
        tokenHash: payload.email_data.token_hash.trim(),
      }),
    ];
  }

  if (!primaryEmail) {
    return [];
  }

  return [
    buildNotificationMessage({
      actionType,
      brandConfig,
      brand,
      payload,
      to: primaryEmail,
    }),
  ];
}
