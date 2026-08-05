import { useState, useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import styles from './VerifyOTP.module.css';
import { useAuth } from '../../context/AuthContext';

const OTP_LENGTH = 6;
const OTP_DURATION_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 45 * 1000;

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function VerifyOTP() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') ?? '';

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [expiresAt] = useState(() => Date.now() + OTP_DURATION_MS);
  const [resendAvailableAt, setResendAvailableAt] = useState(() => Date.now() + RESEND_COOLDOWN_MS);
  const [now, setNow] = useState(() => Date.now());

  const [apiError, setApiError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const msLeft = expiresAt - now;
  const isExpired = msLeft <= 0;
  const isUrgent = msLeft > 0 && msLeft <= 120 * 1000;

  const resendMsLeft = resendAvailableAt - now;
  const resendOnCooldown = resendMsLeft > 0;

  const [showArrivalHint, setShowArrivalHint] = useState(true);
  useEffect(() => {
    const timeout = setTimeout(() => setShowArrivalHint(false), 20000);
    return () => clearTimeout(timeout);
  }, []);

  function handleDigitChange(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1);
    const newDigits = [...digits];
    newDigits[index] = digit;
    setDigits(newDigits);
    setApiError(null);
    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
      return;
    }
    if (e.key === 'Enter' && !isVerifying && !isExpired) {
      e.preventDefault();
      handleSubmit();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    const newDigits = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) newDigits[i] = pasted[i];
    setDigits(newDigits);
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
  }

  async function handleSubmit() {
    const otpCode = digits.join('');
    if (otpCode.length !== OTP_LENGTH) {
      setApiError('Please enter all 6 digits.');
      return;
    }
    setApiError(null);
    setIsVerifying(true);
    try {
      const { data } = await api.post('/auth/verify-otp/', { email, otpCode });
      sessionStorage.setItem('access_token', data.access);
      sessionStorage.setItem('refresh_token', data.refresh);
      await refreshUser();
      navigate('/dashboard');
    } catch (err) {
      const axiosErr = err as AxiosError<{ otpCode?: string[]; email?: string[]; detail?: string }>;
      const data = axiosErr.response?.data;
      if (data?.otpCode) setApiError(data.otpCode[0]);
      else if (data?.email) setApiError(data.email[0]);
      else setApiError('Could not verify. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    setIsResending(true);
    setApiError(null);
    setResendMessage(null);
    try {
      await api.post('/auth/resend-otp/', { email });
      setDigits(Array(OTP_LENGTH).fill(''));
      setResendAvailableAt(Date.now() + RESEND_COOLDOWN_MS);
      setResendMessage('A new code is on its way — it should land within a few seconds.');
      setShowArrivalHint(false);
      inputRefs.current[0]?.focus();
    } catch {
      setApiError('Could not resend code. Please try again.');
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <Link to="/" className={styles.brandLogo}>
          SmartBiz
        </Link>

        <div className={styles.iconCircle}>
          <ShieldCheck size={22} />
        </div>

        <h1 className={styles.heading}>Verify your email</h1>
        <p className={styles.subheading}>
          We sent a 6-digit code to <span className={styles.emailText}>{email || 'your email'}</span>
        </p>

        {showArrivalHint && !apiError && !resendMessage && (
          <div className={styles.arrivalHint}>
            Your code is on its way — it usually arrives within a few seconds. Check your spam
            folder if you don't see it shortly.
          </div>
        )}

        {apiError && <div className={styles.apiError}>{apiError}</div>}
        {resendMessage && !apiError && (
          <div className={styles.apiError} style={{ background: '#f0fdf4', color: 'var(--color-success)' }}>
            {resendMessage}
          </div>
        )}

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
            Enter the 6-digit verification code
          </legend>
          <div className={styles.otpRow}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { inputRefs.current[index] = el; }}
                className={`${styles.otpBox} ${apiError ? styles.otpBoxError : ''}`}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                disabled={isExpired}
                aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                aria-invalid={!!apiError}
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
              />
            ))}
          </div>
        </fieldset>

        <div className={styles.timer}>
          {isExpired ? (
            <span className={styles.timerUrgent}>Code expired — request a new one</span>
          ) : (
            <>
              Expires in <span className={isUrgent ? styles.timerUrgent : undefined}>{formatTime(msLeft)}</span>
            </>
          )}
        </div>

        <button className={styles.submitButton} onClick={handleSubmit} disabled={isVerifying || isExpired}>
          {isVerifying ? 'Verifying...' : 'Verify'}
        </button>

        <div className={styles.resendText}>
          Didn't get the code?{' '}
          <button
            className={styles.resendLink}
            onClick={handleResend}
            disabled={resendOnCooldown || isResending}
          >
            {isResending
              ? 'Sending...'
              : resendOnCooldown
              ? `Resend in ${formatTime(resendMsLeft)}`
              : 'Resend code'}
          </button>
        </div>
      </div>
    </div>
  );
}