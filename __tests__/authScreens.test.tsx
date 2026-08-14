import { fireEvent, render, waitFor } from '@testing-library/react-native';
import LoginScreen from '@/app/(auth)/login';
import OnboardingScreen from '@/app/(auth)/onboarding';
import RegisterScreen from '@/app/(auth)/register';
import { useAuth } from '@/hooks/useAuth';
import { TERMS_AND_SERVICES_VERSION } from '@/lib/termsAndServicesContent';

jest.mock('@/hooks/useAuth');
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

jest.mock('expo-router', () => ({
  Redirect: () => null,
  Link: ({ children }: { children: React.ReactNode }) => children,
  useRouter: () => ({
    replace: mockReplace,
    push: mockPush,
  }),
  useLocalSearchParams: () => ({}),
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('Auth screens', () => {
  let contextValue: ReturnType<typeof useAuth>;

  beforeEach(() => {
    mockReplace.mockReset();
    mockPush.mockReset();
    contextValue = {
      status: 'unauthenticated',
      user: null,
      accessToken: null,
      login: jest.fn().mockResolvedValue(undefined),
      register: jest.fn().mockResolvedValue({ requiresVerification: false }),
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

  it('moves from profile to username and then redirects to the first assessment', async () => {
    const createCustomerProfileMock = jest.fn().mockResolvedValue({
      username: 'swift-otter-1234',
      name: 'Johnny',
      birthYear: 1988,
    });

    contextValue.status = 'authenticated';
    contextValue.user = {
      id: 'user-1',
      email: 'new@example.com',
      role: 'customer',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      customerProfile: null,
    } as any;
    contextValue.createCustomerProfile = createCustomerProfileMock as any;

    const { getByPlaceholderText, getByText, getByTestId, findByText } = render(<OnboardingScreen />);

    fireEvent.changeText(getByPlaceholderText('John Doe'), 'Johnny');
    fireEvent.changeText(getByPlaceholderText('1990'), '1988');
    fireEvent.press(getByText('Continue'));

    await waitFor(() =>
      expect(createCustomerProfileMock).toHaveBeenCalledWith({
        name: 'Johnny',
        birthYear: 1988,
      }),
    );

    expect(await findByText('@swift-otter-1234')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('onboarding-continue-username'));
    expect(await findByText('Ready to get started?')).toBeTruthy();
    fireEvent.press(getByTestId('onboarding-start-first-assessment'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(tabs)/t-log',
      params: {
        logType: 'vitality',
        start: 'assessment',
        onboarding: 'first-assessment',
        returnTo: '/(tabs)',
      },
    }));
  });
});
