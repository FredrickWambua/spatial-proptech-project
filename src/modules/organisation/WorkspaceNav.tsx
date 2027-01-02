"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/workspace", label: "Projects" },
  { href: "/workspace/leads", label: "Enquiries" },
  { href: "/workspace/team", label: "Team" },
  { href: "/", label: "Public map" },
];

export function WorkspaceNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace" className="-mb-3 flex basis-full gap-5 overflow-x-auto text-sm">
      {LINKS.map(({ href, label }) => {
        const current =
          pathname === href ||
          (href === "/workspace" && pathname.startsWith("/workspace/projects"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="border-b-2 border-transparent py-2 whitespace-nowrap text-muted-foreground hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
