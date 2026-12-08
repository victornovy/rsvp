"use client";

import Link from "next/link";
import { trackEvent } from "@/lib/analytics";

/** Link interno que registra um evento de analytics ao ser clicado. */
export function TrackedLink({
  href,
  evento,
  props,
  className,
  children,
}: {
  href: string;
  evento: string;
  props?: Record<string, string>;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={className} onClick={() => trackEvent(evento, props)}>
      {children}
    </Link>
  );
}
