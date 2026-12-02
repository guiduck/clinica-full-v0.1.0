export type AssistantSettingsView = {
  enabled: boolean;
  phone: string | null;
  verified: boolean;
  jobs: { id: string; status: string; direction: string; createdAt: string; resultId: string | null }[];
  twilioReady: boolean;
  aiReady: boolean;
};

export type PairingCode = { sender: string; message: string; expiresAt?: string };
export type PairingStep = 1 | 2 | 3;
export type PairingNotice = { kind: "error" | "waiting"; message: string } | null;
