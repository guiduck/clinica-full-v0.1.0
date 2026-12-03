"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import { PatientAnamneseTab, PatientClinicalRecordTab } from "@/components/patients/patient-clinical-tabs";
import { useAppointmentComposer } from "@/components/appointmentComposer";
import { PatientDocumentsTab } from "@/components/patients/patient-documents-tab";
import { CapabilityNotice } from "@/components/feedback/capability-notice";
import { DiscardConfirmation } from "@/components/feedback/discard-confirmation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AppointmentStatusBadge } from "@/components/appointmentStatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDiscardConfirmation } from "@/hooks/use-discard-confirmation";
import { formatBrazilianDate, formatStatusLabel, formatTime24 } from "@/utils/formatters";
import {
  FinanceEntryControls,
  FinanceEntryDialog,
} from "@/components/financeEntryEditor";
import type { FinanceEntryView } from "@/types/finance";
import type { AnamneseDraft } from "@/utils/validators/clinical-drafts";
import type { PatientDocumentView } from "@/types/documents";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";
import type { PatientGeneralNotesView } from "@/types/patient-general-notes";
import { ClinicalWorkspace, ClinicalFollowupCard } from "@/components/clinicalWorkspace";
import { PatientGeneralNotes } from "@/components/patientGeneralNotes";

type AppointmentView = { id: string; startsAt: string; endsAt: string; status: string; type: string };
type PatientView = {
  id: string; name: string; phone: string; email: string | null; cpf: string | null;
  addressZipCode?: string | null; addressStreet?: string | null; addressNumber?: string | null;
  addressComplement?: string | null; addressCity?: string | null; addressState?: string | null;
  emergencyContactName?: string | null; emergencyContactPhone?: string | null; emergencyContactRelationship?: string | null;
  birthDate: string | null; notes: string | null; whatsappConsent: boolean; emailConsent: boolean;
  status: string; financialComplete: boolean; defaultSessionPriceCents: number | null;
  financeEntries?: FinanceEntryView[];
  appointments: AppointmentView[];
};
type Tab = "geral" | "anamnese" | "agenda" | "prontuario" | "financeiro" | "documentos" | "sessoes";
type ClinicalRecordView = { anamnesis: AnamneseDraft; evolutions: Array<{ id: string; appointmentId: string | null; occurredAt: string; mood: number | null; revision?: number; free: string; subjective: string; objective: string; assessment: string; plan: string }> };
const tabs: { key: Tab; label: string }[] = [
  { key: "geral", label: "Geral" }, { key: "anamnese", label: "Anamnese" },
  { key: "agenda", label: "Agenda" }, { key: "prontuario", label: "Prontuário" },
  { key: "financeiro", label: "Financeiro" }, { key: "documentos", label: "Documentos" },
  { key: "sessoes", label: "Transcrições e IA" },
];
const unavailable = { key: "patients.profile-save", mode: "unavailable", title: "Edição cadastral indisponível neste atalho", message: "A alteração dos dados cadastrais ainda não está disponível neste atalho. Queixa, notas, prontuário e documentos possuem seus próprios controles de salvamento.", affectedAction: "save" } as const;
const whatsappUnavailable = { key: "patients.profile-whatsapp", mode: "unavailable", title: "Envios pelo WhatsApp", message: "Use a página Mensagens para acompanhar conversas e programar envios pelo número do aplicativo. Este atalho não envia mensagens.", affectedAction: "send" } as const;
const archiveUnavailable = { ...unavailable, key: "patients.profile-archive", title: "Arquivamento indisponível", message: "O arquivamento do paciente ainda não está disponível neste atalho. Nenhum cadastro foi alterado." } as const;
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";

export function PatientProfileView({ patient, clinicalRecord = { anamnesis: {}, evolutions: [] }, initialTab = "geral", documents = [], storageReady = false, clinicalWorkspace, generalNotes, initialAppointmentId }: { patient: PatientView; clinicalRecord?: ClinicalRecordView; initialTab?: Tab; documents?: PatientDocumentView[]; storageReady?: boolean; clinicalWorkspace?: ClinicalWorkspaceView; generalNotes?: PatientGeneralNotesView; initialAppointmentId?: string }) {
  const router = useRouter();
  const [tab, setTab] = React.useState<Tab>(initialTab);
  const [hasUnsavedDraft, setHasUnsavedDraft] = React.useState(false);
  const discard = useDiscardConfirmation(hasUnsavedDraft);
  const handleDirtyChange = React.useCallback((dirty: boolean) => setHasUnsavedDraft(dirty), []);
  const selectTab = (value: string) => {
    const next = value as Tab;
    if (next === tab) return;
    discard.requestDiscard(() => {
      setHasUnsavedDraft(false);
      setTab(next);
      router.replace(`/pacientes/${patient.id}?tab=${next}`, { scroll: false });
    });
  };
  return (
    <div className="app-page space-y-6">
      <Link href="/pacientes" onClick={(event) => { if (hasUnsavedDraft) { event.preventDefault(); discard.requestDiscard(() => router.push("/pacientes")); } }} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Pacientes</Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4"><Avatar className="size-14"><AvatarFallback className="bg-brand-soft text-lg font-semibold text-primary">{initials(patient.name)}</AvatarFallback></Avatar><div><div className="flex items-center gap-2"><h1 className="text-3xl font-bold">{patient.name}</h1><Badge tone={patient.status === "ativo" ? "success" : "muted"}>{formatStatusLabel(patient.status)}</Badge></div></div></div>
        <div className="flex gap-2"><CapabilityNotice descriptor={whatsappUnavailable} trigger={<Button variant="outline"><MessageCircle className="size-4" />WhatsApp</Button>} /><CapabilityNotice descriptor={archiveUnavailable} trigger={<Button variant="outline"><Trash2 className="size-4" />Arquivar</Button>} /></div>
      </header>
      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList className="max-w-full justify-start overflow-x-auto">{tabs.map((item) => <TabsTrigger key={item.key} value={item.key}>{item.label}</TabsTrigger>)}</TabsList>
        <TabsContent value="geral"><div className="space-y-6">{clinicalWorkspace && <ClinicalFollowupCard patientId={patient.id} view={clinicalWorkspace} onOpen={() => selectTab("sessoes")} />}<GeneralTab patient={patient} generalNotes={generalNotes} onDirtyChange={handleDirtyChange} /></div></TabsContent>
        <TabsContent value="anamnese"><PatientAnamneseTab patientId={patient.id} initialDraft={clinicalRecord.anamnesis} onDirtyChange={handleDirtyChange} /></TabsContent>
        <TabsContent value="agenda"><AgendaTab patient={patient} /></TabsContent>
        <TabsContent value="prontuario"><PatientClinicalRecordTab patientId={patient.id} appointments={patient.appointments} initialEvolutions={clinicalRecord.evolutions} onDirtyChange={handleDirtyChange} /></TabsContent>
        <TabsContent value="financeiro"><FinanceTab patient={patient} /></TabsContent>
        <TabsContent value="documentos"><PatientDocumentsTab patientId={patient.id} patientName={patient.name} documents={documents} storageReady={storageReady} onDirtyChange={handleDirtyChange} /></TabsContent>
        <TabsContent value="sessoes">{clinicalWorkspace && <ClinicalWorkspace patientId={patient.id} initialView={clinicalWorkspace} initialAppointmentId={initialAppointmentId} onDirtyChange={handleDirtyChange} />}</TabsContent>
      </Tabs>
      <DiscardConfirmation open={discard.open} onCancel={discard.cancelDiscard} onConfirm={discard.confirmDiscard} />
    </div>
  );
}

function GeneralTab({ patient, generalNotes, onDirtyChange }: { patient: PatientView; generalNotes?: PatientGeneralNotesView; onDirtyChange?: (dirty: boolean) => void }) {
  const address = [
    [patient.addressStreet, patient.addressNumber].filter(Boolean).join(", "),
    patient.addressComplement,
    [patient.addressCity, patient.addressState].filter(Boolean).join("/") ,
    patient.addressZipCode,
  ].filter(Boolean).join(" · ");
  const emergencyContact = [patient.emergencyContactName, patient.emergencyContactRelationship, patient.emergencyContactPhone].filter(Boolean).join(" · ");
  return <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
    <div className="space-y-6">
      <Card className="p-6"><div className="mb-5 flex justify-between"><h2 className="font-semibold">Contato, identificação e endereço</h2><CapabilityNotice descriptor={unavailable} trigger={<Button variant="ghost" size="icon" aria-label="Editar paciente"><Edit3 className="size-4" /></Button>} /></div><div className="grid gap-6 sm:grid-cols-2"><div className="space-y-4"><Info icon={Mail} label="E-mail" value={patient.email ?? "Não informado"} /><Info icon={Phone} label="Telefone" value={patient.phone} /><Info icon={FileText} label="CPF" value={patient.cpf ?? "Não informado"} /><Info icon={Calendar} label="Nascimento" value={patient.birthDate ? formatBrazilianDate(patient.birthDate) : "Não informado"} /></div><div className="space-y-4"><Info icon={MapPin} label="Endereço" value={address || "Nenhum endereço cadastrado."} /><Info icon={Phone} label="Contato de emergência" value={emergencyContact || "Não informado"} /></div></div></Card>
      {generalNotes && <PatientGeneralNotes patientId={patient.id} initialValue={generalNotes} onDirtyChange={onDirtyChange} />}
    </div>
    <div className="space-y-6">
      <Card className="p-6"><h2 className="mb-5 font-semibold">Comunicação</h2><Consent label="WhatsApp" granted={patient.whatsappConsent} /><Consent label="E-mail" granted={patient.emailConsent} /><div className="mt-5 border-t pt-4 text-sm"><span className="text-muted-foreground">Convênio:</span> Particular</div></Card>
    </div>
  </div>;
}

function AgendaTab({ patient }: { patient: PatientView }) {
  const { openAppointmentComposer } = useAppointmentComposer();
  const now = new Date();
  const upcoming = patient.appointments.filter((item) => new Date(item.startsAt) >= now);
  const past = patient.appointments.filter((item) => new Date(item.startsAt) < now);
  return <section className="space-y-6" aria-labelledby="patient-agenda-heading">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 id="patient-agenda-heading" className="font-semibold">Agenda do paciente</h2>
        <p className="mt-1 text-sm text-muted-foreground">Agende uma sessão única ou uma sequência semanal com quantidade definida.</p>
      </div>
      <Button onClick={() => openAppointmentComposer({ patientId: patient.id })}><Plus className="size-4" />Agendar sessão</Button>
    </header>
    <AppointmentList patientId={patient.id} title="Próximas sessões" items={upcoming} empty="Nenhuma sessão futura." />
    <AppointmentList patientId={patient.id} title="Sessões anteriores" items={past} empty="Nenhuma sessão anterior." />
  </section>;
}
function AppointmentList({ patientId, title, items, empty }: { patientId: string; title: string; items: AppointmentView[]; empty: string }) { return <Card className="p-6"><h2 className="mb-4 font-semibold">{title}</h2>{items.length ? <ul className="divide-y">{items.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{formatBrazilianDate(item.startsAt)} · {formatTime24(item.startsAt)}–{formatTime24(item.endsAt)}</p><p className="text-xs text-muted-foreground">{item.type}</p></div><div className="flex flex-wrap items-center gap-3"><AppointmentStatusBadge status={item.status} /><Button asChild variant="outline" size="sm"><Link href={`/pacientes/${patientId}?tab=sessoes&appointmentId=${item.id}`}>Transcrição e resumo</Link></Button></div></li>)}</ul> : <p className="py-6 text-sm text-muted-foreground">{empty}</p>}</Card>; }

function FinanceTab({ patient }: { patient: PatientView }) {
  const value = patient.defaultSessionPriceCents ? (patient.defaultSessionPriceCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "R$ 0,00";
  const entries = patient.financeEntries ?? [];
  const [editingEntry, setEditingEntry] = React.useState<FinanceEntryView | null>(null);
  const paid = entries.filter((entry) => entry.type === "receita" && entry.status === "efetivado").reduce((sum, entry) => sum + entry.valueCents, 0);
  const open = entries.filter((entry) => entry.type === "receita" && entry.status === "previsto").reduce((sum, entry) => sum + entry.valueCents, 0);
  const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return <div className="space-y-6">
    <div className="grid gap-4 sm:grid-cols-3"><Metric label="Total pago" value={money(paid)} /><Metric label="Em aberto" value={money(open)} /><Metric label="Valor por sessão" value={value} /></div>
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Histórico financeiro</h2><p className="text-sm text-muted-foreground">Lançamentos relacionados ao paciente</p></div><div className="flex gap-2"><Button asChild variant="outline"><Link href={`/pacientes/${patient.id}/financeiro?focus=payment`}><Wallet className="size-4" />Dados de pagamento</Link></Button><Button asChild><Link href={`/financeiro?new=receita&patientId=${patient.id}`}><Plus className="size-4" />Novo lançamento</Link></Button></div></div>
      {entries.length ? <ul className="mt-5 divide-y">{entries.map((entry) => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{entry.description}</p><p className="text-xs text-muted-foreground">{formatBrazilianDate(entry.date)} · {entry.category} · {formatStatusLabel(entry.status)}</p></div><div className="flex items-center gap-3"><strong className={entry.type === "receita" ? "text-income" : "text-expense"}>{money(entry.valueCents)}</strong><FinanceEntryControls entry={entry} onEdit={() => setEditingEntry(entry)} /></div></li>)}</ul> : <p className="py-14 text-center text-sm text-muted-foreground">Nenhum lançamento para este paciente.</p>}
    </Card>
    <FinanceEntryDialog open={editingEntry !== null} onOpenChange={(next) => !next && setEditingEntry(null)} initialType={editingEntry?.type ?? "receita"} patients={[{ id: patient.id, name: patient.name }]} defaultPatientId={patient.id} entry={editingEntry} />
  </div>;
}

function Info({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) { return <div className="flex gap-3"><Icon className="mt-0.5 size-4 text-muted-foreground" /><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-sm">{value}</p></div></div>; }
function Consent({ label, granted }: { label: string; granted: boolean }) { return <div className="mb-4 flex items-center justify-between"><span className="flex items-center gap-2 text-sm">{granted ? <CheckCircle2 className="size-4 text-success" /> : <ShieldCheck className="size-4 text-muted-foreground" />}{label}</span><span className="text-xs">{granted ? "Autorizado" : "Não autorizado"}</span></div>; }
function Metric({ label, value }: { label: string; value: string }) { return <Card className="p-5"><p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-income">{value}</p></Card>; }
