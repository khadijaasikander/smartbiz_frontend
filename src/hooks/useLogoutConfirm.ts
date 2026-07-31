import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Shared logout-confirmation logic for Sidebar and Header — both
 * offer a logout entry point, and per Nasim's PR #1 review, having
 * each hand-roll its own version is exactly how the two drifted
 * (Header used to call navigate() redundantly; Sidebar didn't).
 * One hook, one behavior, two call sites.
 */
export function useLogoutConfirm() {
  const { logout } = useAuth();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  function requestLogout() {
    setIsConfirmOpen(true);
  }

  function cancelLogout() {
    setIsConfirmOpen(false);
  }

  async function confirmLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      // No explicit navigate — AppShell's isAuthenticated check
      // redirects to /login on its next render once AuthContext
      // clears user state.
    } finally {
      setIsLoggingOut(false);
      setIsConfirmOpen(false);
    }
  }

  return { isConfirmOpen, isLoggingOut, requestLogout, cancelLogout, confirmLogout };
}