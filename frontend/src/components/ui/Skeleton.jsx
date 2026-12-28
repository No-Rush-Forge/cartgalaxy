export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-ink/8 dark:bg-paper/10 ${className}`}
    />
  );
}
