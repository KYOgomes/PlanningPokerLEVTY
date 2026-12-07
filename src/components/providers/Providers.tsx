"use client";

import type { ReactNode } from "react";
import { ChatProvider } from "../chat/ChatProvider";
import { ChatWidget } from "../chat/ChatWidget";
import { AuthProvider } from "./AuthProvider";
import { TeamProvider } from "./TeamProvider";
import { ToastProvider } from "./ToastProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <TeamProvider>
          <ChatProvider>
            {children}
            <ChatWidget />
          </ChatProvider>
        </TeamProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
