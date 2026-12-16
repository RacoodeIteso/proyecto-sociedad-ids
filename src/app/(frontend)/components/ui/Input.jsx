// R-05 / H-05: Before — repeated input and textarea components used duplicated Tailwind classes.
// After — reusable Input and Textarea components centralize base styles, variants, and sizes.

import { useId } from "react";

export function Input({
  label,
  id,
  className = "",
  wrapperClassName = "",
  ...props
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[#FFFAEA] mb-1.5">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full px-4 py-3 rounded-xl bg-[#FFFAEA]/10 border border-[#9FA1FF]/30 text-[#FFFAEA] placeholder-[#FFFAEA]/50 focus:outline-none focus:border-[#9FA1FF] transition-colors ${className}`.trim()}
        {...props}
      />
    </div>
  );
}

export function Textarea({
  label,
  id,
  className = "",
  wrapperClassName = "",
  ...props
}) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={textareaId} className="block text-sm font-medium text-[#FFFAEA] mb-1.5">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        className={`w-full px-4 py-3 rounded-xl bg-[#FFFAEA]/10 border border-[#9FA1FF]/30 text-[#FFFAEA] placeholder-[#FFFAEA]/50 focus:outline-none focus:border-[#9FA1FF] transition-colors resize-y ${className}`.trim()}
        {...props}
      />
    </div>
  );
}
