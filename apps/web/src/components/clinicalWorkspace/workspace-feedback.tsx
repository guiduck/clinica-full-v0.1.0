import { Alert, AlertDescription } from "@/components/ui/alert";

export type WorkspaceFeedback = { ok: boolean; message: string } | null;
export function WorkspaceFeedbackMessage({ feedback }: { feedback: WorkspaceFeedback }) {
  if (!feedback) return null;
  return <div aria-live="polite"><Alert variant={feedback.ok ? "success" : "destructive"}><AlertDescription>{feedback.message}</AlertDescription></Alert></div>;
}
