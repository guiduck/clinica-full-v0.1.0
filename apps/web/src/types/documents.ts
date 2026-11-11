export type PatientDocumentView = Readonly<{
  id: string;
  title: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  version?: number;
  rootId?: string | null;
  editable?: boolean;
  signable?: boolean;
  signed?: boolean;
  awaitingSignature?: boolean;
  archived?: boolean;
}>;

export type WatermarkView = Readonly<{ updatedAt: string }> | null;
export type IssuedReceiptView = Readonly<{ id: string; title: string; patientId: string; patientName: string; createdAt: string }>;
