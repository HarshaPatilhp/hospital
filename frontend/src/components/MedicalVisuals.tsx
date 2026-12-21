import { motion } from 'framer-motion';

export function MedicalHeroVisual() {
  return (
    <div className="relative rounded-2xl border border-[var(--border)] bg-gradient-to-br from-[#0E1729] via-[#101B33] to-[#0B1324] p-6 overflow-hidden shadow-2xl">
      <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl pointer-events-none" />

      <svg viewBox="0 0 480 300" className="w-full h-auto relative z-10" aria-hidden="true">
        <defs>
          <linearGradient id="pulseGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.2" />
            <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="nodeGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>

        {/* Subtle Architectural Grid */}
        <g stroke="#1E2D47" strokeWidth="1">
          {[40, 100, 160, 220].map((y) => (
            <line key={y} x1="20" y1={y} x2="460" y2={y} strokeDasharray="4 4" />
          ))}
          {[80, 160, 240, 320, 400].map((x) => (
            <line key={x} x1={x} y1="20" x2={x} y2="270" strokeDasharray="4 4" />
          ))}
        </g>

        {/* Connected Hospital Network Nodes */}
        <g stroke="#3B82F6" strokeOpacity="0.4" strokeWidth="1.5">
          <line x1="240" y1="140" x2="110" y2="75" />
          <line x1="240" y1="140" x2="375" y2="80" />
          <line x1="240" y1="140" x2="115" y2="215" />
          <line x1="240" y1="140" x2="375" y2="210" />
        </g>

        {/* Animated Telemetry ECG Waveform */}
        <motion.path
          d="M 20 140 L 125 140 L 145 140 L 160 112 L 176 172 L 194 84 L 210 185 L 228 122 L 244 140 L 340 140 L 358 118 L 372 162 L 388 140 L 460 140"
          fill="none"
          stroke="url(#pulseGrad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="600"
          initial={{ strokeDashoffset: 450, opacity: 0.55 }}
          animate={{ strokeDashoffset: 0, opacity: 1 }}
          transition={{ duration: 2.2, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
        />

        {/* Core Hub */}
        <circle cx="240" cy="140" r="24" fill="#101827" stroke="url(#nodeGlow)" strokeWidth="2.5" />
        <path d="M234 140 H246 M240 134 V146" stroke="#22D3EE" strokeWidth="2.5" strokeLinecap="round" />

        {/* Peripheral Domain Badges */}
        {[
          { x: 110, y: 75, label: 'OPD / IPD' },
          { x: 375, y: 80, label: 'DIAGNOSTICS' },
          { x: 115, y: 215, label: 'PHARMACY' },
          { x: 375, y: 210, label: 'NURSING' },
        ].map((n) => (
          <g key={n.label}>
            <rect x={n.x - 48} y={n.y - 16} width="96" height="32" rx="8" fill="#172338" stroke="#2B3E5C" />
            <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="600">
              {n.label}
            </text>
          </g>
        ))}
      </svg>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-300 border-t border-white/10 pt-3">
        <span>Unified Clinical Network</span>
        <span className="text-cyan-300 font-medium">Role-Isolated &amp; Audited</span>
      </div>
    </div>
  );
}

export function InteractiveBarChart({
  data,
}: {
  data: { label: string; primaryValue: number; secondaryValue: number }[];
}) {
  const maxVal = Math.max(1, ...data.map((d) => d.primaryValue + d.secondaryValue));
  return (
    <div className="space-y-4">
      {data.map((d) => {
        const p1 = Math.round((d.primaryValue / maxVal) * 100);
        const p2 = Math.round((d.secondaryValue / maxVal) * 100);
        return (
          <div key={d.label} className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[var(--text-primary)]">{d.label}</span>
              <span className="text-[var(--text-secondary)]">
                {d.primaryValue} Appointments • {d.secondaryValue} Admissions
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-[var(--surface-elevated)] overflow-hidden flex">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(3, p1)}%` }}
                transition={{ duration: 0.5 }}
                className="h-full bg-[var(--primary)]"
              />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${p2}%` }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="h-full bg-[var(--accent)]"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
