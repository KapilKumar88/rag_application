import { useMutation } from "@tanstack/react-query";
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
