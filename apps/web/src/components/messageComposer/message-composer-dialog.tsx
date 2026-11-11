"use client";

import * as React from "react";
import { CalendarClock, ExternalLink, Mail, MessageCircle } from "lucide-react";
import { scheduleMessageAction } from "@/actions/messages";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { buildWhatsAppWebUrl, getWhatsAppTemplateDefinition, getWhatsAppTemplateEditableFields, whatsappMessageTemplates, type WhatsAppTemplateKey, WHATSAPP_RENDERED_BODY_MAX_LENGTH } from "@/constants/whatsapp-message-templates";
import { cn } from "@/lib/utils";
import type { MessageChannelView, MessagePatientOption } from "@/types/messages";
import { scheduledMessageSchema } from "@/utils/validators/scheduled-message";
import { getWhatsAppTemplateDefaults, resolveWhatsAppTemplateValues } from "@/utils/whatsapp/template-values";
import { TemplateVariableFields } from "./template-variable-fields";
import { useMessageAppointments } from "./use-message-appointments";

type ComposerMode = "whatsapp-template" | "whatsapp-link" | "email";

function defaultScheduleValue() {
  const date = new Date(Date.now() + 5 * 60 * 1000);
  date.setSeconds(0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function MessageComposerDialog({ open, onOpenChange, patients, professionalName, defaultPatientId, initialChannel, templateSchedulingAvailable = true }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patients: MessagePatientOption[];
  professionalName: string;
  defaultPatientId?: string;
  initialChannel: MessageChannelView;
  templateSchedulingAvailable?: boolean;
}) {
  const [patientId, setPatientId] = React.useState(defaultPatientId ?? "");
  const [mode, setMode] = React.useState<ComposerMode>(initialChannel === "email" ? "email" : "whatsapp-template");
  const [delivery, setDelivery] = React.useState("scheduled");
  const [templateKey, setTemplateKey] = React.useState<WhatsAppTemplateKey>("personal_message");
  const [overrides, setOverrides] = React.useState<Record<string, string>>({});
  const [appointmentId, setAppointmentId] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [emailBody, setEmailBody] = React.useState("");
  const [manualBody, setManualBody] = React.useState("");
  const [scheduledAt, setScheduledAt] = React.useState(defaultScheduleValue);
  const [result, setResult] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = React.useTransition();

  const patient = patients.find((item) => item.id === patientId);
  const template = getWhatsAppTemplateDefinition(templateKey)!;
  const isTemplateMode = mode === "whatsapp-template";
  const isManualSend = mode === "whatsapp-link" || (isTemplateMode && delivery === "link");
  const needsAppointment = isTemplateMode && template.variableKeys.includes("appointmentDate");
  const { appointments, error: appointmentsError } = useMessageAppointments(open && needsAppointment, patientId);
  const defaultAppointment = appointments.find((item) => {
    if (templateKey === "appointment_canceled") return item.status === "cancelada";
    return item.status !== "cancelada" && item.status !== "recusada";
  });
  const appointment = appointments.find((item) => item.id === appointmentId) ?? defaultAppointment ?? appointments[0];
  const defaults = getWhatsAppTemplateDefaults(patient?.name ?? "", professionalName, appointment);
  const values = resolveWhatsAppTemplateValues(template, defaults, overrides);
  const fields = getWhatsAppTemplateEditableFields(template);
  const preview = template.render(values);
  const freeTextBudget = Math.max(0, WHATSAPP_RENDERED_BODY_MAX_LENGTH - template.render({ ...values, freeText: "" }).length);
  const isTemplateComplete = fields.every((field) => {
    const value = values[field.key] ?? "";
    return (!field.required || value.length > 0) && value.length <= field.maxLength;
  }) && preview.length <= WHATSAPP_RENDERED_BODY_MAX_LENGTH;
  const canUseEmail = Boolean(patient?.email && patient.emailConsent);
  const canUseWhatsApp = Boolean(patient?.phone && patient.whatsappConsent);
  const isChannelUnavailable = Boolean(patient && ((mode === "email" && !canUseEmail) || (mode !== "email" && !canUseWhatsApp)));
  const updateVariable = (key: string, value: string) => setOverrides((current) => ({ ...current, [key]: value }));

  const changePatient = (id: string) => {
    setPatientId(id);
    setAppointmentId("");
    setOverrides({});
    setResult(null);
  };
  const changeTemplate = (key: string) => {
    setTemplateKey(key as WhatsAppTemplateKey);
    setOverrides({});
    setResult(null);
  };
  const submitScheduled = () => {
    const date = new Date(scheduledAt);
    if (Number.isNaN(date.getTime())) {
      setResult({ ok: false, message: "Escolha uma data e hora válidas." });
      return;
    }
    const channel: MessageChannelView = mode === "email" ? "email" : "whatsapp";
    const parsed = scheduledMessageSchema.safeParse({
      patientId, channel,
      subject: channel === "email" ? subject : undefined,
      body: channel === "email" ? emailBody : undefined,
      templateKey: channel === "whatsapp" ? templateKey : undefined,
      templateValues: channel === "whatsapp" ? values : undefined,
      scheduledFor: date.toISOString(),
    });
    if (!parsed.success) {
      setResult({ ok: false, message: parsed.error.issues[0]?.message ?? "Revise os campos." });
      return;
    }
    startTransition(async () => {
      const next = await scheduleMessageAction(parsed.data);
      setResult(next);
      if (next.ok) onOpenChange(false);
    });
  };
  const openWhatsAppWeb = () => {
    const text = isTemplateMode ? preview : manualBody;
    if (!patient || !canUseWhatsApp || !text.trim()) return;
    window.open(buildWhatsAppWebUrl(patient.phone, text), "_blank", "noopener,noreferrer");
    setResult({ ok: true, message: "Confirme o envio na janela do WhatsApp. A abertura do link não confirma a entrega." });
  };
  const customizeForWhatsAppWeb = () => {
    setManualBody(preview);
    setMode("whatsapp-link");
    setResult(null);
  };

  let primaryDisabled = pending || !patientId || isChannelUnavailable;
  if (mode === "email") primaryDisabled ||= !subject.trim() || !emailBody.trim() || !scheduledAt;
  if (isTemplateMode) primaryDisabled ||= !isTemplateComplete || (!isManualSend && (!scheduledAt || !templateSchedulingAvailable));
  if (mode === "whatsapp-link") primaryDisabled ||= !manualBody.trim();
  let primaryLabel = "Programar envio";
  if (pending) primaryLabel = "Programando...";
  if (isManualSend) primaryLabel = "Abrir WhatsApp Web";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Enviar mensagem</DialogTitle>
          <DialogDescription>Escolha um modelo ou escreva uma mensagem para enviar manualmente pelo WhatsApp.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Paciente</Label>
            <Select value={patientId} onValueChange={changePatient}>
              <SelectTrigger aria-label="Paciente"><SelectValue placeholder="Selecione o paciente" /></SelectTrigger>
              <SelectContent>{patients.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Tabs value={mode} onValueChange={(value) => { setMode(value as ComposerMode); setResult(null); }}>
            <TabsList className="grid h-auto w-full grid-cols-3">
              <TabsTrigger className="whitespace-normal" value="whatsapp-template"><MessageCircle className="size-4 shrink-0" /> Modelos</TabsTrigger>
              <TabsTrigger className="whitespace-normal" value="whatsapp-link"><ExternalLink className="size-4 shrink-0" /> Mensagem livre</TabsTrigger>
              <TabsTrigger value="email"><Mail className="size-4" /> E-mail</TabsTrigger>
            </TabsList>
          </Tabs>
          {isChannelUnavailable && <p className="rounded-lg bg-warning/10 p-3 text-sm text-warning">Este paciente não possui contato ou consentimento válido para o canal escolhido.</p>}
          {isTemplateMode && (
            <>
              <div className="space-y-1.5">
                <Label>Modelo de mensagem</Label>
                <Select value={templateKey} onValueChange={changeTemplate}>
                  <SelectTrigger aria-label="Modelo de mensagem"><SelectValue /></SelectTrigger>
                  <SelectContent>{whatsappMessageTemplates.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>)}</SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{template.description} O texto fixo é preservado; edite apenas as variáveis.</p>
              </div>
              <div className="space-y-1.5">
                <Label>Forma de envio</Label>
                <Select value={delivery} onValueChange={setDelivery}>
                  <SelectTrigger aria-label="Forma de envio"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="scheduled">Programar envio automático</SelectItem>
                    <SelectItem value="link">Abrir no WhatsApp Web</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {!templateSchedulingAvailable && !isManualSend && <p role="status" className="rounded-lg bg-muted p-3 text-sm">O envio automático dos modelos ainda não está disponível. Você pode escolher “Abrir no WhatsApp Web”.</p>}
              {needsAppointment && appointments.length > 0 && (
                <div className="space-y-1.5">
                  <Label>Preencher com uma consulta</Label>
                  <Select value={appointment?.id ?? ""} onValueChange={(id) => { setAppointmentId(id); setOverrides((current) => ({ freeText: current.freeText ?? "" })); }}>
                    <SelectTrigger className="min-w-0 [&>span]:truncate" aria-label="Preencher com uma consulta"><SelectValue /></SelectTrigger>
                    <SelectContent>{appointments.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}
              {needsAppointment && appointmentsError && <p role="status" className="text-sm text-muted-foreground">{appointmentsError}</p>}
              {needsAppointment && patientId && appointments.length === 0 && !appointmentsError && <p className="text-xs text-muted-foreground">Se não houver consulta para preencher os dados, abra “Conferir ou sobrescrever variáveis” e informe a data e o horário.</p>}
              <TemplateVariableFields fields={template.editableFields.filter((field) => field.key === "freeText")} values={{ ...values, freeText: overrides.freeText ?? "" }} onChange={updateVariable} freeTextMaxLength={freeTextBudget} />
              <details className="rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-medium">Conferir ou sobrescrever variáveis</summary>
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-muted-foreground">Nomes vêm do cadastro; data, horário e tipo vêm da consulta selecionada. Você pode alterar os valores somente nesta mensagem. Sem consulta, preencha os campos manualmente.</p>
                  <TemplateVariableFields fields={fields.filter((field) => field.key !== "freeText")} values={values} onChange={updateVariable} freeTextMaxLength={freeTextBudget} />
                  <Button variant="outline" size="sm" onClick={() => setOverrides((current) => ({ freeText: current.freeText ?? "" }))}>Restaurar dados automáticos</Button>
                </div>
              </details>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Prévia da mensagem</p>
                <p aria-label="Prévia da mensagem" className="whitespace-pre-wrap text-sm">{preview}</p>
                <p className={cn("mt-2 text-right text-xs", preview.length > WHATSAPP_RENDERED_BODY_MAX_LENGTH ? "text-destructive" : "text-muted-foreground")}>{preview.length}/{WHATSAPP_RENDERED_BODY_MAX_LENGTH.toLocaleString("pt-BR")}</p>
              </div>
              <Button className="h-auto w-full whitespace-normal py-3" variant="outline" onClick={customizeForWhatsAppWeb}>Personalizar texto completo para WhatsApp Web</Button>
            </>
          )}
          {mode === "whatsapp-link" && (
            <div className="space-y-1.5">
              <Label htmlFor="whatsapp-link-body">Mensagem livre</Label>
              <Textarea id="whatsapp-link-body" value={manualBody} onChange={(event) => setManualBody(event.target.value)} rows={7} maxLength={2000} placeholder="Escreva qualquer mensagem para abrir no WhatsApp." />
              <p className="text-right text-xs text-muted-foreground">{manualBody.length}/2000</p>
            </div>
          )}
          {isManualSend && <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">O link abre o WhatsApp conectado neste dispositivo e usa o número dessa conta. Confirme o envio lá. Ele não é programado pela Clínica Full e não aparece automaticamente como enviado no inbox.</p>}
          {mode === "email" && (
            <>
              <div className="space-y-1.5"><Label htmlFor="message-subject">Assunto</Label><Input id="message-subject" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={160} /></div>
              <div className="space-y-1.5">
                <Label htmlFor="message-body">Mensagem</Label>
                <Textarea id="message-body" value={emailBody} onChange={(event) => setEmailBody(event.target.value)} rows={7} maxLength={2000} />
                <p className="text-right text-xs text-muted-foreground">{emailBody.length}/2000</p>
              </div>
            </>
          )}
          {!isManualSend && (
            <div className="space-y-1.5">
              <Label htmlFor="message-scheduled-at">Enviar em</Label>
              <div className="relative"><CalendarClock className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="message-scheduled-at" type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className="pl-9" /></div>
            </div>
          )}
          {result && <p role="status" className={cn("rounded-lg p-3 text-sm", result.ok ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive")}>{result.message}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={isManualSend ? openWhatsAppWeb : submitScheduled} disabled={primaryDisabled}>{primaryLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
