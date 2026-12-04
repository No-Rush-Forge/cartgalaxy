
const getSocialUrl = (platform, value) => {
  const input = String(value || "").trim();

  if (!input) return "";

  if (platform === "whatsapp") {
    if (/^https?:\/\//i.test(input)) return input;

    if (/^(wa\.me|api\.whatsapp\.com)\//i.test(input)) {
      return `https://${input}`;
    }

    const phoneNumber = input.replace(/\D/g, "");

    return phoneNumber
      ? `https://wa.me/${phoneNumber}`
      : "";
  }

  if (/^https?:\/\//i.test(input)) return input;

  return `https://${input.replace(/^\/+/, "")}`;
};

// Social icons using inline SVG.
// No lucide-react imports are required.
const SocialIcons = {
  whatsapp: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.6 4.1 1.6 5.9L.2 24l6.4-1.7a11.8 11.8 0 0 0 5.5 1.4h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.2-6.1-3.5-8.4ZM12.1 21.7c-1.7 0-3.4-.5-4.8-1.3l-.4-.2-3.8 1 1-3.7-.3-.4a9.8 9.8 0 1 1 8.3 4.6Zm5.4-7.3c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.5-1.7-1.7-2-.2-.3 0-.5.1-.6l.5-.6c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.1 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3Z" />
    </svg>
  ),

  instagram: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),

  facebook: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.6V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.3H7.6V13h2.7v8h3.2Z" />
    </svg>
  ),

  website: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
    </svg>
  ),

  youtube: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z" />
    </svg>
  ),
};

const SOCIAL_PLATFORMS = [
  { key: "whatsapp", label: "WhatsApp" },
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "website", label: "Website" },
  { key: "youtube", label: "YouTube" },
];

export function SocialLinks({ contactLinks }) {
  const links = SOCIAL_PLATFORMS.map((platform) => ({
    ...platform,
    url: getSocialUrl(platform.key, contactLinks?.[platform.key]),
  })).filter((platform) => platform.url);

  if (links.length === 0) return null;

  return (
    <section className="py-8">
      <div className="container">
        <div className="text-center">
          <h2 className="font-display text-lg font-semibold text-ink dark:text-paper">
            Connect With Us
          </h2>

          <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
            Follow us and stay connected.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {links.map(({ key, label, url }) => (
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-ink/10 bg-white text-ink transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-600 dark:border-paper/15 dark:bg-paper/5 dark:text-paper dark:hover:border-teal-400 dark:hover:bg-teal-500/10"
              >
                <span className="h-5 w-5">
                  {SocialIcons[key]}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
