import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { CustomerAccount, Order, RecoveryMessage, StoreData } from '../types';
import { DEFAULT_RECOVERY_PIN, formatNaira } from '../data/defaultData';
import { hashPassword, validateStrongPassword, verifyPassword } from '../utils/security';
import {
  remoteCustomerSignIn,
  remoteCustomerSignUp,
  remoteRequestForgotPin,
  remoteResetForgotPassword,
} from '../utils/api';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'signin' | 'signup' | 'forgot';
  store: StoreData;
  supabaseReady?: boolean;
  currentUser: CustomerAccount | null;
  customerOrders?: Order[];
  onClose: () => void;
  onUpdateStore: (next: StoreData) => void;
  onLoginSuccess: (account: CustomerAccount, token?: string, orders?: Order[]) => void;
  onLogout: () => void;
  onNavigateToTrackOrder: (orderId: string) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const LOCK_DURATION_MS = 5 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialTab = 'signin',
  store,
  supabaseReady = false,
  currentUser,
  customerOrders = [],
  onClose,
  onUpdateStore,
  onLoginSuccess,
  onLogout,
  onNavigateToTrackOrder,
  onShowToast,
}) => {
  const [tab, setTab] = useState<'signin' | 'signup' | 'forgot'>(initialTab);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Sign in state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Sign up state
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [signupError, setSignupError] = useState('');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotPin, setForgotPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showForgotPw, setShowForgotPw] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [dispatchedRecovery, setDispatchedRecovery] = useState<RecoveryMessage | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [remoteLockUntil, setRemoteLockUntil] = useState<number | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const signupStrength = validateStrongPassword(signupPassword);
  const forgotStrength = validateStrongPassword(newPassword);

  const handleCopyText = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedCode(val);
    onShowToast(`Copied ${val}`);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const renderStrengthRules = (checks: ReturnType<typeof validateStrongPassword>['checks']) => {
    const rules = [
      { ok: checks.minLength, label: 'Minimum 8 characters' },
      { ok: checks.hasUpper, label: 'Uppercase letter (A–Z)' },
      { ok: checks.hasLower, label: 'Lowercase letter (a–z)' },
      { ok: checks.hasDigit, label: 'Numeric digit (0–9)' },
      { ok: checks.hasSpecial, label: 'Special character (!@#$...)' },
    ];
    return (
      <div className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-3 space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E5849]">
          Strong Password Policy
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
          {rules.map((r) => (
            <div key={r.label} className={`flex items-center gap-1.5 ${r.ok ? 'text-emerald-800 font-semibold' : 'text-[#7A6555]'}`}>
              <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${r.ok ? 'bg-emerald-700 text-white' : 'bg-[#E5D9C8] text-[#6E5849]'}`}>
                {r.ok ? '✓' : '·'}
              </span>
              <span>{r.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // ==================== SIGNED-IN ACCOUNT PORTAL ====================
  if (currentUser) {
    const userOrders = supabaseReady
      ? customerOrders
      : store.orders.filter(
          (o) =>
            o.accountId === currentUser.id ||
            o.email.toLowerCase() === currentUser.email.toLowerCase() ||
            o.phone.replace(/\s+/g, '') === currentUser.phone.replace(/\s+/g, '')
        );

    return (
      <div
        onClick={(e) => e.target === e.currentTarget && onClose()}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2D1C12]/60 backdrop-blur-sm overflow-y-auto"
      >
        <div className="modal-fade w-full max-w-xl bg-[#FFFDF8] rounded-2xl border border-[#E5D9C8] shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
          <div className="bg-[#2D1C12] text-[#FFFDF8] px-6 py-4 flex items-center justify-between border-b border-[#E5D9C8]">
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-5 h-5 text-[#D19A4A]" />
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider">{currentUser.name}</h3>
                <p className="text-[11px] text-[#E5D9C8]">{currentUser.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="text-[#E5D9C8] hover:text-[#D19A4A] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-5 bg-[#FAF5ED]">
            <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-[#2D1C12] text-sm">{currentUser.name}</div>
                <div className="text-[#6E5849]">{currentUser.email} &middot; {currentUser.phone}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-4 py-2 rounded-full font-semibold text-xs transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#2D1C12]">
                  Your Orders &amp; Product Tracking Codes ({userOrders.length})
                </h4>
              </div>

              {!userOrders.length ? (
                <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-6 text-center text-xs text-[#6E5849]">
                  You have no orders yet. Add furniture to your cart to place an order.
                </div>
              ) : (
                userOrders.map((order) => (
                  <div key={order.id} className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-[#E5D9C8] pb-2">
                      <div>
                        <span className="font-mono font-bold text-[#2D1C12]">{order.id}</span>
                        <span className="text-[#7A6555] ml-2 tabular-nums">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#2D1C12] tabular-nums">{formatNaira(order.total)}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#D19A4A] text-[#23140B] text-[10px] font-semibold">
                          {order.status}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {order.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF5ED] border border-[#E5D9C8] px-3 py-2 rounded-lg"
                        >
                          <div>
                            <div className="font-semibold text-[#2D1C12]">
                              {item.name} &times; {item.qty}
                            </div>
                            <div className="text-[11px] text-[#6E5849]">
                              State: <span className="font-semibold text-[#2D1C12]">{item.itemState || order.status}</span>
                            </div>
                          </div>
                          {item.trackingCode && (
                            <button
                              type="button"
                              onClick={() => handleCopyText(item.trackingCode!)}
                              className="inline-flex items-center gap-1.5 bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold transition"
                            >
                              <span>{item.trackingCode}</span>
                              {copiedCode === item.trackingCode ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateToTrackOrder(order.id);
                        }}
                        className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-4 py-1.5 rounded-full text-[11px] font-semibold transition"
                      >
                        Track Full Progress &rarr;
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== HANDLERS ====================
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setRemoteLockUntil(null);

    if (supabaseReady) {
      try {
        const res = await remoteCustomerSignIn({
          identifier: loginIdentifier.trim(),
          password: loginPassword,
        });
        setLoginPassword('');
        onLoginSuccess(res.account, res.token, res.orders);
        onShowToast(`Welcome back, ${res.account.name}!`);
        onClose();
      } catch (err) {
        const typedErr = err as Error & { data?: Record<string, unknown> };
        const lu = typedErr.data?.lockedUntil ? Number(typedErr.data.lockedUntil) : null;
        if (lu) setRemoteLockUntil(lu);
        setLoginError(typedErr.message || 'Sign in failed.');
      }
      return;
    }

    const identifier = loginIdentifier.trim().toLowerCase();
    const cleanPhone = identifier.replace(/\s+/g, '');
    const account = store.accounts.find(
      (a) =>
        a.email.toLowerCase() === identifier ||
        a.phone.replace(/\s+/g, '').toLowerCase() === cleanPhone
    );

    if (!account) {
      setLoginError('No account found with that email or phone number.');
      return;
    }

    const now = Date.now();
    if (account.lockedUntil && now < account.lockedUntil) {
      const remSec = Math.ceil((account.lockedUntil - now) / 1000);
      const mins = Math.floor(remSec / 60);
      const secs = remSec % 60;
      setLoginError(
        `Account temporarily locked due to 5 failed trials. Try again in ${mins}m ${String(secs).padStart(2, '0')}s or reset password.`
      );
      return;
    }

    const valid = await verifyPassword(loginPassword, account.passwordSalt, account.passwordHash);
    if (!valid) {
      const prevFails = account.lockedUntil && now >= account.lockedUntil ? 0 : account.failedAttempts || 0;
      const nextFails = prevFails + 1;
      const shouldLock = nextFails >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock ? now + LOCK_DURATION_MS : undefined;

      const updatedAccounts = store.accounts.map((a) =>
        a.id === account.id ? { ...a, failedAttempts: nextFails, lockedUntil } : a
      );
      onUpdateStore({ ...store, accounts: updatedAccounts });

      if (shouldLock) {
        setLoginError('Account locked for 5 minutes after 5 failed password attempts.');
        onShowToast('Account locked for 5 minutes due to 5 failed trials', 'error');
      } else {
        const left = MAX_FAILED_ATTEMPTS - nextFails;
        setLoginError(`Incorrect password. ${left} attempt${left === 1 ? '' : 's'} remaining before 5-minute lock.`);
      }
      return;
    }

    // Success: reset failure counter & lock
    const clearedAccount: CustomerAccount = { ...account, failedAttempts: 0, lockedUntil: undefined };
    onUpdateStore({
      ...store,
      accounts: store.accounts.map((a) => (a.id === account.id ? clearedAccount : a)),
    });
    setLoginPassword('');
    onLoginSuccess(clearedAccount);
    onShowToast(`Welcome back, ${clearedAccount.name}!`);
    onClose();
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');
    const emailClean = signupEmail.trim().toLowerCase();
    if (!signupName.trim() || !emailClean || !signupPhone.trim()) {
      setSignupError('Please fill in your full name, email, and phone number.');
      return;
    }
    if (!signupStrength.valid) {
      setSignupError('Password must meet all 5 strong password policy rules.');
      return;
    }
    if (signupPassword !== signupConfirm) {
      setSignupError('Password and confirmation do not match.');
      return;
    }

    if (supabaseReady) {
      try {
        const res = await remoteCustomerSignUp({
          name: signupName.trim(),
          email: emailClean,
          phone: signupPhone.trim(),
          password: signupPassword,
        });
        setSignupPassword('');
        setSignupConfirm('');
        onLoginSuccess(res.account, res.token, res.orders);
        onShowToast(`Account created for ${res.account.name}!`);
        onClose();
      } catch (err) {
        setSignupError(err instanceof Error ? err.message : 'Could not create account.');
      }
      return;
    }

    if (store.accounts.some((a) => a.email.toLowerCase() === emailClean)) {
      setSignupError('An account with this email address already exists.');
      return;
    }

    const { hash, salt } = await hashPassword(signupPassword);
    const newAccount: CustomerAccount = {
      id: 'ACC-' + Math.floor(100000 + Math.random() * 900000),
      name: signupName.trim(),
      email: emailClean,
      phone: signupPhone.trim(),
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
      failedAttempts: 0,
    };

    onUpdateStore({
      ...store,
      accounts: [newAccount, ...store.accounts],
    });
    setSignupPassword('');
    setSignupConfirm('');
    onLoginSuccess(newAccount);
    onShowToast(`Account created for ${newAccount.name}!`);
    onClose();
  };

  const handleRequestAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    const emailClean = forgotEmail.trim().toLowerCase();

    if (supabaseReady) {
      try {
        const { recoveryMessage } = await remoteRequestForgotPin(emailClean);
        setDispatchedRecovery(recoveryMessage);
        onShowToast(`Recovery PIN sent automatically for ${emailClean}`);
      } catch (err) {
        setForgotError(err instanceof Error ? err.message : 'Could not send recovery PIN.');
      }
      return;
    }

    const account = store.accounts.find((a) => a.email.toLowerCase() === emailClean);
    if (!account) {
      setForgotError('No registered account found for that email address.');
      return;
    }

    const adminPin = store.siteConfig.recoveryPin || DEFAULT_RECOVERY_PIN;
    const msg: RecoveryMessage = {
      id: 'REC-' + Math.floor(10000 + Math.random() * 90000),
      accountId: account.id,
      email: account.email,
      customerName: account.name,
      pin: adminPin,
      message: `NORVIK Security Desk automatically dispatched recovery PIN "${adminPin}" to verify your identity.`,
      createdAt: new Date().toISOString(),
      used: false,
    };

    onUpdateStore({
      ...store,
      recoveryMessages: [msg, ...store.recoveryMessages],
    });
    setDispatchedRecovery(msg);
    onShowToast(`Recovery PIN sent automatically for ${account.email}`);
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    const emailClean = forgotEmail.trim().toLowerCase();

    if (!forgotStrength.valid) {
      setForgotError('New password must satisfy all 5 strong password policy rules.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setForgotError('New password and confirmation do not match.');
      return;
    }

    if (supabaseReady) {
      try {
        await remoteResetForgotPassword({
          email: emailClean,
          pin: forgotPin.trim(),
          newPassword,
        });
        setForgotPin('');
        setNewPassword('');
        setConfirmNewPassword('');
        setDispatchedRecovery(null);
        setRemoteLockUntil(null);
        setLoginIdentifier(emailClean);
        setTab('signin');
        onShowToast('Password updated and account unlocked! Please sign in.');
      } catch (err) {
        setForgotError(err instanceof Error ? err.message : 'Could not reset password.');
      }
      return;
    }

    const account = store.accounts.find((a) => a.email.toLowerCase() === emailClean);
    if (!account) {
      setForgotError('Account not found.');
      return;
    }

    const expectedPin = store.siteConfig.recoveryPin || DEFAULT_RECOVERY_PIN;
    if (forgotPin.trim() !== expectedPin) {
      setForgotError('Invalid recovery PIN. Enter the PIN sent to your account.');
      return;
    }

    const { hash, salt } = await hashPassword(newPassword);
    const updatedAccounts = store.accounts.map((a) =>
      a.id === account.id
        ? { ...a, passwordHash: hash, passwordSalt: salt, failedAttempts: 0, lockedUntil: undefined }
        : a
    );
    const updatedMessages = store.recoveryMessages.map((m) =>
      m.accountId === account.id ? { ...m, used: true } : m
    );

    onUpdateStore({
      ...store,
      accounts: updatedAccounts,
      recoveryMessages: updatedMessages,
    });

    setForgotPin('');
    setNewPassword('');
    setConfirmNewPassword('');
    setDispatchedRecovery(null);
    setLoginIdentifier(account.email);
    setTab('signin');
    onShowToast('Password updated and account unlocked! Please sign in.');
  };

  // Compute live lock countdown if user typed an email/phone currently locked
  const matchedSignInAcc = loginIdentifier.trim()
    ? store.accounts.find(
        (a) =>
          a.email.toLowerCase() === loginIdentifier.trim().toLowerCase() ||
          a.phone.replace(/\s+/g, '') === loginIdentifier.trim().replace(/\s+/g, '')
      )
    : null;
  const effectiveLockUntil = remoteLockUntil || matchedSignInAcc?.lockedUntil || 0;
  const activeLockRemaining =
    effectiveLockUntil && nowMs < effectiveLockUntil
      ? Math.ceil((effectiveLockUntil - nowMs) / 1000)
      : 0;

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2D1C12]/60 backdrop-blur-sm overflow-y-auto"
    >
      <div className="modal-fade w-full max-w-lg bg-[#FFFDF8] rounded-2xl border border-[#E5D9C8] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="bg-[#2D1C12] text-[#FFFDF8] px-6 py-4 flex items-center justify-between border-b border-[#E5D9C8]">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider">Norvik Client Account</h3>
            <p className="text-[11px] text-[#E5D9C8]">
              Sign in, register, or recover access securely
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login dialog"
            className="text-[#E5D9C8] hover:text-[#D19A4A] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Auth Mode Tabs */}
        <div className="grid grid-cols-3 bg-[#FAF5ED] border-b border-[#E5D9C8] p-1.5 gap-1">
          {[
            { id: 'signin' as const, label: 'Sign In' },
            { id: 'signup' as const, label: 'Create Account' },
            { id: 'forgot' as const, label: 'Forgot Password' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setLoginError('');
                setSignupError('');
                setForgotError('');
              }}
              className={`py-2 px-2 rounded-xl text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-[#D19A4A] text-[#23140B] hover:bg-[#B57C2E] shadow-sm'
                  : 'text-[#6E5849] hover:bg-[#D19A4A] hover:text-[#23140B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-4 bg-[#FFFDF8]">
          {/* -------------------- SIGN IN -------------------- */}
          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#2D1C12] mb-1">Email or Phone Number *</label>
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="you@example.com or +234..."
                  className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#2D1C12] mb-1">Password *</label>
                <div className="relative">
                  <input
                    type={showLoginPw ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#7A6555] hover:bg-[#D19A4A] hover:text-[#23140B] transition"
                  >
                    {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {activeLockRemaining > 0 && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Account Temporarily Locked (5 Failed Attempts)</div>
                    <div className="mt-0.5 tabular-nums">
                      Unlock countdown: {Math.floor(activeLockRemaining / 60)}m{' '}
                      {String(activeLockRemaining % 60).padStart(2, '0')}s
                    </div>
                  </div>
                </div>
              )}

              {loginError && activeLockRemaining === 0 && (
                <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {loginError}
                </p>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setTab('forgot')}
                  className="text-xs font-semibold text-[#6E5849] hover:text-[#B57C2E] underline transition"
                >
                  Forgotten Password?
                </button>
                <button
                  type="button"
                  onClick={() => setTab('signup')}
                  className="text-xs font-semibold text-[#6E5849] hover:text-[#B57C2E] underline transition"
                >
                  Create Account
                </button>
              </div>

              <button
                type="submit"
                disabled={activeLockRemaining > 0}
                className="w-full bg-[#D19A4A] hover:bg-[#B57C2E] disabled:opacity-50 text-[#23140B] font-semibold py-3 rounded-full uppercase tracking-wider transition flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            </form>
          )}

          {/* -------------------- CREATE ACCOUNT -------------------- */}
          {tab === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#2D1C12] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder="e.g. Chinedu Okafor"
                  className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#2D1C12] mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#2D1C12] mb-1">Phone / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={signupPhone}
                    onChange={(e) => setSignupPhone(e.target.value)}
                    placeholder="+234..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#2D1C12] mb-1">Strong Password *</label>
                  <div className="relative">
                    <input
                      type={showSignupPw ? 'text' : 'password'}
                      required
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Min 8 chars, mixed"
                      className="w-full pl-3.5 pr-9 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPw((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#7A6555] hover:bg-[#D19A4A] hover:text-[#23140B] transition"
                    >
                      {showSignupPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#2D1C12] mb-1">Confirm Password *</label>
                  <input
                    type={showSignupPw ? 'text' : 'password'}
                    required
                    value={signupConfirm}
                    onChange={(e) => setSignupConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                  />
                </div>
              </div>

              {renderStrengthRules(signupStrength.checks)}

              {signupError && (
                <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {signupError}
                </p>
              )}

              <button
                type="submit"
                className="w-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold py-3 rounded-full uppercase tracking-wider transition"
              >
                Create My Account
              </button>
            </form>
          )}

          {/* -------------------- FORGOTTEN PASSWORD (AUTO-DISPATCH PIN) -------------------- */}
          {tab === 'forgot' && (
            <div className="space-y-4 text-xs">
              <form onSubmit={handleRequestAdminPin} className="space-y-3">
                <p className="text-[#6E5849] leading-relaxed">
                  Enter your registered email address. The Norvik security desk will automatically dispatch a recovery message and PIN to verify your reset.
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Registered email address"
                    className="flex-1 px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                  />
                  <button
                    type="submit"
                    className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold px-4 py-2.5 rounded-full whitespace-nowrap transition shrink-0"
                  >
                    Send Recovery PIN
                  </button>
                </div>
              </form>

              {dispatchedRecovery && (
                <div className="bg-[#FAF5ED] border border-[#D19A4A] rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-[#2D1C12]">
                    <MailCheck className="w-4 h-4 text-[#B57C2E]" />
                    <span>Automatic Security Dispatch</span>
                  </div>
                  <p className="text-[#6E5849]">{dispatchedRecovery.message}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#6E5849]">
                      Recovery PIN:{' '}
                      <strong className="font-mono text-sm text-[#2D1C12]">{dispatchedRecovery.pin}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setForgotPin(dispatchedRecovery.pin)}
                      className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-3 py-1 rounded-full text-[11px] font-semibold transition"
                    >
                      Auto-Fill PIN
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleCompletePasswordReset} className="space-y-3 border-t border-[#E5D9C8] pt-3">
                <div>
                  <label className="block font-semibold text-[#2D1C12] mb-1">Recovery PIN *</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#7A6555] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={forgotPin}
                      onChange={(e) => setForgotPin(e.target.value)}
                      placeholder="Enter Recovery PIN"
                      className="w-full pl-9 pr-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg font-mono focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#2D1C12] mb-1">New Strong Password *</label>
                    <div className="relative">
                      <input
                        type={showForgotPw ? 'text' : 'password'}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 chars, mixed"
                        className="w-full pl-3.5 pr-9 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowForgotPw((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#7A6555] hover:bg-[#D19A4A] hover:text-[#23140B] transition"
                      >
                        {showForgotPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#2D1C12] mb-1">Confirm New Password *</label>
                    <input
                      type={showForgotPw ? 'text' : 'password'}
                      required
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                </div>

                {renderStrengthRules(forgotStrength.checks)}

                {forgotError && (
                  <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {forgotError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold py-3 rounded-full uppercase tracking-wider transition"
                >
                  Verify PIN &amp; Reset Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
