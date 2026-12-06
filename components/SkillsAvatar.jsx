// Illustrated avatar at the centre of the Skills constellation. Flat SVG drawn from
// Vince's portrait; the background follows the theme through CSS variables
// (--sk-av-bg1 / --sk-av-bg2 in app/globals.css).
const SKIN = '#d79c6e';
const SKIN_SH = '#bd8158';
const HAIR = '#1d1917';
const HAIR_HI = '#3a312c';
const TOP = '#2b2a2e';
const ORANGE = '#e2983d';

export default function SkillsAvatar({ title = 'Illustrated avatar of Vince' }) {
  return (
    <svg className="sk-avatar" viewBox="0 0 240 240" role="img" aria-label={title}>
      <defs>
        <radialGradient id="sk-av-bg" cx="50%" cy="38%" r="70%">
          <stop offset="0" style={{ stopColor: 'var(--sk-av-bg1)' }} />
          <stop offset="1" style={{ stopColor: 'var(--sk-av-bg2)' }} />
        </radialGradient>
        <clipPath id="sk-av-clip">
          <circle cx="120" cy="120" r="120" />
        </clipPath>
      </defs>
      <g clipPath="url(#sk-av-clip)">
        <rect width="240" height="240" fill="url(#sk-av-bg)" />
        <circle cx="120" cy="120" r="92" fill="none" stroke={ORANGE} strokeWidth="1.5" opacity="0.35" />

        {/* shoulders, neck and collar */}
        <path d="M22 244 C26 206 56 186 96 179 L144 179 C184 186 214 206 218 244 Z" fill={TOP} />
        <path d="M104 148 L104 186 Q120 197 136 186 L136 148 Z" fill={SKIN} />
        <path d="M104 150 L136 150 L136 166 Q120 178 104 166 Z" fill={SKIN_SH} />
        <path d="M101 176 L120 199 L106 210 L88 185 Z" fill={ORANGE} />
        <path d="M139 176 L120 199 L134 210 L152 185 Z" fill={ORANGE} />
        <path d="M120 199 L114 207 L120 240 L126 207 Z" fill="#1f1e21" />

        {/* ears and face */}
        <ellipse cx="80" cy="119" rx="9" ry="13" fill={SKIN} />
        <ellipse cx="160" cy="119" rx="9" ry="13" fill={SKIN} />
        <ellipse cx="81" cy="120" rx="4" ry="7" fill={SKIN_SH} />
        <ellipse cx="159" cy="120" rx="4" ry="7" fill={SKIN_SH} />
        <path d="M82 104 C82 74 158 74 158 104 L157 124 C155 150 139 168 120 170 C101 168 85 150 83 124 Z" fill={SKIN} />

        {/* hair: short sides, textured top swept to the right */}
        <path
          d="M80 114 C75 90 80 64 98 53 C103 47 112 45 118 46 C124 42 134 43 140 47 C152 50 162 60 164 78 C166 92 164 104 161 114 C159 104 157 97 153 91 C149 86 143 84 136 84 C130 84 124 86 118 85 C112 85 106 87 100 90 C93 93 87 100 83 114 Z"
          fill={HAIR}
        />
        <path d="M98 53 C101 47 107 44 113 45 L106 51 Z M140 47 C148 47 156 52 160 59 L149 53 Z" fill={HAIR} />
        <g fill="none" stroke={HAIR_HI} strokeLinecap="round">
          <path d="M100 72 Q112 62 128 61" strokeWidth="2.4" opacity="0.8" />
          <path d="M122 56 Q138 54 150 64" strokeWidth="2.4" opacity="0.8" />
          <path d="M112 76 Q124 70 138 72" strokeWidth="1.8" opacity="0.55" />
        </g>

        {/* brows, eyes, nose, cheeks */}
        <g fill="none" stroke={HAIR} strokeWidth="4.2" strokeLinecap="round">
          <path d="M93 104 Q103 98 113 102" />
          <path d="M127 102 Q137 98 147 104" />
        </g>
        <path d="M96 117 Q103 110 110 117 Q103 120 96 117 Z" fill="#231c19" />
        <path d="M130 117 Q137 110 144 117 Q137 120 130 117 Z" fill="#231c19" />
        <circle cx="105" cy="115" r="1.3" fill="#fff" opacity="0.9" />
        <circle cx="139" cy="115" r="1.3" fill="#fff" opacity="0.9" />
        <path d="M119 121 Q114 133 117 137 Q120 139.5 124 137" fill="none" stroke={SKIN_SH} strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="94" cy="135" rx="8" ry="5" fill={ORANGE} opacity="0.2" />
        <ellipse cx="146" cy="135" rx="8" ry="5" fill={ORANGE} opacity="0.2" />

        {/* smile */}
        <path d="M104 145 Q120 150 136 145 Q131 161 120 161 Q109 161 104 145 Z" fill="#7a2c22" />
        <path d="M105.6 146 Q120 150.6 134.4 146 L133.2 149.6 Q120 153.6 106.8 149.6 Z" fill="#fff" />
        <path d="M111 157 Q120 154.5 129 157 Q125 160.6 120 160.6 Q115 160.6 111 157 Z" fill="#c4574a" opacity="0.8" />
      </g>
      <circle cx="120" cy="120" r="118.5" fill="none" stroke={ORANGE} strokeWidth="3" />
    </svg>
  );
}
