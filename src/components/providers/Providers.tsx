"use client";

import type { ReactNode } from "react";
import { AuthProvider } from "./AuthProvider";
import { TeamProvider } from "./TeamProvider";
import { ToastProvider } from "./ToastProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <TeamProvider>{children}</TeamProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
