interface SidebarToggleButtonProps {
  open: boolean;
  onClick: () => void;
  className?: string;
}

export default function SidebarToggleButton({
  open,
  onClick,
  className = "btn flex w-[38px] items-center justify-center px-0",
}: SidebarToggleButtonProps) {
  return (
    <button
      type="button"
      className={className}
      aria-label={open ? "Hide sidebar" : "Show sidebar"}
      title={open ? "Hide sidebar ([)" : "Show sidebar ([)"}
      onClick={onClick}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M9 3v18" />
      </svg>
    </button>
  );
}
