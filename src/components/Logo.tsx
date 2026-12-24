import Link from "next/link";
import { useId } from "react";

export function LogoMark() {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 46 38" fill="none" aria-hidden="true" className="brand-mark">
      <defs>
        <linearGradient id={id} x1="8" y1="0" x2="24" y2="39" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff0a7"/><stop offset=".42" stopColor="#ffcf51"/><stop offset="1" stopColor="#e39a10"/>
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>
        <path d="M.5 7.5 14.2 16 23 1l8.8 15 13.7-8.5-6.1 19.6H6.6z"/>
        <path d="M7.6 30h30.8l-1.6 5.2H9.2z"/>
      </g>
      <path fill="#111214" d="M23 12.8 27 20l-4 4.6-4-4.6z"/>
      <path fill="#fce299" d="M.5 7.5 14.2 16l-2.7 3.5zM23 1l8.8 15 2.7 3.5z"/>
    </svg>
  );
}

export function Logo({ size = "md", asLink = true }: { size?: "sm" | "md" | "lg"; asLink?: boolean }) {
  const content = <span className={`brand brand-${size}`}><LogoMark /><span className="brand-word">PRIME<span>BET</span></span></span>;
  return asLink ? <Link href="/" aria-label="Prime Bet – Início" className="brand-link">{content}</Link> : content;
}
