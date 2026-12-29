import { useId } from 'react';

interface CountryFlagProps {
  country: string;
  className?: string;
}

export function CountryFlag({ country, className = 'h-[15px] w-[22px]' }: CountryFlagProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `${uid}-flagclip`;

  const renderFlagContent = () => {
    switch (country) {
      case 'United States':
        return (
          <g>
            <rect width="30" height="20" fill="#ffffff" />
            {[0, 2, 4, 6, 8, 10, 12].map((i) => (
              <rect
                key={i}
                y={i * (20 / 13)}
                width="30"
                height={20 / 13}
                fill="#b22234"
              />
            ))}
            <rect width="12.6" height={20 * (7 / 13)} fill="#3c3b6e" />
            {[0, 1, 2, 3].map((row) =>
              [0, 1, 2, 3, 4].map((col) => (
                <circle
                  key={`${row}-${col}`}
                  cx={1.5 + col * 2.4}
                  cy={1.6 + row * 2.45}
                  r={0.52}
                  fill="#ffffff"
                />
              )),
            )}
          </g>
        );

      case 'United Kingdom':
        return (
          <g>
            <rect width="30" height="20" fill="#012169" />
            {/* White saltire */}
            <path d="M0 0 L30 20 M30 0 L0 20" stroke="#ffffff" strokeWidth="4.2" />
            {/* Red saltire */}
            <path d="M0 0 L30 20 M30 0 L0 20" stroke="#c8102e" strokeWidth="2" />
            {/* White cross */}
            <path d="M15 0 V20 M0 10 H30" stroke="#ffffff" strokeWidth="6" />
            {/* Red St George cross */}
            <path d="M15 0 V20 M0 10 H30" stroke="#c8102e" strokeWidth="3.4" />
          </g>
        );

      case 'Canada':
        return (
          <g>
            <rect width="30" height="20" fill="#ffffff" />
            <rect width="7.5" height="20" fill="#d80621" />
            <rect x="22.5" width="7.5" height="20" fill="#d80621" />
            {/* Crisp red maple leaf */}
            <path
              d="M15 3.1 L16.0 5.9 L17.9 5.3 L17.1 8.5 L19.2 7.5 L19.6 8.8 L21.7 8.8 L20.8 10.6 L21.4 11.4 L18.3 13.0 L18.7 14.3 L15.5 13.9 L15.5 17.2 L14.5 17.2 L14.5 13.9 L11.3 14.3 L11.7 13.0 L8.6 11.4 L9.2 10.6 L8.3 8.8 L10.4 8.8 L10.8 7.5 L12.9 8.5 L12.1 5.3 L14.0 5.9 Z"
              fill="#d80621"
            />
          </g>
        );

      case 'Australia':
        return (
          <g>
            <rect width="30" height="20" fill="#00008b" />
            {/* Union Jack canton */}
            <g transform="scale(0.5)">
              <rect width="30" height="20" fill="#012169" />
              <path d="M0 0 L30 20 M30 0 L0 20" stroke="#ffffff" strokeWidth="4.2" />
              <path d="M0 0 L30 20 M30 0 L0 20" stroke="#c8102e" strokeWidth="2" />
              <path d="M15 0 V20 M0 10 H30" stroke="#ffffff" strokeWidth="6" />
              <path d="M15 0 V20 M0 10 H30" stroke="#c8102e" strokeWidth="3.4" />
            </g>
            {/* Commonwealth Star */}
            <circle cx="7.5" cy="15" r="1.8" fill="#ffffff" />
            {/* Southern Cross */}
            <circle cx="22.5" cy="4.2" r="1.05" fill="#ffffff" />
            <circle cx="26.2" cy="8.2" r="0.95" fill="#ffffff" />
            <circle cx="19.2" cy="9.2" r="0.95" fill="#ffffff" />
            <circle cx="22.5" cy="15.4" r="1.15" fill="#ffffff" />
            <circle cx="24.6" cy="11.6" r="0.65" fill="#ffffff" />
          </g>
        );

      case 'France':
        return (
          <g>
            <rect width="10" height="20" fill="#0055a4" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ef4135" />
          </g>
        );

      case 'Ireland':
        return (
          <g>
            <rect width="10" height="20" fill="#169b62" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ff883e" />
          </g>
        );

      case 'Japan':
        return (
          <g>
            <rect width="30" height="20" fill="#ffffff" />
            <circle cx="15" cy="10" r="5.6" fill="#bc002d" />
          </g>
        );

      case 'Spain':
        return (
          <g>
            <rect width="30" height="20" fill="#aa151b" />
            <rect y="5" width="30" height="10" fill="#f1bf00" />
            {/* Simplified coat of arms */}
            <rect x="7" y="7.4" width="3.2" height="4.8" rx="1" fill="#aa151b" />
            <circle cx="8.6" cy="9.8" r="1.1" fill="#f1bf00" />
            <rect x="7.5" y="6.6" width="2.2" height="1.1" rx="0.4" fill="#d48806" />
          </g>
        );

      case 'Germany':
        return (
          <g>
            <rect width="30" height="6.67" fill="#111111" />
            <rect y="6.67" width="30" height="6.67" fill="#dd0000" />
            <rect y="13.34" width="30" height="6.66" fill="#ffce00" />
          </g>
        );

      case 'Italy':
        return (
          <g>
            <rect width="10" height="20" fill="#009246" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ce2b37" />
          </g>
        );

      case 'Brazil':
        return (
          <g>
            <rect width="30" height="20" fill="#009c3b" />
            <polygon points="15,2.4 26.8,10 15,17.6 3.2,10" fill="#ffdf00" />
            <circle cx="15" cy="10" r="4.1" fill="#002776" />
            <path d="M11.2 9.4 Q15 11.4 18.8 9.2" stroke="#ffffff" strokeWidth="1" fill="none" />
          </g>
        );

      case 'Mexico':
        return (
          <g>
            <rect width="10" height="20" fill="#006847" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ce1126" />
            <circle cx="15" cy="10" r="2.2" fill="#8b5a2b" />
            <circle cx="15" cy="10.6" r="1.2" fill="#2e7d32" />
          </g>
        );

      case 'India':
        return (
          <g>
            <rect width="30" height="6.67" fill="#ff9933" />
            <rect y="6.67" width="30" height="6.67" fill="#ffffff" />
            <rect y="13.34" width="30" height="6.66" fill="#138808" />
            <circle cx="15" cy="10" r="2.3" fill="none" stroke="#000080" strokeWidth="0.7" />
            <circle cx="15" cy="10" r="0.6" fill="#000080" />
          </g>
        );

      case 'Russia':
        return (
          <g>
            <rect width="30" height="6.67" fill="#ffffff" />
            <rect y="6.67" width="30" height="6.67" fill="#0039a6" />
            <rect y="13.34" width="30" height="6.66" fill="#d52b1e" />
          </g>
        );

      case 'Nigeria':
        return (
          <g>
            <rect width="10" height="20" fill="#008751" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#008751" />
          </g>
        );

      case 'Philippines':
        return (
          <g>
            <rect width="30" height="10" fill="#0038a8" />
            <rect y="10" width="30" height="10" fill="#ce1126" />
            <polygon points="0,0 13,10 0,20" fill="#ffffff" />
            <circle cx="4.5" cy="10" r="2" fill="#fcd116" />
          </g>
        );

      case 'South Korea':
        return (
          <g>
            <rect width="30" height="20" fill="#ffffff" />
            <circle cx="15" cy="10" r="4.6" fill="#cd2e3a" />
            <path d="M10.4 10 A4.6 4.6 0 0 0 19.6 10 A2.3 2.3 0 0 1 15 10 A2.3 2.3 0 0 0 10.4 10 Z" fill="#0047a0" />
            <g stroke="#111111" strokeWidth="1">
              <line x1="6.5" y1="4.5" x2="9.5" y2="6.5" />
              <line x1="20.5" y1="6.5" x2="23.5" y2="4.5" />
              <line x1="6.5" y1="15.5" x2="9.5" y2="13.5" />
              <line x1="20.5" y1="13.5" x2="23.5" y2="15.5" />
            </g>
          </g>
        );

      case 'China':
        return (
          <g>
            <rect width="30" height="20" fill="#de2910" />
            <circle cx="5.5" cy="5.5" r="2.2" fill="#ffde00" />
            <circle cx="9.6" cy="3.2" r="0.8" fill="#ffde00" />
            <circle cx="10.8" cy="5.2" r="0.8" fill="#ffde00" />
            <circle cx="10.4" cy="7.6" r="0.8" fill="#ffde00" />
            <circle cx="8.8" cy="9.2" r="0.8" fill="#ffde00" />
          </g>
        );

      case 'Saudi Arabia':
        return (
          <g>
            <rect width="30" height="20" fill="#006c35" />
            <rect x="7" y="7" width="16" height="2.4" rx="1" fill="#ffffff" opacity="0.9" />
            <line x1="7" y1="13" x2="23" y2="13" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        );

      default:
        return (
          <g>
            <rect width="30" height="20" fill="#2563eb" />
            <circle cx="15" cy="10" r="6" fill="none" stroke="#ffffff" strokeWidth="1.2" />
            <ellipse cx="15" cy="10" rx="2.8" ry="6" fill="none" stroke="#ffffff" strokeWidth="1" />
            <line x1="9" y1="10" x2="21" y2="10" stroke="#ffffff" strokeWidth="1" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 30 20"
      className={`inline-block shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.2)] ${className}`}
      role="img"
      aria-label={`${country} flag`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="30" height="20" rx="2" ry="2" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>{renderFlagContent()}</g>
    </svg>
  );
}
