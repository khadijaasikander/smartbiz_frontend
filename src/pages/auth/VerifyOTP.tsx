import { useState, useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import styles from './VerifyOTP.module.css';

const OTP_LENGTH = 6;
const OTP_DURATION_SECONDS = 10 * 60; // matches backend's 10-min expiry

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function VerifyOTP() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') ?? '';

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [secondsLeft, setSecondsLeft] = useState(OTP_DURATION_SECONDS);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [secondsLeft > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const isExpired = secondsLeft <= 0;
  const isUrgent = secondsLeft > 0 && secondsLeft <= 120;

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
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;

    const newDigits = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) {
      newDigits[i] = pasted[i];
    }
    setDigits(newDigits);

    const nextIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[nextIndex]?.focus();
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
      // Sent as camelCase — the request interceptor converts this to
      // otp_code before it reaches DRF.
      const { data } = await api.post('/auth/verify-otp/', { email, otpCode });
      // access/refresh are already single words, unaffected by case
      // conversion either way.
      sessionStorage.setItem('access_token', data.access);
      sessionStorage.setItem('refresh_token', data.refresh);
      navigate('/dashboard');
    } catch (err) {
      // Error body is camelCased by the response interceptor —
      // otp_code becomes otpCode here.
      const axiosErr = err as AxiosError<{ otpCode?: string[]; email?: string[]; detail?: string }>;
      const data = axiosErr.response?.data;
      if (data?.otpCode) {
        setApiError(data.otpCode[0]);
      } else if (data?.email) {
        setApiError(data.email[0]);
      } else {
        setApiError('Could not verify. Please try again.');
      }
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
      setSecondsLeft(OTP_DURATION_SECONDS);
      setResendMessage('A new code has been sent to your email.');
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
        <h1 className={styles.heading}>Verify your email</h1>
        <p className={styles.subheading}>
          We sent a 6-digit code to <span className={styles.emailText}>{email || 'your email'}</span>
        </p>

        {apiError && <div className={styles.apiError}>{apiError}</div>}
        {resendMessage && !apiError && (
          <div className={styles.apiError} style={{ background: '#f0fdf4', color: 'var(--color-success)' }}>
            {resendMessage}
          </div>
        )}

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
            />
          ))}
        </div>

        <div className={styles.timer}>
          {isExpired ? (
            <span className={styles.timerUrgent}>Code expired — request a new one</span>
          ) : (
            <>
              Expires in{' '}
              <span className={isUrgent ? styles.timerUrgent : undefined}>
                {formatTime(secondsLeft)}
              </span>
            </>
          )}
        </div>

        <button
          className={styles.submitButton}
          onClick={handleSubmit}
          disabled={isVerifying || isExpired}
        >
          {isVerifying ? 'Verifying...' : 'Verify'}
        </button>

        <div className={styles.resendText}>
          Didn't get the code?{' '}
          <button
            className={styles.resendLink}
            onClick={handleResend}
            disabled={!isExpired || isResending}
          >
            {isResending ? 'Sending...' : 'Resend code'}
          </button>
        </div>
      </div>
    </div>
  );
}