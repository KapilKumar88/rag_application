import { Navigate } from "react-router-dom";
import { authSessionService } from "@/services/auth-session.service";

import type { ReactNode } from "react";

type GuestGuardProps = {
  children: ReactNode;
};

export function GuestGuard({ children }: Readonly<GuestGuardProps>) {
  if (authSessionService.isAuthenticated()) {
    return <Navigate to="/app/chat" replace />;
  }

  return children;
}
