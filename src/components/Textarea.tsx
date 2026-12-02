"use client";

import React from "react";

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Textarea({ label, error, helperText, className = "", id, ...props }: TextareaProps) {
  const textareaId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="input-group">
      {label && (
        <label htmlFor={textareaId} className="input-label">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        className={`textarea-field ${error ? "input-error" : ""} ${className}`}
        {...props}
      />
      {error && <p className="error-message">{error}</p>}
      {helperText && !error && (
        <p className="text-xs text-muted mt-0.5">{helperText}</p>
      )}
    </div>
  );
}