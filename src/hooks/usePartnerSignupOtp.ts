import { useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { api } from "@/lib/api";
import { GenericError, GenericResponse } from "@/lib/types";
import { mutationErrorHandler } from "@/lib/utils";

/** Seconds a partner waits before another code can be requested. */
export const OTP_RESEND_SECONDS = 60;
export const OTP_LENGTH = 6;

export type SendPartnerOtpInput = {
  email: string;
  institutionName: string;
  mobile: string;
};

/** Exactly six digits, the shape of the code /email/sendOTP mails out. */
export function isValidOtp(value: string): boolean {
  return new RegExp(`^\\d{${OTP_LENGTH}}$`).test(value);
}

/**
 * The register endpoint answers a wrong or expired code with
 * 400 { error: "Invalid or expired OTP" }. Returns that message so the page can
 * show it next to the code field; any other failure returns null.
 */
export function otpErrorFrom(err: AxiosError<GenericError>): string | null {
  const body = err.response?.data;
  if (err.response?.status !== 400 || !body || !("error" in body)) return null;
  return /otp/i.test(body.error) ? body.error : null;
}

/**
 * Email OTP step shared by both partner sign-up pages: sends the code, runs the
 * resend countdown and holds the entered code. Registration must not be
 * submitted until `isOtpReady` is true.
 */
export function usePartnerSignupOtp() {
  const [otp, setOtpValue] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [otpError, setOtpError] = useState<string | null>(null);

  const { mutateAsync, isPending: isSending } = useMutation<
    GenericResponse,
    AxiosError<GenericError>,
    SendPartnerOtpInput
  >({
    mutationFn: async (data) => (await api().post("/email/sendOTP", data)).data,
    onError: (err) => mutationErrorHandler(err),
  });

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timeout = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timeout);
  }, [secondsLeft]);

  /** Keeps digits only, capped at six, and clears a stale server error. */
  const setOtp = useCallback((value: string) => {
    setOtpValue(value.replace(/\D/g, "").slice(0, OTP_LENGTH));
    setOtpError(null);
  }, []);

  /** Resolves true once the code has been mailed. */
  const sendOtp = useCallback(
    async (input: SendPartnerOtpInput): Promise<boolean> => {
      try {
        const response = await mutateAsync(input);
        if (!response.message) return false;
        setOtpSent(true);
        setSecondsLeft(OTP_RESEND_SECONDS);
        setOtpError(null);
        toast.success(`OTP sent successfully to ${input.email}`);
        return true;
      } catch {
        // Already reported by the mutation's onError.
        return false;
      }
    },
    [mutateAsync],
  );

  /** Forget the sent code, e.g. when the email it was sent to changes. */
  const resetOtp = useCallback(() => {
    setOtpSent(false);
    setOtpValue("");
    setOtpError(null);
    setSecondsLeft(0);
  }, []);

  /** Shows a register failure caused by the code next to the code field. */
  const captureRegisterError = useCallback(
    (err: AxiosError<GenericError>) => {
      const message = otpErrorFrom(err);
      if (message) setOtpError(message);
    },
    [],
  );

  const isOtpValid = isValidOtp(otp);

  return {
    otp,
    setOtp,
    otpSent,
    sendOtp,
    isSending,
    secondsLeft,
    canResend: otpSent && secondsLeft === 0,
    isOtpValid,
    /** A code was sent and six digits are entered. */
    isOtpReady: otpSent && isOtpValid,
    otpError,
    captureRegisterError,
    resetOtp,
  };
}
