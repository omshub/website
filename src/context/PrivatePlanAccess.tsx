'use client';

import { createContext, useContext, type ReactNode } from 'react';

const PrivatePlanAccess = createContext(false);

export function PrivatePlanProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return (
    <PrivatePlanAccess.Provider value={enabled}>
      {children}
    </PrivatePlanAccess.Provider>
  );
}

export const usePrivatePlanAccess = () => useContext(PrivatePlanAccess);
