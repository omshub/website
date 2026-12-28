'use client';

import React, { Suspense, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useFocusReturn } from '@mantine/hooks';
import { AlertContextProvider } from '@/context/AlertContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { MenuContextProvider } from '@/context/MenuContext';
import { NavBarMantine } from '@/components/NavBarMantine';
import Footer from '@/components/Footer';
import AutoBreadcrumbs from '@/components/AutoBreadcrumbs';
import { useStudentResourcePage } from '@/components/studentResourceLinks';
import MantineThemeProvider from './MantineProvider';
import { useMenu } from '@/context/MenuContext';

// Lazy load non-critical components to improve initial load time
export const loadSpotlightSearch = () => import('@/components/SpotlightSearch');
export const loadLoginDrawer = () => import('@/components/LoginDrawer');

const SpotlightSearch = dynamic(loadSpotlightSearch, {
  ssr: false,
});
const LoginDrawer = dynamic(loadLoginDrawer, {
  ssr: false,
});

function LoginDrawerWrapper() {
  const { loginOpen, handleLoginClose } = useMenu();
  const auth = useAuth();
  const [requested, setRequested] = useState(false);
  useFocusReturn({ opened: loginOpen });

  useEffect(() => {
    if (loginOpen && auth?.user) handleLoginClose();
  }, [loginOpen, auth?.user, handleLoginClose]);

  if (auth?.user || (!requested && !loginOpen)) return null;
  if (!requested) setRequested(true);

  return (
    <Suspense fallback={null}>
      <LoginDrawer
        key={auth?.loginEpoch}
        opened={loginOpen}
        onClose={handleLoginClose}
      />
    </Suspense>
  );
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const studentResource = useStudentResourcePage();
  return (
    <MantineThemeProvider>
      <AlertContextProvider>
        <AuthProvider>
          <MenuContextProvider>
            <NavBarMantine />
            <AutoBreadcrumbs />
            <Suspense fallback={null}>
              <SpotlightSearch />
            </Suspense>
            <LoginDrawerWrapper />
          </MenuContextProvider>
          <main
            data-student-resource={studentResource || undefined}
            style={{ minHeight: 'calc(100vh - 200px)' }}
          >
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </AlertContextProvider>
    </MantineThemeProvider>
  );
}
