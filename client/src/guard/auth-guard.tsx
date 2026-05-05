import { Navigate, useLocation } from "react-router-dom";
import { authSessionService } from "@/services/auth-session.service";

import type { ReactNode } from "react";

type AuthGuardProps = {
  children: ReactNode;
};

export function AuthGuard({ children }: Readonly<AuthGuardProps>) {
  const location = useLocation();

  if (!authSessionService.isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
