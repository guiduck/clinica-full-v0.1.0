"use client";

import { RouteError } from "@/components/routeError";

export default function AdminError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="px-4 py-12"><RouteError {...props} /></div>;
}
