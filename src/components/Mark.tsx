export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <rect x="7" y="8" width="26" height="24" rx="6" stroke="currentColor" strokeWidth="2.3" />
      <path d="M13 16h14M13 21h10M13 26h7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
