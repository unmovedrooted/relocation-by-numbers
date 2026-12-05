"use client";

/** Starts the calculator over: the same page without any figures in its address. Anything saved in the browser is kept. */
export default function ResetButton({ className }: { className: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => { if (window.confirm("Reset every field to its starting figure?")) window.location.assign(window.location.pathname); }}
    >
      Reset
    </button>
  );
}
