import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AxiosError } from 'axios';
import { useAuth } from '../../context/AuthContext';
import styles from './Login.module.css';

interface FieldErrors {
  identifier?: string;
  password?: string;
}

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  function validate(): boolean {
    const errors: FieldErrors = {};
    if (!identifier.trim()) errors.identifier = 'Email or username is required';
    if (!password) errors.password = 'Password is required';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setApiError(null);
    setUnverifiedEmail(null);

    if (!validate()) return;

    setIsLoading(true);
    try {
      await login(identifier, password);
      navigate('/dashboard');
    } catch (err) {
      const axiosErr = err as AxiosError<{
        code?: string;
        detail?: string;
        non_field_errors?: string[];
      }>;
      const data = axiosErr.response?.data;

      // Backend now returns 403 with a machine-readable `code` field
      // instead of 401 + a display string — branching on `code` means
      // a future wording change to `detail` can never silently break
      // this check again (that was the original bug: this used to
      // match on the exact string "Please verify your email first").
      if (data?.code === 'email_not_verified') {
        setUnverifiedEmail(identifier.includes('@') ? identifier : null);
        setApiError(data.detail ?? 'Please verify your email first');
      } else if (data?.detail) {
        setApiError(data.detail);
      } else if (data?.non_field_errors) {
        setApiError(data.non_field_errors[0]);
      } else {
        setApiError('Could not reach the server. Please check your connection.');
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.brandSide}>
        <div className={styles.brandTitle}>SmartBiz</div>
        <div className={styles.brandSubtitle}>
          Welcome back — let's see how your business is doing today.
        </div>
      </div>

      <div className={styles.formSide}>
        <div className={styles.formCard}>
          <h1 className={styles.heading}>Log in</h1>
          <p className={styles.subheading}>Enter your details to access your dashboard.</p>

          {unverifiedEmail && (
            <div className={styles.unverifiedError}>
              {apiError}{' '}
              <Link to={`/verify-otp?email=${encodeURIComponent(unverifiedEmail)}`}>
                Verify now
              </Link>
            </div>
          )}
          {apiError && !unverifiedEmail && <div className={styles.apiError}>{apiError}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="identifier">
                Email or Username<span className="required-mark">*</span>
              </label>
              <input
                id="identifier"
                className={`${styles.input} ${fieldErrors.identifier ? styles.inputError : ''}`}
                type="text"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                }}
                placeholder="sara@example.com"
              />
              {fieldErrors.identifier && (
                <div className={styles.fieldError}>{fieldErrors.identifier}</div>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="password">
                Password<span className="required-mark">*</span>
              </label>
              <input
                id="password"
                className={`${styles.input} ${fieldErrors.password ? styles.inputError : ''}`}
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="Enter your password"
              />
              {fieldErrors.password && (
                <div className={styles.fieldError}>{fieldErrors.password}</div>
              )}
            </div>

            <button type="submit" className={styles.submitButton} disabled={isLoading}>
              {isLoading ? 'Logging in...' : 'Log In'}
            </button>
          </form>

          <div className={styles.footerLink}>
            Don't have an account? <Link to="/register">Sign up</Link>
          </div>
        </div>
      </div>
    </div>
  );
}