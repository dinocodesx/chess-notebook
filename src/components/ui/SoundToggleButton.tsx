interface SoundToggleButtonProps {
  soundOn: boolean | number;
  onToggle?: () => void;
}

export default function SoundToggleButton({
  soundOn,
  onToggle,
}: SoundToggleButtonProps) {
  const isOn = Boolean(soundOn);
  return (
    <button
      type="button"
      className="btn flex min-h-[34px] w-[36px] flex-none items-center justify-center px-0"
      aria-label={isOn ? "Mute sounds" : "Enable sounds"}
      aria-pressed={isOn}
      title={isOn ? "Sounds on (click to mute)" : "Sounds off (click to enable)"}
      onClick={onToggle}
    >
      {isOn ? (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      ) : (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="23" y1="9" x2="17" y2="15" />
          <line x1="17" y1="9" x2="23" y2="15" />
        </svg>
      )}
    </button>
  );
}
