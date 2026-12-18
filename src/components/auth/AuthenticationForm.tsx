"use client";

import React, { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useAuth } from "@/lib/auth/auth-context";
import RubyText from "@/lib/ruby/RubyText";

export type AuthenticationMode = "login" | "signup";

export interface AuthenticationFormProps {
  mode: AuthenticationMode;
  onSuccess?: () => void | Promise<void>;
}

type SignupField = "passkeyName" | "terms" | "privacy";
type SignupFieldErrors = Partial<Record<SignupField, string>>;

function formatAuthenticationError(
  mode: AuthenticationMode,
  error: unknown,
): string {
  const message = error instanceof Error ? error.message : "";
  const normalizedError = (
    error instanceof Error ? `${error.name} ${error.message}` : String(error)
  ).toLowerCase();
  const isUnsupported =
    normalizedError.includes("notsupportederror") ||
    normalizedError.includes("not supported") ||
    normalizedError.includes("unsupported") ||
    normalizedError.includes("notavailable") ||
    normalizedError.includes("not available") ||
    normalizedError.includes("unavailable") ||
    normalizedError.includes("未対応") ||
    normalizedError.includes("利用できません") ||
    normalizedError.includes("サポートされていません");
  const wasCancelled =
    normalizedError.includes("cancel") ||
    normalizedError.includes("abort") ||
    normalizedError.includes("notallowed") ||
    normalizedError.includes("not allowed") ||
    message.includes("キャンセル");

  if (isUnsupported) {
    return mode === "login"
      ? "この環境ではパスキー認証を利用できません。対応ブラウザをご確認ください。"
      : "この環境ではパスキーを作成できません。対応ブラウザをご確認ください。";
  }

  if (mode === "login") {
    if (wasCancelled) {
      return "パスキー認証がキャンセルされました。もう一度お試しください。";
    }
    if (message && /[ぁ-んァ-ン一-龥]/.test(message)) {
      return message;
    }
    return "ログインに失敗しました。もう一度お試しください。";
  }

  if (wasCancelled) {
    return "パスキー作成がキャンセルされました。再度お試しください。";
  }
  if (message && /[ぁ-んァ-ン一-龥]/.test(message)) {
    return message;
  }
  return "アカウント作成に失敗しました。もう一度お試しください。";
}

export function AuthenticationForm({
  mode,
  onSuccess,
}: AuthenticationFormProps) {
  const { login, createAccount } = useAuth();
  const [passkeyName, setPasskeyName] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attemptError, setAttemptError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const isSubmittingRef = useRef(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const idPrefix = useId().replace(/:/g, "");
  const passkeyNameId = `${idPrefix}-passkey-name`;
  const termsId = `${idPrefix}-terms-accepted`;
  const privacyId = `${idPrefix}-privacy-accepted`;
  const errorId = `${idPrefix}-authentication-error`;
  const errorSummaryId = `${idPrefix}-validation-summary`;
  const passkeyNameErrorId = `${idPrefix}-passkey-name-error`;
  const termsErrorId = `${idPrefix}-terms-error`;
  const privacyErrorId = `${idPrefix}-privacy-error`;

  const clearFieldError = (field: SignupField) => {
    setFieldErrors((previous) => {
      if (previous[field] === undefined) return previous;

      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const updatePasskeyName = (value: string) => {
    setPasskeyName(value);
    clearFieldError("passkeyName");
  };

  const updateTermsAccepted = (checked: boolean) => {
    setTermsAccepted(checked);
    if (checked) clearFieldError("terms");
  };

  const updatePrivacyAccepted = (checked: boolean) => {
    setPrivacyAccepted(checked);
    if (checked) clearFieldError("privacy");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmittingRef.current) return;

    setAttemptError(null);

    if (mode === "signup") {
      const nextErrors: SignupFieldErrors = {};

      if (!passkeyName.trim()) {
        nextErrors.passkeyName = "パスキー名を入力してください。";
      }
      if (!termsAccepted) {
        nextErrors.terms = "利用規約への同意が必要です。";
      }
      if (!privacyAccepted) {
        nextErrors.privacy = "プライバシーポリシーへの同意が必要です。";
      }

      if (Object.keys(nextErrors).length > 0) {
        flushSync(() => setFieldErrors(nextErrors));
        errorSummaryRef.current?.focus();
        return;
      }

      setFieldErrors({});
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      if (mode === "signup") {
        await createAccount(passkeyName.trim());
      } else {
        await login();
      }
      await onSuccess?.();
    } catch (error) {
      setAttemptError(formatAuthenticationError(mode, error));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const fieldErrorMessages = Object.values(fieldErrors);

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4"
      aria-label={mode === "login" ? "ログイン" : "アカウント作成"}
      noValidate
    >
      {mode === "signup" && fieldErrorMessages.length > 0 && (
        <div
          id={errorSummaryId}
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="alert alert-error alert-soft text-base-content! text-base"
        >
          <div>
            <p className="font-semibold"><RubyText>入力内容を確認してください。</RubyText></p>
            <ul className="list-disc pl-5">
              {fieldErrorMessages.map((message) => (
                <li key={message}>
                  <RubyText>{message}</RubyText>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {mode === "signup" && (
        <>
          <div>
            <label
              htmlFor={passkeyNameId}
              className="block text-base font-medium mb-2"
            >
              <RubyText>パスキー名
            </RubyText></label>
            <input
              id={passkeyNameId}
              type="text"
              value={passkeyName}
              onChange={(event) => updatePasskeyName(event.target.value)}
              className="input w-full"
              placeholder="パスキー名を入力してください"
              maxLength={50}
              autoComplete="off"
              required
              disabled={isSubmitting}
              aria-invalid={fieldErrors.passkeyName ? "true" : undefined}
              aria-describedby={
                fieldErrors.passkeyName ? passkeyNameErrorId : undefined
              }
            />
            {fieldErrors.passkeyName && (
              <p id={passkeyNameErrorId} className="mt-1 text-base font-medium">
                <RubyText>{fieldErrors.passkeyName}</RubyText>
              </p>
            )}
          </div>

          <fieldset className="space-y-3">
            <legend className="text-base font-medium">
              <RubyText>利用規約とプライバシーポリシーへの同意
            </RubyText></legend>
            <label
              htmlFor={termsId}
              className="flex items-start gap-3 cursor-pointer"
            >
              <input
                id={termsId}
                type="checkbox"
                className="checkbox checkbox-primary mt-1"
                checked={termsAccepted}
                onChange={(event) => updateTermsAccepted(event.target.checked)}
                required
                disabled={isSubmitting}
                aria-invalid={fieldErrors.terms ? "true" : undefined}
                aria-describedby={fieldErrors.terms ? termsErrorId : undefined}
              />
              <span className="text-base">
                <RubyText><a
                  href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80019017cfc156b181e3"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  利用規約
                </a>
                に同意します
              </RubyText></span>
            </label>
            {fieldErrors.terms && (
              <p id={termsErrorId} className="text-base font-medium">
                <RubyText>{fieldErrors.terms}</RubyText>
              </p>
            )}
            <label
              htmlFor={privacyId}
              className="flex items-start gap-3 cursor-pointer"
            >
              <input
                id={privacyId}
                type="checkbox"
                className="checkbox checkbox-primary mt-1"
                checked={privacyAccepted}
                onChange={(event) => updatePrivacyAccepted(event.target.checked)}
                required
                disabled={isSubmitting}
                aria-invalid={fieldErrors.privacy ? "true" : undefined}
                aria-describedby={fieldErrors.privacy ? privacyErrorId : undefined}
              />
              <span className="text-base">
                <RubyText><a
                  href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80b2a6d4d045e850407c"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  プライバシーポリシー
                </a>
                に同意します
              </RubyText></span>
            </label>
            {fieldErrors.privacy && (
              <p id={privacyErrorId} className="text-base font-medium">
                <RubyText>{fieldErrors.privacy}</RubyText>
              </p>
            )}
          </fieldset>
        </>
      )}

      {attemptError && (
        <div
          id={errorId}
          className="alert alert-error alert-soft text-base-content! text-base"
          role="alert"
          aria-live="polite"
        >
          <p><RubyText>{attemptError}</RubyText></p>
        </div>
      )}

      <button
        type="submit"
        className="btn text-base btn-primary gap-0 min-h-[44px] w-full rounded-full dark:rounded-sm"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      ><RubyText>{mode === "login" ? "ログイン" : "アカウント作成"}</RubyText></button>
    </form>
  );
}
