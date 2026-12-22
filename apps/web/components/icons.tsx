// Энгийн inline SVG icon-ууд (гадны сан шаардахгүй).
type P = React.SVGProps<SVGSVGElement>;
const base = (p: P) => ({
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...p,
});

export const EyeIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const EyeOffIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M3 3l18 18" />
    <path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </svg>
);
export const ChatIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
  </svg>
);
export const HomeIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1Z" />
  </svg>
);
export const CommunityIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M14 4H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h1v3l4-3h4a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z" />
    <path d="M19 9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-4-3h-3" />
  </svg>
);
export const UserIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);
export const SendIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const PinIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);
export const ArrowUpIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);
export const SparkIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
  </svg>
);
export const BackIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
);
export const MaskIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <path d="M3 8c3-2 15-2 18 0 0 6-3 9-6 9-1.5 0-2-1.5-3-1.5S10.5 17 9 17c-3 0-6-3-6-9Z" />
    <circle cx="8.5" cy="10.5" r="1.2" />
    <circle cx="15.5" cy="10.5" r="1.2" />
  </svg>
);
export const StarIcon = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg aria-hidden="true" {...base(p)} fill={filled ? "currentColor" : "none"} strokeWidth={1.6}>
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z" />
  </svg>
);
export const GlobeIcon = (p: P) => (
  <svg aria-hidden="true" {...base(p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
  </svg>
);
