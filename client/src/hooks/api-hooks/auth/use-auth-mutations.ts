import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { authService } from "@/services/auth.service";
import { authSessionService } from "@/services/auth-session.service";

export function useLoginMutation() {
  return useMutation({
    mutationFn: authService.login,
    onSuccess: (response) => {
      authSessionService.save(response.data);
    },
  });
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: authService.register,
    onSuccess: (response) => {
      authSessionService.save(response.data);
    },
  });
}

export function useLogoutMutation() {
  return useMutation({
    mutationFn: authService.logout,
    onSettled: () => {
      authSessionService.clear();
      queryClient.clear();
    },
  });
}
