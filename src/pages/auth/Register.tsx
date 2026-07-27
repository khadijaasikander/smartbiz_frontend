import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import styles from './Register.module.css';

interface FormData {
  businessName: string;
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface FieldErrors {
  businessName?: string;
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

// Very simple strength heuristic — length + character variety.
// Not cryptographic, just a visual nudge for the user.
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

export default function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<FormData>({
    businessName: '',
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const strength = getPasswordStrength(formData.password);

  // Validates a single field — called onBlur for most fields, and on
  // every keystroke for password/confirmPassword (real-time feedback
  // matters most for those two).
  function validateField(field: keyof FormData, data: FormData = formData) {
    setFieldErrors((prev) => {
      const next = { ...prev };

      switch (field) {
        case 'businessName':
          next.businessName = data.businessName.trim() ? undefined : 'Business name is required';
          break;
        case 'name':
          next.name = data.name.trim() ? undefined : 'Your name is required';
          break;
        case 'email':
          if (!data.email.trim()) {
            next.email = 'Email is required';
          } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
            next.email = 'Enter a valid email address';
          } else {
            next.email = undefined;
          }
          break;
        case 'password':
          next.password =
            data.password.length >= 8 ? undefined : 'Password must be at least 8 characters';
          if (data.confirmPassword) {
            next.confirmPassword =
              data.password === data.confirmPassword ? undefined : 'Passwords do not match';
          }
          break;
        case 'confirmPassword':
          next.confirmPassword =
            data.password === data.confirmPassword ? undefined : 'Passwords do not match';
          break;
      }

      return next;
    });
  }

  function handleChange(field: keyof FormData, value: string) {
    const updated = { ...formData, [field]: value };
    setFormData(updated);

    // Live validation for password fields — the highest-value spot
    // for instant feedback (mismatch, strength).
    if (field === 'password' || field === 'confirmPassword') {
      validateField(field, updated);
    } else {
      // For other fields, just clear the error as they type — full
      // validation runs onBlur so we're not yelling "required" after
      // the very first keystroke.
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleBlur(field: keyof FormData) {
    validateField(field);
  }

  function validateAll(): boolean {
    const errors: FieldErrors = {};

    if (!formData.businessName.trim()) {
      errors.businessName = 'Business name is required';
    }
    if (!formData.name.trim()) {
      errors.name = 'Your name is required';
    }
    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Enter a valid email address';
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

    setIsLoading(true);
    try {
      await api.post('/auth/register/', {
        business_name: formData.businessName,
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });
      navigate(`/verify-otp?email=${encodeURIComponent(formData.email)}`);
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      const data = axiosErr.response?.data;

      if (data && typeof data === 'object') {
        const newFieldErrors: FieldErrors = {};
        if (data.email) newFieldErrors.email = data.email[0];
        if (data.business_name) newFieldErrors.businessName = data.business_name[0];
        if (data.name) newFieldErrors.name = data.name[0];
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
      setIsLoading(false);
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
          "SmartBiz helped me finally understand where my café's money
          was actually going." — early user
        </div>
      </div>

      <div className={styles.formSide}>
        <div className={styles.formCard}>
          <h1 className={styles.heading}>Create your account</h1>
          <p className={styles.subheading}>Start managing your business smarter.</p>

          {apiError && <div className={styles.apiError}>{apiError}</div>}

          <button
            type="button"
            className={styles.googleButton}
            disabled
            title="Coming soon — Google sign-up isn't part of the Phase 3 scope yet"
          >
            <svg width="18" height="18" viewBox="0 0 18 18">
              <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 01-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/>
              <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.95v2.33A9 9 0 009 18z"/>
              <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 013.68 9c0-.6.1-1.18.29-1.72V4.95H.95A9 9 0 000 9c0 1.45.35 2.83.95 4.05l3.02-2.33z"/>
              <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.59-2.59C13.46.89 11.43 0 9 0A9 9 0 00.95 4.95l3.02 2.33C4.68 5.16 6.66 3.58 9 3.58z"/>
            </svg>
            Sign up with Google
          </button>

          <div className={styles.divider}>
            <div className={styles.dividerLine} />
            <span>or</span>
            <div className={styles.dividerLine} />
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="businessName">
                Business Name<span className="required-mark">*</span>
              </label>
              <input
                id="businessName"
                className={`${styles.input} ${fieldErrors.businessName ? styles.inputError : ''}`}
                type="text"
                value={formData.businessName}
                onChange={(e) => handleChange('businessName', e.target.value)}
                onBlur={() => handleBlur('businessName')}
                placeholder="Sara's Cafe"
              />
              {fieldErrors.businessName && (
                <div className={styles.fieldError}>{fieldErrors.businessName}</div>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="name">
                Full Name<span className="required-mark">*</span>
              </label>
              <input
                id="name"
                className={`${styles.input} ${fieldErrors.name ? styles.inputError : ''}`}
                type="text"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                onBlur={() => handleBlur('name')}
                placeholder="Sara Khan"
              />
              {fieldErrors.name && <div className={styles.fieldError}>{fieldErrors.name}</div>}
            </div>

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
              />
              {fieldErrors.email && <div className={styles.fieldError}>{fieldErrors.email}</div>}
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
              {fieldErrors.password && (
                <div className={styles.fieldError}>{fieldErrors.password}</div>
              )}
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

            <button type="submit" className={styles.submitButton} disabled={isLoading}>
              {isLoading ? 'Creating account...' : 'Create Account'}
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