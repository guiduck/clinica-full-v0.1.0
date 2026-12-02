import Link from "next/link";
import { Wallet } from "lucide-react";
import { APP_NAVIGATION_ITEMS } from "@/constants/app-shell";
import { cn } from "@/lib/utils";
import { isActiveNavigationPath } from "@/utils/app-shell/navigation";

const BOTTOM_NAVIGATION_ITEMS = [
  ...APP_NAVIGATION_ITEMS,
  { href: "/financeiro", label: "Financeiro", icon: Wallet },
] as const;

export function BottomNavigation({ path }: { path: string }) {
  return (
    <nav
      aria-label="Navegação inferior"
      className="fixed inset-x-0 bottom-0 z-40 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-5 border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {BOTTOM_NAVIGATION_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActiveNavigationPath(path, item.href) ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground hover:bg-interaction-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
            isActiveNavigationPath(path, item.href) && "text-primary",
          )}
        >
          <item.icon aria-hidden="true" className="size-5" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
