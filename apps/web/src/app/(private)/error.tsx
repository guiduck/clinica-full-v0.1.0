"use client";

import { RouteError } from "@/components/routeError";

export default function PrivatePageError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError {...props} />;
}
