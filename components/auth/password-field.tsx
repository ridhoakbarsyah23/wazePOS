"use client";

import { useState } from "react";

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
  disabled: boolean;
  error?: string;
  value?: string;
  onInput?: () => void;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
};

export const authInputClass =
  "h-11 w-full min-w-0 rounded-xl border border-[#cfd9d3] bg-white px-3.5 text-sm font-medium text-[#14201c] outline-none transition-colors duration-150 placeholder:font-normal placeholder:text-[#8d9b94] hover:border-[#9eb7aa] focus:border-[#147554] focus:ring-4 focus:ring-[#198760]/12 disabled:cursor-not-allowed disabled:bg-[#f4f7f5] disabled:opacity-60 motion-reduce:transition-none";

export const authPrimaryButtonClass =
  "flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#073d2f] px-5 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#147554] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#198760]/25 disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none";

function VisibilityIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[18px] fill-none stroke-current"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 10.7a2 2 0 0 0 2.7 2.7" />
      <path d="M9.9 4.2A10.8 10.8 0 0 1 12 4c5.5 0 9 5 9 5a15.5 15.5 0 0 1-2.1 2.6M6.6 6.6C4.4 8 3 10 3 10s3.5 5 9 5a9.7 9.7 0 0 0 3.4-.6" />
    </svg>
  ) : (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[18px] fill-none stroke-current"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12s3.5-5 9-5 9 5 9 5-3.5 5-9 5-9-5-9-5Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

export function PasswordField({
  id,
  name,
  label,
  placeholder,
  autoComplete,
  disabled,
  error,
  value,
  onInput,
  onChange,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [capsLockActive, setCapsLockActive] = useState(false);
  const errorId = `${id}-error`;
  const capsId = `${id}-caps-lock`;

  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-xs font-bold text-[#2b3b34]">
        {label}
      </label>
      <div className="relative min-w-0">
        <input
          id={id}
          className={`${authInputClass} pr-11 ${
            error ? "!border-red-400 !ring-4 !ring-red-100" : ""
          }`}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          placeholder={placeholder}
          disabled={disabled}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={
            [error ? errorId : "", capsLockActive ? capsId : ""].filter(Boolean).join(" ") ||
            undefined
          }
          onInput={onInput}
          onChange={onChange}
          onKeyUp={(event) => setCapsLockActive(event.getModifierState("CapsLock"))}
          onBlur={() => setCapsLockActive(false)}
        />
        <button
          type="button"
          className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-[#5f7068] transition-colors duration-150 hover:bg-[#edf6f1] hover:text-[#147554] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198760]/35 disabled:opacity-50"
          onClick={() => setVisible((current) => !current)}
          aria-label={
            visible ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`
          }
          aria-pressed={visible}
          disabled={disabled}
        >
          <VisibilityIcon visible={visible} />
        </button>
      </div>
      {error && (
        <span id={errorId} className="text-xs font-semibold text-red-600">
          {error}
        </span>
      )}
      {capsLockActive && (
        <span id={capsId} className="text-xs font-semibold text-amber-700">
          Caps Lock sedang aktif.
        </span>
      )}
    </div>
  );
}
