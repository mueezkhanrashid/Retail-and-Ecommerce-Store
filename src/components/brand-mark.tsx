import { cn } from "@/lib/utils";

/**
 * BrandMark — the official OmniRetail logo mark (omni-ring + shopping bag).
 * Inline SVG so it renders crisply at any size and works in sandboxed previews.
 * Gradients use a unique id per instance to avoid collisions when several
 * marks appear on one page.
 */
let _uid = 0;

export function BrandMark({
  className,
  title = "OmniRetail",
}: {
  className?: string;
  title?: string;
}) {
  const id = `bm${++_uid}`;
  return (
    <svg
      viewBox="0 0 512 512"
      className={cn("size-full", className)}
      role="img"
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`${id}-brand`} x1="96" y1="80" x2="416" y2="432" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="48%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id={`${id}-bag`} x1="196" y1="196" x2="316" y2="344" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="55%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      {/* omni ring — the "O" */}
      <path
        d="M256 118 a138 138 0 1 1 -97.6 40.4"
        fill="none"
        stroke={`url(#${id}-brand)`}
        strokeWidth="34"
        strokeLinecap="round"
      />
      <circle cx="256" cy="118" r="17" fill="#6EE7B7" />
      {/* shopping bag */}
      <path
        d="M204 214 h104 a16 16 0 0 1 15.9 17.6 l-8.6 82 a22 22 0 0 1 -21.9 19.7 h-79.8 a22 22 0 0 1 -21.9 -19.7 l-8.6 -82 a16 16 0 0 1 15.9 -17.6 z"
        fill={`url(#${id}-bag)`}
      />
      <path
        d="M226 214 v-14 a30 30 0 0 1 60 0 v14"
        fill="none"
        stroke={`url(#${id}-bag)`}
        strokeWidth="15"
        strokeLinecap="round"
      />
      <circle cx="236" cy="262" r="7.5" fill="#03140d" />
      <circle cx="276" cy="262" r="7.5" fill="#03140d" />
    </svg>
  );
}

export default BrandMark;
