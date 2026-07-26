// Juno's real Home identity — a soft, flat nature scene (pines, a birch, a
// mushroom, scattered flowers) filling the upper portion of the screen.
// Recreated closely by eye from the real app, not invented — see todo.md
// item 4 / the Home-screen brief.
export default function ForestIllustration() {
  return (
    <svg
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMax slice"
      className="h-full w-full"
      role="img"
      aria-label="A quiet forest clearing — pine trees, a birch tree, and wildflowers"
    >
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8FCBEA" />
          <stop offset="100%" stopColor="#CFE7F5" />
        </linearGradient>
        <linearGradient id="hillGradBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9FCB86" />
          <stop offset="100%" stopColor="#8DBE73" />
        </linearGradient>
        <linearGradient id="hillGradFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7FB863" />
          <stop offset="100%" stopColor="#6EA653" />
        </linearGradient>
      </defs>

      {/* sky */}
      <rect x="0" y="0" width="400" height="260" fill="url(#skyGrad)" />
      <circle cx="345" cy="55" r="26" fill="#FCE7A6" opacity="0.9" />

      {/* back hill */}
      <path d="M0,150 Q100,110 200,140 T400,120 V260 H0 Z" fill="url(#hillGradBack)" />

      {/* pine trees, left */}
      <g>
        <rect x="66" y="140" width="6" height="26" fill="#6B4A2F" />
        <path d="M69,70 L94,150 L44,150 Z" fill="#3E7A45" />
        <path d="M69,92 L90,150 L48,150 Z" fill="#487F4C" />
        <path d="M69,112 L86,150 L52,150 Z" fill="#548B58" />
      </g>
      <g>
        <rect x="106" y="150" width="6" height="24" fill="#6B4A2F" />
        <path d="M109,88 L130,158 L88,158 Z" fill="#3E7A45" />
        <path d="M109,106 L126,158 L92,158 Z" fill="#487F4C" />
        <path d="M109,124 L122,158 L96,158 Z" fill="#548B58" />
      </g>

      {/* tree stump, foreground left */}
      <ellipse cx="46" cy="176" rx="14" ry="6" fill="#8A5B34" />
      <rect x="34" y="164" width="24" height="14" rx="3" fill="#9C6B3E" />
      <ellipse cx="46" cy="164" rx="12" ry="5" fill="#B98249" />

      {/* birch tree, right of centre */}
      <ellipse cx="248" cy="96" rx="66" ry="52" fill="#5CA85E" opacity="0.95" />
      <ellipse cx="212" cy="112" rx="42" ry="34" fill="#6BB86A" opacity="0.95" />
      <ellipse cx="284" cy="108" rx="46" ry="36" fill="#4E9A52" opacity="0.95" />
      <path d="M246,120 L242,190 L254,190 L250,120 Z" fill="#EDE6D6" />
      <g stroke="#3A362C" strokeWidth="2.5" strokeLinecap="round">
        <path d="M244,132 h5" />
        <path d="M245,146 h6" />
        <path d="M244,160 h5" />
        <path d="M245,174 h6" />
      </g>
      <path d="M247,122 Q236,104 244,84" stroke="#EDE6D6" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M249,122 Q262,100 256,80" stroke="#EDE6D6" strokeWidth="6" fill="none" strokeLinecap="round" />

      {/* front hill / grass */}
      <path d="M0,190 Q120,160 240,186 T400,178 V260 H0 Z" fill="url(#hillGradFront)" />

      {/* mushroom */}
      <rect x="330" y="196" width="6" height="14" rx="2" fill="#F4EDDD" />
      <path d="M318,198 Q333,178 348,198 Q333,206 318,198 Z" fill="#C4453A" />
      <circle cx="326" cy="192" r="2.2" fill="#F4EDDD" />
      <circle cx="340" cy="190" r="2.6" fill="#F4EDDD" />
      <circle cx="333" cy="197" r="2" fill="#F4EDDD" />

      {/* rock */}
      <ellipse cx="298" cy="210" rx="16" ry="8" fill="#B9B2A0" />
      <ellipse cx="312" cy="213" rx="10" ry="6" fill="#A9A190" />

      {/* flowers, scattered along the bottom */}
      {[
        { x: 30, y: 232, c: "#F0A6C4" },
        { x: 58, y: 244, c: "#F6D35B" },
        { x: 90, y: 236, c: "#F0A6C4" },
        { x: 150, y: 248, c: "#F6D35B" },
        { x: 180, y: 238, c: "#EE93B6" },
        { x: 250, y: 244, c: "#F6D35B" },
        { x: 360, y: 234, c: "#F0A6C4" },
        { x: 380, y: 246, c: "#EE93B6" },
      ].map((f, i) => (
        <g key={i}>
          <path d={`M${f.x},${f.y + 12} L${f.x},${f.y}`} stroke="#4C8C5B" strokeWidth="2" strokeLinecap="round" />
          {[0, 72, 144, 216, 288].map((angle) => (
            <circle
              key={angle}
              cx={f.x + 4.5 * Math.cos((angle * Math.PI) / 180)}
              cy={f.y + 4.5 * Math.sin((angle * Math.PI) / 180)}
              r="3.4"
              fill={f.c}
            />
          ))}
          <circle cx={f.x} cy={f.y} r="2.4" fill="#FCE7A6" />
        </g>
      ))}
    </svg>
  );
}
