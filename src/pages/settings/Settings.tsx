import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, User as UserIcon, Lock, Bell, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import styles from './Settings.module.css';

type Section = 'business' | 'profile' | 'security' | 'notifications' | 'danger';

function extractFirstError(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const values = Object.values(data as Record<string, unknown>);
  if (values.length === 0) return null;
  const first = values[0];
  return Array.isArray(first) ? String(first[0]) : String(first);
}

// Intl.supportedValuesOf gives real, standard values with zero
// maintenance — safer than hand-curating a list that's either
// incomplete or goes stale. Falls back to a small safe list if the
// browser doesn't support it (older Safari/Firefox versions).
function getCurrencyOptions(): string[] {
  try {
    return Intl.supportedValuesOf('currency');
  } catch {
    return ['PKR', 'USD', 'GBP', 'EUR', 'INR', 'AED', 'SAR'];
  }
}

function getTimezoneOptions(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['Asia/Karachi', 'Asia/Dubai', 'Asia/Kolkata', 'Europe/London', 'America/New_York'];
  }
}

export default function Settings() {
  const { user, business, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const initialSection = (searchParams.get('section') as Section) || 'business';
  const [activeSection, setActiveSection] = useState<Section>(initialSection);

  // Re-sync if the URL's ?section= changes while already on this page
  // (e.g. clicking "Profile" in the Header dropdown a second time,
  // which wouldn't otherwise re-run the useState initializer since
  // the component doesn't remount thanks to the layout-route fix).
  useEffect(() => {
    const section = searchParams.get('section') as Section | null;
    if (section) {
      setActiveSection(section);
    }
  }, [searchParams]);

  const canManageBusiness = user?.role === 'owner' || user?.role === 'admin';
  const isOwner = user?.role === 'owner';

  // Computed once — these lists never change during the component's
  // life, so no need to recompute on every render.
  const currencyOptions = useState(getCurrencyOptions)[0];
  const timezoneOptions = useState(getTimezoneOptions)[0];

  // ---- Business Profile ----
  const [bizName, setBizName] = useState('');
  const [bizCurrency, setBizCurrency] = useState('');
  const [bizTimezone, setBizTimezone] = useState('');
  const [bizSaving, setBizSaving] = useState(false);
  const [bizError, setBizError] = useState<string | null>(null);

  useEffect(() => {
    if (business) {
      setBizName(business.name);
      setBizCurrency(business.currency);
      setBizTimezone(business.timezone);
    }
  }, [business]);

  async function handleBusinessSave(e: FormEvent) {
    e.preventDefault();
    setBizError(null);
    setBizSaving(true);
    try {
      await api.patch('/auth/business/profile/', {
        name: bizName,
        currency: bizCurrency,
        timezone: bizTimezone,
      });
      await refreshUser();
      showToast('Business profile updated.');
    } catch (err) {
      const e = err as { response?: { data?: unknown } };
      setBizError(extractFirstError(e.response?.data) || 'Could not save changes.');
    } finally {
      setBizSaving(false);
    }
  }

  // ---- Your Profile ----
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName);
      setLastName(user.lastName);
      setUsername(user.username ?? '');
    }
  }, [user]);

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    setProfileError(null);
    setProfileSaving(true);
    try {
      await api.patch('/auth/me/profile/', {
        firstName,
        lastName,
        username: username || null,
      });
      await refreshUser();
      showToast('Profile updated.');
    } catch (err) {
      const e = err as { response?: { data?: unknown } };
      setProfileError(extractFirstError(e.response?.data) || 'Could not save changes.');
    } finally {
      setProfileSaving(false);
    }
  }

  // ---- Security (change password) ----
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }

    setPasswordSaving(true);
    try {
      await api.post('/auth/change-password/', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password changed successfully.');
    } catch (err) {
      const e = err as { response?: { data?: unknown } };
      setPasswordError(extractFirstError(e.response?.data) || 'Could not change password.');
    } finally {
      setPasswordSaving(false);
    }
  }

  // ---- Danger Zone ----
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dangerLoading, setDangerLoading] = useState(false);

  const handleDeactivate = useCallback(async () => {
    setDangerLoading(true);
    try {
      await api.post('/auth/business/deactivate/');
      showToast('Business deactivated. You will now be logged out.');
      setConfirmOpen(false);
      // A deactivated business blocks every gated action immediately —
      // logging out here reflects that state honestly rather than
      // leaving the owner sitting on a page that will just 403 on
      // its next request.
      setTimeout(() => logout(), 1500);
    } catch {
      showToast('Could not deactivate business.', 'error');
    } finally {
      setDangerLoading(false);
    }
  }, [logout, showToast]);

  async function handleReactivate() {
    setDangerLoading(true);
    try {
      await api.post('/auth/business/reactivate/');
      await refreshUser();
      showToast('Business reactivated.');
    } catch {
      showToast('Could not reactivate business.', 'error');
    } finally {
      setDangerLoading(false);
    }
  }

  const SECTIONS: { id: Section; label: string; icon: typeof Building2 }[] = [
    { id: 'business', label: 'Business Profile', icon: Building2 },
    { id: 'profile', label: 'Your Profile', icon: UserIcon },
    { id: 'security', label: 'Security', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'danger', label: 'Delete/Deactivate Account', icon: AlertTriangle },
  ];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Settings</h1>

      <div className={styles.layout}>
        <nav className={styles.sectionNav}>
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                className={`${styles.navItem} ${activeSection === s.id ? styles.navItemActive : ''}`}
                onClick={() => setActiveSection(s.id)}
              >
                <Icon size={16} />
                {s.label}
              </button>
            );
          })}
        </nav>

        <div className={styles.content}>
          {activeSection === 'business' && (
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Business Profile</h2>
              {!canManageBusiness && (
                <div className={styles.readOnlyNote}>
                  Only the owner or an admin can edit business details.
                </div>
              )}
              <form onSubmit={handleBusinessSave}>
                <div className={styles.field}>
                  <label className={styles.label}>Business Name</label>
                  <input
                    className={styles.input}
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    disabled={!canManageBusiness || bizSaving}
                  />
                </div>
                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label className={styles.label}>Currency</label>
                    <select
                      className={styles.input}
                      value={bizCurrency}
                      onChange={(e) => setBizCurrency(e.target.value)}
                      disabled={!canManageBusiness || bizSaving}
                    >
                      {!currencyOptions.includes(bizCurrency) && bizCurrency && (
                        <option value={bizCurrency}>{bizCurrency}</option>
                      )}
                      {currencyOptions.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>Timezone</label>
                    <select
                      className={styles.input}
                      value={bizTimezone}
                      onChange={(e) => setBizTimezone(e.target.value)}
                      disabled={!canManageBusiness || bizSaving}
                    >
                      {!timezoneOptions.includes(bizTimezone) && bizTimezone && (
                        <option value={bizTimezone}>{bizTimezone}</option>
                      )}
                      {timezoneOptions.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {bizError && <div className={styles.errorText}>{bizError}</div>}
                {canManageBusiness && (
                  <button type="submit" className={styles.submitButton} disabled={bizSaving}>
                    {bizSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                )}
              </form>
            </div>
          )}

          {activeSection === 'profile' && (
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Your Profile</h2>
              <form onSubmit={handleProfileSave}>
                <div className={styles.field}>
                  <label className={styles.label}>Email</label>
                  <input className={styles.input} value={user?.email ?? ''} disabled />
                  <div className={styles.hint}>Email can't be changed — it's your login identity.</div>
                </div>
                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label className={styles.label}>First Name</label>
                    <input
                      className={styles.input}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      disabled={profileSaving}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>Last Name</label>
                    <input
                      className={styles.input}
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      disabled={profileSaving}
                    />
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Username (optional)</label>
                  <input
                    className={styles.input}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={profileSaving}
                  />
                </div>
                {profileError && <div className={styles.errorText}>{profileError}</div>}
                <button type="submit" className={styles.submitButton} disabled={profileSaving}>
                  {profileSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          )}

          {activeSection === 'security' && (
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Security</h2>
              <form onSubmit={handlePasswordChange}>
                <div className={styles.field}>
                  <label className={styles.label}>Current Password</label>
                  <input
                    type="password"
                    className={styles.input}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={passwordSaving}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>New Password</label>
                  <input
                    type="password"
                    className={styles.input}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={passwordSaving}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Confirm New Password</label>
                  <input
                    type="password"
                    className={styles.input}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={passwordSaving}
                  />
                </div>
                {passwordError && <div className={styles.errorText}>{passwordError}</div>}
                <button type="submit" className={styles.submitButton} disabled={passwordSaving}>
                  {passwordSaving ? 'Changing...' : 'Change Password'}
                </button>
              </form>
            </div>
          )}

          {activeSection === 'notifications' && (
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Notifications</h2>
              <div className={styles.comingSoon}>
                <Bell size={32} />
                <p>Notification preferences are coming soon.</p>
              </div>
            </div>
          )}

          {activeSection === 'danger' && (
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Delete/Deactivate Account</h2>
              {!isOwner ? (
                <div className={styles.readOnlyNote}>Only the business owner can access this section.</div>
              ) : business?.isActive ? (
                <div className={styles.dangerSection}>
                  <div>
                    <div className={styles.dangerTitle}>Deactivate this business</div>
                    <div className={styles.dangerDescription}>
                      This immediately blocks every team member from performing any action —
                      fully reversible, no data is deleted. You'll be logged out.
                    </div>
                  </div>
                  <button className={styles.dangerButton} onClick={() => setConfirmOpen(true)}>
                    Deactivate Business
                  </button>
                </div>
              ) : (
                <div className={styles.dangerSection}>
                  <div>
                    <div className={styles.dangerTitle}>Business is currently deactivated</div>
                    <div className={styles.dangerDescription}>
                      Reactivate to restore access for your whole team.
                    </div>
                  </div>
                  <button className={styles.reactivateButton} onClick={handleReactivate} disabled={dangerLoading}>
                    {dangerLoading ? 'Reactivating...' : 'Reactivate Business'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Deactivate Business"
        message="This will immediately block every team member from performing any action in SmartBiz, including you. This is fully reversible, but you will be logged out now. Are you sure?"
        confirmLabel="Deactivate"
        cancelLabel="Cancel"
        danger
        isLoading={dangerLoading}
        onConfirm={handleDeactivate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}