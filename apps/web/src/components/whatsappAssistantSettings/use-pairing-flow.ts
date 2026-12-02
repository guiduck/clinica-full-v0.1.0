"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkWhatsAppAssistantAction, pairWhatsAppAssistantAction } from "@/actions/whatsapp-assistant";
import { settingsContactSchema } from "@/utils/validators/settings";
import { PAIRING_ERROR, VERIFICATION_ERROR } from "./constants";
import type { PairingCode, PairingNotice, PairingStep } from "./types";
import { usePairingExpiry } from "./use-pairing-expiry";

const phoneSchema = settingsContactSchema.pick({ phone: true });

export function usePairingFlow() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<PairingStep>(1);
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [pairing, setPairing] = useState<PairingCode | null>(null);
  const [notice, setNotice] = useState<PairingNotice>(null);
  const [copied, setCopied] = useState(false);
  const [confirmedPhone, setConfirmedPhone] = useState<string | null | undefined>(undefined);
  const [pending, start] = useTransition();
  const expired = usePairingExpiry(pairing?.expiresAt);

  function changeOpen(value: boolean) {
    setOpen(value);
    if (!value) setConfirmedPhone(undefined);
  }

  function changeStep(value: PairingStep) {
    setNotice(null);
    setStep(value);
  }

  function generateCode() {
    setPhoneError("");
    setNotice(null);
    const parsed = phoneSchema.safeParse({ phone });
    if (!parsed.success) { setPhoneError("Informe seu telefone com DDD e 10 ou 11 dígitos, sem o código do país."); return; }
    if (!consent) { setNotice({ kind: "error", message: "Leia e aceite o processamento administrativo para continuar." }); return; }
    const form = new FormData();
    form.set("phone", parsed.data.phone);
    form.set("consent", "yes");
    start(async () => {
      try {
        const result = await pairWhatsAppAssistantAction(form);
        if (!result.ok) { setNotice({ kind: "error", message: result.message }); return; }
        setPairing(result.pairing);
        setCopied(false);
        setConfirmedPhone(undefined);
        setStep(3);
        router.refresh();
      } catch { setNotice({ kind: "error", message: PAIRING_ERROR }); }
    });
  }

  function verifyBinding() {
    setNotice(null);
    start(async () => {
      try {
        const result = await checkWhatsAppAssistantAction();
        if (!result.ok) { setNotice({ kind: "error", message: result.message }); return; }
        if (result.enabled && result.verified) {
          setConfirmedPhone(result.phone);
          router.refresh();
          return;
        }
        if (pairing?.expiresAt && new Date(pairing.expiresAt).getTime() <= Date.now()) {
          setNotice({ kind: "error", message: "O código expirou e o vínculo ainda não foi confirmado. Volte à etapa do número e gere outra mensagem de confirmação." });
          return;
        }
        setNotice({ kind: "waiting", message: "Ainda não recebemos a confirmação do seu número. Abra o WhatsApp, envie a mensagem preparada e depois verifique novamente. A entrega pode levar alguns instantes." });
      } catch { setNotice({ kind: "error", message: VERIFICATION_ERROR }); }
    });
  }

  async function copyMessage() {
    if (!pairing) return;
    setNotice(null);
    if (pairing.expiresAt && new Date(pairing.expiresAt).getTime() <= Date.now()) {
      setNotice({ kind: "error", message: "Este código expirou. Gere outra mensagem de confirmação antes de copiar." });
      return;
    }
    try {
      await navigator.clipboard.writeText(pairing.message);
      setCopied(true);
    } catch { setNotice({ kind: "error", message: "Não foi possível copiar automaticamente. Selecione a mensagem abaixo e copie pelo seu dispositivo." }); }
  }

  return { open, changeOpen, step, changeStep, phone, setPhone, consent, setConsent, phoneError, pairing, notice, copied, confirmedPhone, pending, expired, generateCode, verifyBinding, copyMessage };
}
