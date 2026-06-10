import {
  LAST_AUTH_BRAND_METADATA_KEY,
  TSHOTS_AUTH_EMAIL_BRAND,
  VITALITY_AUTH_EMAIL_BRAND,
} from '@/lib/authEmailBrand';
import {
  buildSupabaseSendEmailMessages,
  buildSupabaseVerificationUrl,
  resolveSupabaseAuthEmailBrand,
  type SendEmailHookOptions,
  type SupabaseSendEmailHookPayload,
} from '@/lib/supabase/sendEmailHook';

const options: SendEmailHookOptions = {
  supabaseUrl: 'https://project-ref.supabase.co',
  tshotsSiteUrl: 'https://t-shots.com',
  vitalitySiteUrl: 'https://vitality-score.t-shots.com',
  supportEmail: 'team@drvigor.com',
};

function createPayload(
  overrides?: Partial<SupabaseSendEmailHookPayload>,
): SupabaseSendEmailHookPayload {
  return {
    user: {
      email: 'person@example.com',
      user_metadata: null,
      ...(overrides?.user ?? {}),
    },
    email_data: {
      email_action_type: 'signup',
      redirect_to: 'https://t-shots.com/verify',
      token: '123456',
      token_hash: 'otp-hash',
      token_new: '',
      token_hash_new: '',
      old_email: '',
      old_phone: '',
      provider: '',
      factor_type: '',
      ...(overrides?.email_data ?? {}),
    },
  };
}

describe('resolveSupabaseAuthEmailBrand', () => {
  it('prefers the redirect brand marker when present', () => {
    const payload = createPayload({
      user: {
        user_metadata: {
          [LAST_AUTH_BRAND_METADATA_KEY]: TSHOTS_AUTH_EMAIL_BRAND,
        },
      },
      email_data: {
        redirect_to: 'https://t-shots.com/verify?brand=vitality',
      },
    });

    expect(resolveSupabaseAuthEmailBrand(payload)).toBe(VITALITY_AUTH_EMAIL_BRAND);
  });

  it('falls back to last_auth_brand when redirect_to is missing', () => {
    const payload = createPayload({
      user: {
        user_metadata: {
          [LAST_AUTH_BRAND_METADATA_KEY]: VITALITY_AUTH_EMAIL_BRAND,
        },
      },
      email_data: {
        redirect_to: '',
      },
    });

    expect(resolveSupabaseAuthEmailBrand(payload)).toBe(VITALITY_AUTH_EMAIL_BRAND);
  });

  it('defaults to tshots when no valid brand marker exists', () => {
    const payload = createPayload({
      email_data: {
        redirect_to: 'https://t-shots.com/verify?brand=unknown',
      },
    });

    expect(resolveSupabaseAuthEmailBrand(payload)).toBe(TSHOTS_AUTH_EMAIL_BRAND);
  });
});

describe('buildSupabaseSendEmailMessages', () => {
  it('builds a vitality signup email when the redirect is branded', () => {
    const payload = createPayload({
      email_data: {
        redirect_to: 'https://t-shots.com/verify?brand=vitality',
      },
    });

    const [message] = buildSupabaseSendEmailMessages(payload, options);

    expect(message.to).toBe('person@example.com');
    expect(message.subject).toBe('Confirm your Vitality Score account');
    expect(message.text).toContain(
      buildSupabaseVerificationUrl({
        redirectTo: 'https://t-shots.com/verify?brand=vitality',
        supabaseUrl: options.supabaseUrl,
        tokenHash: 'otp-hash',
        verificationType: 'signup',
      }),
    );
  });

  it('keeps tshots as the fallback brand when no marker is present', () => {
    const [message] = buildSupabaseSendEmailMessages(createPayload(), options);

    expect(message.subject).toBe('Confirm your T-Shots account');
    expect(message.text).toContain('Support: team@drvigor.com');
  });

  it('uses metadata fallback for security notifications', () => {
    const payload = createPayload({
      user: {
        user_metadata: {
          [LAST_AUTH_BRAND_METADATA_KEY]: VITALITY_AUTH_EMAIL_BRAND,
        },
      },
      email_data: {
        email_action_type: 'password_changed',
        redirect_to: '',
        token_hash: '',
      },
    });

    const [message] = buildSupabaseSendEmailMessages(payload, options);

    expect(message.subject).toBe('Vitality Score password changed');
    expect(message.text).toContain('Vitality Score password was changed');
  });

  it('builds both secure email-change messages with the correct token hashes', () => {
    const payload = createPayload({
      user: {
        email: 'current@example.com',
        new_email: 'new@example.com',
      },
      email_data: {
        email_action_type: 'email_change',
        redirect_to: 'https://t-shots.com/verify?brand=vitality',
        token_hash: 'new-email-hash',
        token_hash_new: 'current-email-hash',
      },
    });

    const messages = buildSupabaseSendEmailMessages(payload, options);

    expect(messages).toHaveLength(2);
    expect(messages[0].to).toBe('current@example.com');
    expect(messages[0].subject).toBe('Approve your Vitality Score email change');
    expect(messages[0].text).toContain(
      buildSupabaseVerificationUrl({
        redirectTo: 'https://t-shots.com/verify?brand=vitality',
        supabaseUrl: options.supabaseUrl,
        tokenHash: 'current-email-hash',
        verificationType: 'email_change_current',
      }),
    );

    expect(messages[1].to).toBe('new@example.com');
    expect(messages[1].subject).toBe('Confirm your new Vitality Score email');
    expect(messages[1].text).toContain(
      buildSupabaseVerificationUrl({
        redirectTo: 'https://t-shots.com/verify?brand=vitality',
        supabaseUrl: options.supabaseUrl,
        tokenHash: 'new-email-hash',
        verificationType: 'email_change_new',
      }),
    );
  });
});
