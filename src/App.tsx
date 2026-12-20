import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import { get, onValue, ref, Unsubscribe } from 'firebase/database';
import { Loader2, ShieldOff } from 'lucide-react';
import { auth, db, formatFirebaseError } from './lib/firebase';
import { NavSectionId, StaffPermissions, StaffProfile } from './types';
import { ToastProvider, useToast } from './context/ToastContext';
import { DataCacheProvider, useDataCache } from './context/DataCacheContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { AppShell, NavItem } from './components/layout/AppShell';
import { CategoriesScreen } from './components/screens/CategoriesScreen';
import { MatchesScreen } from './components/screens/MatchesScreen';
import { NoticesScreen } from './components/screens/NoticesScreen';
import { SlidersScreen } from './components/screens/SlidersScreen';

const ALL_NAV_ITEMS: Array<NavItem & { permKey: keyof StaffPermissions }> = [
  { id: 'addGame', label: 'Add Game', shortLabel: 'Games', permKey: 'addGame' },
  { id: 'matches', label: 'Matches', shortLabel: 'Matches', permKey: 'matches' },
  { id: 'notices', label: 'Notices', shortLabel: 'Notices', permKey: 'notices' },
  { id: 'sliders', label: 'Sliders', shortLabel: 'Sliders', permKey: 'sliders' },
];

function StaffPortal() {
  const { showToast } = useToast();
  const { clearCache } = useDataCache();

  const [authReady, setAuthReady] = useState(false);
  const [staffUser, setStaffUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSectionId | null>(null);

  const staffListenerRef = useRef<Unsubscribe | null>(null);
  const authEpochRef = useRef(0);

  const stopStaffListener = useCallback(() => {
    if (staffListenerRef.current) {
      staffListenerRef.current();
      staffListenerRef.current = null;
    }
  }, []);

  const rejectNonStaff = useCallback(async () => {
    stopStaffListener();
    clearCache();
    setStaffUser(null);
    setStaffProfile(null);
    setActiveSection(null);
    setLoginError('Not a staff account');
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut cleanup errors
    }
  }, [clearCache, stopStaffListener]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      const epoch = ++authEpochRef.current;
      stopStaffListener();

      if (!user) {
        clearCache();
        setStaffUser(null);
        setStaffProfile(null);
        setActiveSection(null);
        setAuthReady(true);
        return;
      }

      try {
        // Step 1: Initial read of staff/{uid} via get()
        const snap = await get(ref(db, `staff/${user.uid}`));
        if (epoch !== authEpochRef.current) return;

        if (!snap.exists()) {
          await rejectNonStaff();
          setAuthReady(true);
          return;
        }

        const initialData = snap.val() as StaffProfile;
        if (initialData?.active !== true) {
          await rejectNonStaff();
          setAuthReady(true);
          return;
        }

        setLoginError(null);
        setStaffUser(user);
        setStaffProfile(initialData);
        setAuthReady(true);

        // Step 2: ONLY live listener in the entire app — watches staff/{uid}
        staffListenerRef.current = onValue(
          ref(db, `staff/${user.uid}`),
          (liveSnap) => {
            if (epoch !== authEpochRef.current) return;
            if (!liveSnap.exists()) {
              showToast('Not a staff account', 'error');
              void rejectNonStaff();
              return;
            }
            const liveProfile = liveSnap.val() as StaffProfile;
            if (liveProfile?.active !== true) {
              showToast('Not a staff account', 'error');
              void rejectNonStaff();
              return;
            }
            setStaffProfile(liveProfile);
          },
          (err) => {
            if (epoch !== authEpochRef.current) return;
            showToast(formatFirebaseError(err, 'Staff access check failed'), 'error');
            void rejectNonStaff();
          }
        );
      } catch (err) {
        if (epoch !== authEpochRef.current) return;
        setLoginError(formatFirebaseError(err, 'Not a staff account'));
        stopStaffListener();
        clearCache();
        setStaffUser(null);
        setStaffProfile(null);
        setActiveSection(null);
        try {
          await signOut(auth);
        } catch {
          // Ignore signOut cleanup errors
        }
        setAuthReady(true);
      }
    });

    return () => {
      authEpochRef.current += 1;
      unsubscribeAuth();
      stopStaffListener();
    };
  }, [clearCache, rejectNonStaff, showToast, stopStaffListener]);

  const navItems: NavItem[] = useMemo(() => {
    const perms = staffProfile?.permissions || {};
    return ALL_NAV_ITEMS.filter((item) => perms[item.permKey] === true).map(
      ({ id, label, shortLabel }) => ({ id, label, shortLabel })
    );
  }, [staffProfile]);

  useEffect(() => {
    if (!staffUser) return;
    if (navItems.length === 0) {
      setActiveSection(null);
      return;
    }
    const stillAllowed = navItems.some((item) => item.id === activeSection);
    if (!stillAllowed) {
      setActiveSection(navItems[0].id);
    }
  }, [staffUser, navItems, activeSection]);

  const handleLogin = async (email: string, password: string) => {
    setLoginError(null);
    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setLoginError(formatFirebaseError(err, 'Invalid email or password.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    stopStaffListener();
    clearCache();
    setLoginError(null);
    try {
      await signOut(auth);
    } catch (err) {
      showToast(formatFirebaseError(err, 'Failed to sign out'), 'error');
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="font-display text-2xl font-extrabold tracking-wide text-gold">
            ROYAL X11
          </div>
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin text-royal" />
            <span>Verifying staff access</span>
          </div>
        </div>
      </div>
    );
  }

  if (!staffUser || !staffProfile) {
    return <LoginScreen onLogin={handleLogin} error={loginError} submitting={signingIn} />;
  }

  const pageTitle =
    navItems.find((item) => item.id === activeSection)?.label || 'Staff Panel';

  return (
    <AppShell
      navItems={navItems}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      pageTitle={pageTitle}
      staffEmail={staffProfile.email || staffUser.email || 'Staff'}
      onLogout={() => void handleLogout()}
    >
      {navItems.length === 0 ? (
        <div className="mx-auto mt-8 max-w-md rounded-2xl border border-plum-border bg-plum p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-plum-border bg-plum-light text-gold">
            <ShieldOff className="h-6 w-6" />
          </div>
          <h3 className="font-display text-lg font-bold text-ink">No Permissions Assigned</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            Your staff account is active, but no management sections are enabled yet. Ask an admin to grant permissions.
          </p>
        </div>
      ) : activeSection === 'addGame' ? (
        <CategoriesScreen />
      ) : activeSection === 'matches' ? (
        <MatchesScreen />
      ) : activeSection === 'notices' ? (
        <NoticesScreen />
      ) : activeSection === 'sliders' ? (
        <SlidersScreen />
      ) : null}
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <DataCacheProvider>
        <StaffPortal />
      </DataCacheProvider>
    </ToastProvider>
  );
}
