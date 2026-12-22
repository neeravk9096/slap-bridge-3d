export function TitleEmblem() {
  return (
    <svg
      viewBox="0 0 640 165"
      className="w-full max-w-[440px] sm:max-w-[520px] h-auto select-none pointer-events-none float-banner drop-shadow-[0_10px_22px_rgba(15,23,42,0.55)]"
      role="img"
      aria-label="Slap Bridge 3D"
    >
      <defs>
        <filter id="hardShadow" x="-10%" y="-10%" width="125%" height="135%">
          <feDropShadow dx="0" dy="7" stdDeviation="0" floodColor="#0f172a" floodOpacity="0.9" />
        </filter>
      </defs>

      {/* Playful slap starburst behind left side */}
      <g transform="translate(88, 68) rotate(-14)" opacity="0.95">
        <polygon
          points="0,-48 12,-18 44,-22 22,4 38,34 8,20 -18,44 -14,12 -46,2 -18,-14 -26,-44 0,-22"
          fill="#facc15"
          stroke="#0f172a"
          strokeWidth="6"
          strokeLinejoin="round"
        />
      </g>

      {/* Giant Cartoon Slap Hand Accent */}
      <g transform="translate(556, 66) rotate(18)">
        <ellipse cx="0" cy="0" rx="28" ry="34" fill="#ef4444" stroke="#0f172a" strokeWidth="6" />
        <ellipse cx="-24" cy="4" rx="10" ry="18" transform="rotate(-24 -24 4)" fill="#ef4444" stroke="#0f172a" strokeWidth="5" />
        <rect x="-20" y="28" width="40" height="16" rx="6" fill="#fef08a" stroke="#0f172a" strokeWidth="5" />
        <path d="M-8 -18 C-2 -24, 10 -22, 12 -10" fill="none" stroke="#fecaca" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* Main bold wordmark: SLAP */}
      <g filter="url(#hardShadow)">
        <text
          x="320"
          y="78"
          textAnchor="middle"
          fontFamily="ui-rounded, 'Trebuchet MS', system-ui, sans-serif"
          fontWeight="900"
          fontSize="74"
          letterSpacing="3"
          fill="#fef08a"
          stroke="#0f172a"
          strokeWidth="12"
          paintOrder="stroke fill"
        >
          SLAP
        </text>
      </g>

      {/* Sub-wordmark: BRIDGE + 3D badge */}
      <g filter="url(#hardShadow)">
        <text
          x="292"
          y="134"
          textAnchor="middle"
          fontFamily="ui-rounded, 'Trebuchet MS', system-ui, sans-serif"
          fontWeight="900"
          fontSize="56"
          letterSpacing="2"
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="11"
          paintOrder="stroke fill"
        >
          BRIDGE
        </text>
        <g transform="translate(432, 92) rotate(8)">
          <rect x="0" y="0" width="76" height="46" rx="11" fill="#06b6d4" stroke="#0f172a" strokeWidth="6" />
          <text
            x="38"
            y="33"
            textAnchor="middle"
            fontFamily="ui-rounded, 'Trebuchet MS', system-ui, sans-serif"
            fontWeight="900"
            fontSize="30"
            fill="#fef08a"
            stroke="#0f172a"
            strokeWidth="4"
            paintOrder="stroke fill"
          >
            3D
          </text>
        </g>
      </g>
    </svg>
  );
}
