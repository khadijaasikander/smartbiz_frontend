import { useEffect, useState, useCallback } from 'react';
import { UserPlus, X as XIcon } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Drawer } from '../../components/ui/Drawer';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SkeletonCard } from '../../components/ui/Skeleton';

import type {
  TeamListResponse,
  TeamMember,
  PendingInvite,
  InvitableRole,
  UserRole,
} from '../../types';
import styles from './Users.module.css';

// Local helper — this codebase doesn't share one across pages
// (see Vendors/PurchaseOrders for the same pattern).
function extractFirstError(err: unknown): string {
  const e = err as { response?: { data?: Record<string, unknown> } };
  const data = e?.response?.data;
  if (!data) return 'Something went wrong. Please try again.';
  const firstKey = Object.keys(data)[0];
  const value = data[firstKey];
  if (Array.isArray(value)) return String(value[0]);
  if (typeof value === 'string') return value;
  return 'Something went wrong. Please try again.';
}

const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  floor_manager: 'Floor Manager',
  salesperson: 'Salesperson',
  front_desk: 'Front Desk',
};

const ROLE_BADGE_VARIANT: Record<UserRole, 'purple' | 'info' | 'gray'> = {
  owner: 'purple',
  admin: 'info',
  floor_manager: 'gray',
  salesperson: 'gray',
  front_desk: 'gray',
};

const INVITABLE_ROLES: { value: InvitableRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'floor_manager', label: 'Floor Manager' },
  { value: 'salesperson', label: 'Salesperson' },
  { value: 'front_desk', label: 'Front Desk' },
];

export default function Users() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InvitableRole>('floor_manager');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<PendingInvite | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  // Only owner/admin can invite — matches the backend's IsAdmin gate
  // on InviteTeamMemberView. Hiding the button isn't the security
  // boundary (the backend enforces it), just matching UX to what
  // will actually succeed.
  const canInvite = user?.role === 'owner' || user?.role === 'admin';

  const loadTeam = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data } = await api.get<TeamListResponse>('/auth/team/');
      setMembers(data.members);
      setPendingInvites(data.pendingInvites);
    } catch {
      setLoadError('Could not load your team. Please refresh and try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  function openInviteDrawer() {
    setInviteEmail('');
    setInviteRole('floor_manager');
    setInviteError(null);
    setIsDrawerOpen(true);
  }

  async function handleInviteSubmit() {
    setInviteError(null);

    if (!inviteEmail.trim()) {
      setInviteError('Email is required.');
      return;
    }

    setIsInviting(true);
    try {
      await api.post('/auth/invite/', { email: inviteEmail.trim(), role: inviteRole });
      showToast('Invite sent successfully.');
      setIsDrawerOpen(false);
      await loadTeam();
    } catch (err) {
      setInviteError(extractFirstError(err));
    } finally {
      setIsInviting(false);
    }
  }

  async function handleCancelInvite() {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      await api.post(`/auth/invite/${cancelTarget.id}/cancel/`);
      showToast('Invite cancelled.');
      setCancelTarget(null);
      await loadTeam();
    } catch {
      showToast('Could not cancel the invite. Please try again.', 'error');
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Users</h1>
          <p className={styles.subtitle}>Manage who has access to your business.</p>
        </div>
        {canInvite && (
          <button className={styles.inviteButton} onClick={openInviteDrawer}>
            <UserPlus size={18} />
            Invite team member
          </button>
        )}
      </div>

      {isLoading && (
        <>
          <div className={styles.section}>
            <SkeletonCard rows={3} />
          </div>
          <div className={styles.section}>
            <SkeletonCard rows={2} />
          </div>
        </>
      )}

      {!isLoading && loadError && (
        <div className={styles.stateMessage}>
          {loadError}
          <button className={styles.retryLink} onClick={loadTeam}>
            Retry
          </button>
        </div>
      )}

      {!isLoading && !loadError && (
        <>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Team Members ({members.length})</h2>
            {members.length === 0 ? (
              <div className={styles.emptyState}>No team members yet.</div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td>
                        {member.firstName} {member.lastName}
                      </td>
                      <td>{member.email}</td>
                      <td>
                        <Badge variant={ROLE_BADGE_VARIANT[member.role]}>
                          {ROLE_LABELS[member.role]}
                        </Badge>
                      </td>
                      <td>{new Date(member.dateJoined).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Pending Invites ({pendingInvites.length})</h2>
            {pendingInvites.length === 0 ? (
              <div className={styles.emptyState}>No pending invites.</div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Invited By</th>
                    <th>Expires</th>
                    {canInvite && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {pendingInvites.map((invite) => (
                    <tr key={invite.id}>
                      <td>{invite.email}</td>
                      <td>
                        <Badge variant={ROLE_BADGE_VARIANT[invite.role]}>
                          {ROLE_LABELS[invite.role]}
                        </Badge>
                      </td>
                      <td>{invite.invitedByName || '—'}</td>
                      <td>{new Date(invite.expiresAt).toLocaleString()}</td>
                      {canInvite && (
                        <td>
                          <button
                            className={styles.cancelButton}
                            onClick={() => setCancelTarget(invite)}
                            title="Cancel invite"
                            aria-label={`Cancel invite for ${invite.email}`}
                          >
                            <XIcon size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

      <Drawer isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} title="Invite team member">
        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>
              Email <span className="required-mark">*</span>
            </label>
            <input
              type="email"
              className={styles.input}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@example.com"
              disabled={isInviting}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>
              Role <span className="required-mark">*</span>
            </label>
            <select
              className={styles.input}
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as InvitableRole)}
              disabled={isInviting}
            >
              {INVITABLE_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {inviteError && <div className={styles.formError}>{inviteError}</div>}

          <button className={styles.submitButton} onClick={handleInviteSubmit} disabled={isInviting}>
            {isInviting ? 'Sending invite...' : 'Send invite'}
          </button>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={cancelTarget !== null}
        title="Cancel invite"
        message={`Cancel the pending invite for ${cancelTarget?.email}? They won't be able to use this code anymore.`}
        confirmLabel="Cancel invite"
        cancelLabel="Keep it"
        danger
        isLoading={isCancelling}
        onConfirm={handleCancelInvite}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}