function Toggle({ checked, onChange, label, description, disabled = false, loading = false }) {
  const isBlocked = Boolean(disabled || loading);

  return (
    <div
      className={`flex items-center justify-between gap-4 transition-all duration-200 ${
        loading ? "pointer-events-none select-none opacity-55 blur-[1px]" : ""
      }`}
    >
      <div>
        <p className="text-sm font-medium text-ink dark:text-paper">{label}</p>
        {description && <p className="text-xs text-ink-light dark:text-paper/55">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={isBlocked}
        onClick={() => {
          if (isBlocked) return;
          onChange(!checked);
        }}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
          checked ? "bg-teal-500" : "bg-ink/15 dark:bg-paper/20"
        }`}
      >
        <span
          className={`absolute top-[2px] h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? "translate-x-[0px]" : "translate-x-[-20px]"
          }`}
        />
      </button>
    </div>
  );
}


export default Toggle