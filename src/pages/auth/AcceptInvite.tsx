import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import styles from './Register.module.css';

interface FormData {
  email: string;
  code: string;
  firstName: string;
  lastName: string;
  password: string;
  confirmPassword: string;
}

interface FieldErrors {
  email?: string;
  code?: string;
  firstName?: string;
  password?: string;
  confirmPassword?: string;
}

// Same heuristic as Register.tsx — kept in sync deliberately since
// both forms create a password for the first time. If this drifts
// from Register's version, that's the AuthLayout/shared-validation
// extraction already on the backlog to fix, not something to
// re-solve per-file right now.
function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { score: 20, label: 'Weak', color: 'var(--color-danger)' };
  if (score <= 3) return { score: 60, label: 'Medium', color: 'var(--color-warning)' };
  return { score: 100, label: 'Strong', color: 'var(--color-success)' };
}

export default function AcceptInvite() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [searchParams] = useSearchParams();

  // Locked whenever the invite link actually supplied an email —
  // the invitee shouldn't be able to accept an invite meant for a
  // different address. Falls back to editable if someone lands on
  // this page without the query param at all (e.g. typed the URL
  // by hand), so the page still degrades usefully rather than
  // permanently locking an empty field.
  const emailFromLink = searchParams.get('email');
  const isEmailLocked = Boolean(emailFromLink);

  const [formData, setFormData] = useState<FormData>({
    email: emailFromLink ?? '',
    code: '',
    firstName: '',
    lastName: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = getPasswordStrength(formData.password);

  function validateField(field: keyof FormData, data: FormData = formData) {
    setFieldErrors((prev) => {
      const next = { ...prev };

      switch (field) {
        case 'email':
          if (!data.email.trim()) {
            next.email = 'Email is required';
          } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
            next.email = 'Enter a valid email address';
          } else {
            next.email = undefined;
          }
          break;
        case 'code':
          next.code = /^\d{6}$/.test(data.code) ? undefined : 'Enter the 6-digit code from your invite email';
          break;
        case 'firstName':
          next.firstName = data.firstName.trim() ? undefined : 'First name is required';
          break;
        case 'password':
          next.password = data.password.length >= 8 ? undefined : 'Password must be at least 8 characters';
          if (data.confirmPassword) {
            next.confirmPassword = data.password === data.confirmPassword ? undefined : 'Passwords do not match';
          }
          break;
        case 'confirmPassword':
          next.confirmPassword = data.password === data.confirmPassword ? undefined : 'Passwords do not match';
          break;
      }

      return next;
    });
  }

  function handleChange(field: keyof FormData, value: string) {
    const cleaned = field === 'code' ? value.replace(/\D/g, '').slice(0, 6) : value;
    const updated = { ...formData, [field]: cleaned };
    setFormData(updated);

    if (field === 'password' || field === 'confirmPassword') {
      validateField(field, updated);
    } else {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleBlur(field: keyof FormData) {
    validateField(field);
  }

  function validateAll(): boolean {
    const errors: FieldErrors = {};

    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Enter a valid email address';
    }
    if (!/^\d{6}$/.test(formData.code)) {
      errors.code = 'Enter the 6-digit code from your invite email';
    }
    if (!formData.firstName.trim()) {
      errors.firstName = 'First name is required';
    }
    if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    }
    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setApiError(null);

    if (!validateAll()) return;

    setIsSubmitting(true);
    try {
      // camelCase in, snake_case on the wire — same interceptor
      // pattern as Register.tsx.
      const { data } = await api.post('/auth/accept-invite/', {
        email: formData.email,
        code: formData.code,
        firstName: formData.firstName,
        lastName: formData.lastName,
        password: formData.password,
      });

      // Same pattern as VerifyOTP.tsx — store tokens, then let
      // AuthContext round-trip through /me/ so its React state is
      // populated BEFORE navigating.
      sessionStorage.setItem('access_token', data.access);
      sessionStorage.setItem('refresh_token', data.refresh);
      await refreshUser();

      navigate('/dashboard', { replace: true });
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      const data = axiosErr.response?.data;

      if (data && typeof data === 'object') {
        const newFieldErrors: FieldErrors = {};
        if (data.email) newFieldErrors.email = data.email[0];
        if (data.code) newFieldErrors.code = data.code[0];
        if (data.firstName) newFieldErrors.firstName = data.firstName[0];
        if (data.password) newFieldErrors.password = data.password[0];

        if (Object.keys(newFieldErrors).length > 0) {
          setFieldErrors(newFieldErrors);
        } else {
          setApiError('Something went wrong. Please try again.');
        }
      } else {
        setApiError('Could not reach the server. Please check your connection.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.brandSide}>
        <div className={styles.brandTitle}>SmartBiz</div>
        <div className={styles.brandSubtitle}>
          Run smarter. Grow faster.
          <br />
          <br />
          You've been invited to join a team on SmartBiz — enter your details to get started.
        </div>
      </div>

      <div className={styles.formSide}>
        <div className={styles.formCard}>
          <h1 className={styles.heading}>Accept your invite</h1>
          <p className={styles.subheading}>
            Enter the 6-digit code from your invite email, then set up your account.
          </p>

          {apiError && <div className={styles.apiError}>{apiError}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="email">
                Email<span className="required-mark">*</span>
              </label>
              <input
                id="email"
                className={`${styles.input} ${fieldErrors.email ? styles.inputError : ''}`}
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                onBlur={() => handleBlur('email')}
                placeholder="sara@example.com"
                readOnly={isEmailLocked}
                aria-readonly={isEmailLocked}
              />
              {isEmailLocked && (
                <div className={styles.hint}>This invite is for this email address.</div>
              )}
              {fieldErrors.email && <div className={styles.fieldError}>{fieldErrors.email}</div>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="code">
                Invite code<span className="required-mark">*</span>
              </label>
              <input
                id="code"
                className={`${styles.input} ${fieldErrors.code ? styles.inputError : ''}`}
                type="text"
                inputMode="numeric"
                value={formData.code}
                onChange={(e) => handleChange('code', e.target.value)}
                onBlur={() => handleBlur('code')}
                placeholder="123456"
              />
              {fieldErrors.code && <div className={styles.fieldError}>{fieldErrors.code}</div>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="firstName">
                First Name<span className="required-mark">*</span>
              </label>
              <input
                id="firstName"
                className={`${styles.input} ${fieldErrors.firstName ? styles.inputError : ''}`}
                type="text"
                value={formData.firstName}
                onChange={(e) => handleChange('firstName', e.target.value)}
                onBlur={() => handleBlur('firstName')}
                placeholder="Sara"
              />
              {fieldErrors.firstName && <div className={styles.fieldError}>{fieldErrors.firstName}</div>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="lastName">
                Last Name
              </label>
              <input
                id="lastName"
                className={styles.input}
                type="text"
                value={formData.lastName}
                onChange={(e) => handleChange('lastName', e.target.value)}
                placeholder="Khan"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="password">
                Password<span className="required-mark">*</span>
              </label>
              <input
                id="password"
                className={`${styles.input} ${fieldErrors.password ? styles.inputError : ''}`}
                type="password"
                value={formData.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="At least 8 characters"
              />
              {formData.password && (
                <div className={styles.strengthBar}>
                  <div
                    className={styles.strengthFill}
                    style={{ width: `${strength.score}%`, backgroundColor: strength.color }}
                  />
                </div>
              )}
              {fieldErrors.password && <div className={styles.fieldError}>{fieldErrors.password}</div>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="confirmPassword">
                Confirm Password<span className="required-mark">*</span>
              </label>
              <input
                id="confirmPassword"
                className={`${styles.input} ${fieldErrors.confirmPassword ? styles.inputError : ''}`}
                type="password"
                value={formData.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                placeholder="Re-enter your password"
              />
              {fieldErrors.confirmPassword && (
                <div className={styles.fieldError}>{fieldErrors.confirmPassword}</div>
              )}
            </div>

            <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
              {isSubmitting ? 'Setting up your account...' : 'Accept invite'}
            </button>
          </form>

          <div className={styles.footerLink}>
            Already have an account? <Link to="/login">Log in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}