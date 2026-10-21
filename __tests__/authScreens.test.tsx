import { fireEvent, render, waitFor } from '@testing-library/react-native';
import LoginScreen from '@/app/(auth)/login';
import OnboardingScreen from '@/app/(auth)/onboarding';
import RegisterScreen from '@/app/(auth)/register';
import { useAuth } from '@/hooks/useAuth';
import { TERMS_AND_SERVICES_VERSION } from '@/lib/termsAndServicesContent';

jest.mock('@/hooks/useAuth');
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native');
  return {
    LinearGradient: ({ children, ...props }: any) => <View {...props}>{children}</View>,
  };
});
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resend: jest.fn(),
      refreshSession: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockSearchParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  Redirect: () => null,
  Link: ({ children }: { children: React.ReactNode }) => children,
  useRouter: () => ({
    replace: mockReplace,
    push: mockPush,
  }),
  useLocalSearchParams: () => mockSearchParams,
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('Auth screens', () => {
  let contextValue: ReturnType<typeof useAuth>;

  beforeEach(() => {
    mockReplace.mockReset();
    mockPush.mockReset();
    mockSearchParams = {};
    contextValue = {
      status: 'unauthenticated',
      user: null,
      accessToken: null,
      login: jest.fn().mockResolvedValue(undefined),
      register: jest.fn().mockResolvedValue({ requiresVerification: false }),
      signInWithSocial: jest.fn().mockResolvedValue(undefined),
      resendVerification: jest.fn().mockResolvedValue(undefined),
      logout: jest.fn().mockResolvedValue(undefined),
      refreshSession: jest.fn().mockResolvedValue(undefined),
      customerFavorites: [],
      toggleFavorite: jest.fn().mockResolvedValue(undefined),
      refreshCustomerData: jest.fn().mockResolvedValue(undefined),
      createCustomerProfile: jest.fn().mockResolvedValue({
        username: 'swift-otter-1234',
        name: 'Johnny',
        birthYear: 1985,
      }),
      regenerateCustomerUsername: jest.fn().mockResolvedValue({
        username: 'quiet-fox-2200',
        name: 'Johnny',
        birthYear: 1985,
      }),
    };
    mockUseAuth.mockImplementation(() => contextValue);
  });

  it('submits login credentials and handles API errors', async () => {
    const loginMock = jest.fn().mockRejectedValue(new Error('Invalid credentials'));
    contextValue.login = loginMock;

    const { getByPlaceholderText, getByTestId, getByText, findByText, rerender } = render(
      <LoginScreen />,
    );

    // The sign-up-first welcome view shows before the credentials form.
    fireEvent.press(getByTestId('login-welcome-signin'));

    fireEvent.changeText(getByPlaceholderText('email@address.com'), 'user@example.com');
    fireEvent.changeText(getByPlaceholderText('••••••••'), 'Secret123!');
    fireEvent.press(getByText(/sign in/i));

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith({ email: 'user@example.com', password: 'Secret123!' }));
    expect(await findByText('Invalid credentials')).toBeTruthy();

    // Re-render with a successful login to ensure the handler resolves.
    const successLogin = jest.fn().mockResolvedValue(undefined);
    contextValue.login = successLogin;
    rerender(<LoginScreen />);
    fireEvent.changeText(getByPlaceholderText('email@address.com'), 'user@example.com');
    fireEvent.changeText(getByPlaceholderText('••••••••'), 'Secret123!');
    fireEvent.press(getByText(/sign in/i));
    await waitFor(() => expect(successLogin).toHaveBeenCalled());
  });

  it('toggles password visibility on the login form', () => {
    const { getByPlaceholderText, getByTestId } = render(<LoginScreen />);

    fireEvent.press(getByTestId('login-welcome-signin'));

    const passwordInput = getByPlaceholderText('••••••••');
    expect(passwordInput.props.secureTextEntry).toBe(true);

    fireEvent.press(getByTestId('login-password-toggle'));
    expect(getByPlaceholderText('••••••••').props.secureTextEntry).toBe(false);

    fireEvent.press(getByTestId('login-password-toggle'));
    expect(getByPlaceholderText('••••••••').props.secureTextEntry).toBe(true);
  });

  it('puts Forgot password beside the password label and drops the resend link', () => {
    const { getByTestId, getByText, queryByText } = render(<LoginScreen />);

    fireEvent.press(getByTestId('login-welcome-signin'));

    expect(getByText('Forgot password?')).toBeTruthy();
    // Resend lives on the register, verification-sent, and verify screens instead.
    expect(queryByText('Resend verification email')).toBeNull();
  });

  it('offers resend verification only when sign-in fails on an unconfirmed email', async () => {
    contextValue.login = jest.fn().mockRejectedValue(new Error('Email not confirmed'));

    const { getByPlaceholderText, getByTestId, getByText, findByTestId } = render(<LoginScreen />);

    fireEvent.press(getByTestId('login-welcome-signin'));
    fireEvent.changeText(getByPlaceholderText('email@address.com'), 'New@Example.com');
    fireEvent.changeText(getByPlaceholderText('••••••••'), 'Secret123!');
    fireEvent.press(getByText(/sign in/i));

    expect(await findByTestId('login-resend-verification')).toBeTruthy();
  });

  it('validates registration form before submitting', async () => {
    const registerMock = jest.fn().mockResolvedValue({ requiresVerification: false });
    contextValue.register = registerMock;

    const { getByPlaceholderText, getAllByPlaceholderText, getByText, getByTestId, getByRole, queryByText } = render(
      <RegisterScreen />,
    );

    fireEvent.changeText(getByPlaceholderText('email@address.com'), 'new@example.com');
    const passwordInputs = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwordInputs[0], 'Secret123!');
    fireEvent.changeText(passwordInputs[1], 'Mismatch');

    expect(queryByText('Passwords must match.')).toBeTruthy();
    expect(getByTestId('register-submit')).not.toBeDisabled();

    fireEvent.press(getByText(/create account/i));
    fireEvent.changeText(passwordInputs[1], 'Secret123!');
    expect(queryByText('Passwords must match.')).toBeNull();
    fireEvent.changeText(getByPlaceholderText('YYYY'), '1990');
    fireEvent.press(getByRole('checkbox'));
    fireEvent.press(getByText(/create account/i));

    await waitFor(() =>
      expect(registerMock).toHaveBeenCalledWith({
        email: 'new@example.com',
        password: 'Secret123!',
        birthYear: 1990,
        termsAccepted: true,
        termsVersion: TERMS_AND_SERVICES_VERSION,
      }),
    );
  });

  it('blocks registration when the user is under 18', async () => {
    const registerMock = jest.fn().mockResolvedValue({ requiresVerification: false });
    contextValue.register = registerMock;

    const { getByPlaceholderText, getAllByPlaceholderText, getByText, getByRole, findByText } = render(
      <RegisterScreen />,
    );

    fireEvent.changeText(getByPlaceholderText('email@address.com'), 'kid@example.com');
    const passwordInputs = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwordInputs[0], 'Secret123!');
    fireEvent.changeText(passwordInputs[1], 'Secret123!');
    fireEvent.changeText(getByPlaceholderText('YYYY'), String(new Date().getFullYear() - 10));
    fireEvent.press(getByRole('checkbox'));
    fireEvent.press(getByText(/create account/i));

    expect(await findByText(/at least 18 years old/i)).toBeTruthy();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('shows general validation errors when the registration form is incomplete', async () => {
    const { getByText, findByText, getByPlaceholderText, getAllByPlaceholderText } = render(<RegisterScreen />);

    fireEvent.press(getByText(/create account/i));
    expect(await findByText('Email is required.')).toBeTruthy();

    fireEvent.changeText(getByPlaceholderText('email@address.com'), 'new@example.com');
    fireEvent.press(getByText(/create account/i));
    expect(await findByText('Password is required.')).toBeTruthy();

    const passwordInputs = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwordInputs[0], 'Secret123!');
    fireEvent.press(getByText(/create account/i));
    expect(await findByText('Please confirm your password.')).toBeTruthy();
  });

  it('toggles password visibility on the registration form', () => {
    const { getAllByPlaceholderText, getAllByText, getByTestId } = render(<RegisterScreen />);

    let passwordInputs = getAllByPlaceholderText('••••••••');
    expect(passwordInputs[0].props.secureTextEntry).toBe(true);
    expect(passwordInputs[1].props.secureTextEntry).toBe(true);
    expect(getAllByText('Show')).toHaveLength(2);

    fireEvent.press(getByTestId('register-password-toggle'));
    passwordInputs = getAllByPlaceholderText('••••••••');
    expect(passwordInputs[0].props.secureTextEntry).toBe(false);
    expect(passwordInputs[1].props.secureTextEntry).toBe(true);

    fireEvent.press(getByTestId('register-confirm-password-toggle'));
    passwordInputs = getAllByPlaceholderText('••••••••');
    expect(passwordInputs[0].props.secureTextEntry).toBe(false);
    expect(passwordInputs[1].props.secureTextEntry).toBe(false);
    expect(getAllByText('Hide')).toHaveLength(2);
  });

  const authenticatedCustomer = (overrides: Record<string, unknown> = {}) =>
    ({
      id: 'user-1',
      email: 'new@example.com',
      role: 'customer',
      birthYear: 1988,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      customerProfile: null,
      ...overrides,
    }) as any;

  const previewText = (node: any) => [].concat(node.props.children).join('');

  it('creates the profile from a nickname and goes straight to the assessment', async () => {
    const createCustomerProfileMock = jest.fn().mockResolvedValue({
      username: 'ironhorse_44920',
      name: 'Ironhorse',
      birthYear: 1988,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer();
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const { getByTestId, getByPlaceholderText, queryByTestId, queryByText } = render(
      <OnboardingScreen />,
    );

    // Age was verified at sign-up, so onboarding must not ask for it again.
    expect(queryByTestId('onboarding-birth-year-input')).toBeNull();
    expect(previewText(getByTestId('onboarding-username-preview'))).toBe('—');
    expect(getByPlaceholderText('No_real_names')).toBeTruthy();
    expect(queryByText(/Please don.t use your real first name/i)).toBeNull();

    fireEvent.changeText(getByTestId('onboarding-nickname-input'), 'Ironhorse');

    expect(previewText(getByTestId('onboarding-username-preview'))).toMatch(
      /^@ironhorse_\d{5}$/,
    );

    fireEvent.press(getByTestId('onboarding-start-first-assessment'));

    await waitFor(() =>
      expect(createCustomerProfileMock).toHaveBeenCalledWith({
        name: 'Ironhorse',
        birthYear: 1988,
        username: expect.stringMatching(/^ironhorse_\d{5}$/),
      }),
    );

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/(tabs)/t-log',
        params: {
          logType: 'vitality',
          start: 'assessment',
          onboarding: 'first-assessment',
          returnTo: '/(tabs)',
        },
      }),
    );
  });

  it('automatically rerolls and retries a duplicate generated username', async () => {
    const createCustomerProfileMock = jest
      .fn()
      .mockRejectedValueOnce(new Error('Username is already in use. Try another generated name.'))
      .mockResolvedValueOnce({ username: 'ironhorse_50000' });
    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer();
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const randomSpy = jest.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.5);
    try {
      const { getByTestId } = render(<OnboardingScreen />);
      fireEvent.changeText(getByTestId('onboarding-nickname-input'), 'Ironhorse');
      fireEvent.press(getByTestId('onboarding-start-first-assessment'));

      await waitFor(() => expect(createCustomerProfileMock).toHaveBeenCalledTimes(2));
      expect(createCustomerProfileMock).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ username: 'ironhorse_00000' }),
      );
      expect(createCustomerProfileMock).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ username: 'ironhorse_50000' }),
      );
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('generates a valid nickname and five-digit username from an empty field', async () => {
    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer();

    const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const { getByTestId } = render(<OnboardingScreen />);

      fireEvent.press(getByTestId('onboarding-regenerate-username'));

      expect(getByTestId('onboarding-nickname-input').props.value).toBe('bold_bear');
      expect(previewText(getByTestId('onboarding-username-preview'))).toBe(
        '@bold_bear_00000',
      );
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('accepts a one-letter nickname without showing an error', async () => {
    const createCustomerProfileMock = jest.fn().mockResolvedValue({ username: 'a_12345' });
    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer();
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const { getByTestId, queryByText } = render(<OnboardingScreen />);

    fireEvent.changeText(getByTestId('onboarding-nickname-input'), 'a');
    expect(queryByText('Only letters and underscores are permitted.')).toBeNull();

    fireEvent.press(getByTestId('onboarding-start-first-assessment'));
    await waitFor(() => expect(createCustomerProfileMock).toHaveBeenCalled());
  });

  it('rejects nickname characters other than letters and underscores', async () => {
    const createCustomerProfileMock = jest.fn();
    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer();
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const { getByTestId, findByText, queryByText } = render(<OnboardingScreen />);

    expect(queryByText('Only letters and underscores are permitted.')).toBeNull();
    fireEvent.changeText(getByTestId('onboarding-nickname-input'), '1');
    expect(queryByText('Only letters and underscores are permitted.')).toBeNull();

    fireEvent.changeText(getByTestId('onboarding-nickname-input'), 'nickname_12345');

    expect(
      await findByText('Only letters and underscores are permitted.'),
    ).toBeTruthy();

    fireEvent.press(getByTestId('onboarding-start-first-assessment'));
    expect(createCustomerProfileMock).not.toHaveBeenCalled();
  });

  it('asks for a birth year only when sign-up did not capture one', async () => {
    const createCustomerProfileMock = jest.fn().mockResolvedValue({
      username: 'ironhorse_44920',
      name: 'Ironhorse',
      birthYear: 1988,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer({ birthYear: null });
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const { getByTestId } = render(<OnboardingScreen />);

    fireEvent.changeText(getByTestId('onboarding-nickname-input'), 'Ironhorse');

    // Without a sign-up birth year the profile call would be rejected, so the
    // fallback field appears and gates the CTA.
    fireEvent.press(getByTestId('onboarding-start-first-assessment'));
    expect(createCustomerProfileMock).not.toHaveBeenCalled();

    fireEvent.changeText(getByTestId('onboarding-birth-year-input'), '1988');
    fireEvent.press(getByTestId('onboarding-start-first-assessment'));

    await waitFor(() =>
      expect(createCustomerProfileMock).toHaveBeenCalledWith({
        name: 'Ironhorse',
        birthYear: 1988,
        username: expect.stringMatching(/^ironhorse_\d{5}$/),
      }),
    );
  });

  it('rehearses initial onboarding without overwriting an existing username', async () => {
    mockSearchParams = { preview: '1', returnTo: '/(tabs)/more' };
    const createCustomerProfileMock = jest.fn();
    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer({
      customerProfile: {
        username: 'ironhorse-2200',
        name: 'Ironhorse',
        birthYear: 1988,
      },
    });
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const { getByTestId } = render(<OnboardingScreen />);

    // The form is normally hidden once a profile exists; the dev flag forces it.
    fireEvent.changeText(getByTestId('onboarding-nickname-input'), 'Ironhorse');
    fireEvent.press(getByTestId('onboarding-start-first-assessment'));

    // The profile endpoint upserts, so rehearsing must not re-create it.
    expect(createCustomerProfileMock).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/(tabs)/t-log',
        params: {
          logType: 'vitality',
          start: 'assessment',
          onboarding: 'first-assessment',
          returnTo: '/(tabs)/more',
        },
      }),
    );
  });

  it('skips the nickname step when the profile already exists', async () => {
    const createCustomerProfileMock = jest.fn();
    contextValue.status = 'authenticated';
    contextValue.user = authenticatedCustomer({
      email: 'returning@example.com',
      customerProfile: {
        username: 'ironhorse-2200',
        name: 'Ironhorse',
        birthYear: 1988,
      },
    });
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const { findByText, getByTestId, queryByTestId } = render(<OnboardingScreen />);

    expect(await findByText('@ironhorse-2200')).toBeTruthy();
    expect(queryByTestId('onboarding-nickname-input')).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();

    fireEvent.press(getByTestId('onboarding-start-first-assessment'));
    expect(createCustomerProfileMock).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/(tabs)/t-log',
        params: {
          logType: 'vitality',
          start: 'assessment',
          onboarding: 'first-assessment',
          returnTo: '/(tabs)',
        },
      }),
    );
  });
});
