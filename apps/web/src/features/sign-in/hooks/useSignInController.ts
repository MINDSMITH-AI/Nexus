"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiRequestError } from "@/shared/lib/http";
import { signIn } from "../api/sign-in.api";
import { isWorkEmail, stepAfterFailure, toSignInView, type SignInStep } from "../model/sign-in-view";

/** Controller hook: the sign-in steps, their validation and the sign-in call. */
export function useSignInController(sessionEnded: boolean) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<SignInStep>(sessionEnded ? "ended" : "email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: signIn,
    onSuccess: () => {
      queryClient.clear(); // nothing cached while signed out may survive into the session
      router.replace("/");
    },
    onError: (error) => {
      const code = error instanceof ApiRequestError ? error.code : "UNKNOWN";
      const next = stepAfterFailure(code);
      setPassword("");
      if (next === "locked") setLockedMessage(error.message);
      else setFieldError(error.message);
      setStep(next);
    },
  });

  const goTo = (next: SignInStep) => {
    setStep(next);
    setPassword("");
    setFieldError(null);
  };

  const submit = () => {
    if (step === "ended") {
      goTo("email");
      return;
    }
    if (step === "email") {
      if (!isWorkEmail(email)) {
        setFieldError("Enter a valid work email address.");
        return;
      }
      goTo("password");
      return;
    }
    if (step === "password") {
      if (password === "") {
        setFieldError("Enter your password.");
        return;
      }
      setFieldError(null);
      mutation.mutate({ email: email.trim(), password });
    }
  };

  return {
    view: toSignInView(step, email, lockedMessage),
    value: step === "email" ? email : password,
    fieldError,
    isSubmitting: mutation.isPending,
    onChange: (value: string) => {
      setFieldError(null);
      if (step === "email") setEmail(value);
      else setPassword(value);
    },
    onSubmit: submit,
    onBack: () => {
      goTo("email");
    },
  };
}

export type SignInController = ReturnType<typeof useSignInController>;
