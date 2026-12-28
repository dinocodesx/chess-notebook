interface BrandLogoProps {
  size?: number;
  className?: string;
}

export default function BrandLogo({ size = 26, className = "" }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="5"
        y="5"
        width="502"
        height="502"
        rx="92"
        fill="#181818"
        stroke="rgba(128,128,128,0.28)"
        strokeWidth="10"
      />
      <rect x="44" y="44" width="212" height="212" rx="20" fill="#e9d8c0" />
      <rect x="256" y="44" width="212" height="212" rx="20" fill="#9c755a" />
      <rect x="44" y="256" width="212" height="212" rx="20" fill="#9c755a" />
      <rect x="256" y="256" width="212" height="212" rx="20" fill="#e9d8c0" />
      <g transform="translate(80, 68) scale(7.8)">
        <path
          d="M14 35c0-9 8-11 9-16l-7 4c-4 2-8-1-6-5l8-9 2-5 4 4c9 3 12 13 9 27z"
          fill="#fff"
          stroke="#222"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M10 35h25v5H10z"
          fill="#fff"
          stroke="#222"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="19" cy="14" r="1.2" fill="#222" />
      </g>
    </svg>
  );
}
