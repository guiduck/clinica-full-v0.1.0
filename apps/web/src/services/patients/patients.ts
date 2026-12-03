import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import type { ParsedPatientInput } from "@/utils/validators/patient";
import { normalizeCpf, normalizePhone } from "./normalization";
import type { Prisma } from "@prisma/client";
import { encryptSensitiveValue } from "@/lib/security/encryption";

export async function createPatient(userId: string, input: ParsedPatientInput, client: Pick<Prisma.TransactionClient, "patient"> = prisma) {
  const normalizedPhone = normalizePhone(input.phone);
  const normalizedCpf = normalizeCpf(input.cpf);

  const duplicate = await client.patient.findFirst({
    where: {
      userId,
      OR: [
        {
          normalizedPhone
        },
        ...(normalizedCpf
          ? [
              {
                normalizedCpf
              }
            ]
          : [])
      ]
    }
  });

  if (duplicate) {
    throw new DomainError("DUPLICATE", "Ja existe um paciente com este telefone ou CPF.");
  }

  return client.patient.create({
    data: {
      userId,
      name: input.name,
      phone: input.phone,
      normalizedPhone,
      email: input.email ?? null,
      cpf: input.cpf || null,
      normalizedCpf,
      birthDate: input.birthDate ? new Date(`${input.birthDate}T12:00:00.000Z`) : null,
      notes: null,
      chiefComplaint: null,
      encryptedProfileNotes: input.notes || input.chiefComplaint ? encryptSensitiveValue({ notes: input.notes ?? "", chiefComplaint: input.chiefComplaint ?? "" }) : null,
      whatsappConsent: input.whatsappConsent,
      emailConsent: input.emailConsent ?? false,
      addressZipCode: input.addressZipCode || null,
      addressStreet: input.addressStreet || null,
      addressNumber: input.addressNumber || null,
      addressComplement: input.addressComplement || null,
      addressCity: input.addressCity || null,
      addressState: input.addressState || null,
      emergencyContactName: input.emergencyContactName || null,
      emergencyContactPhone: input.emergencyContactPhone || null,
      emergencyContactRelationship: input.emergencyContactRelationship || null,
      status: input.status ?? "ativo"
    },
    include: {
      financialProfile: true
    }
  });
}

export async function getPatient(userId: string, patientId: string) {
  const patient = await prisma.patient.findFirst({
    where: {
      id: patientId,
      userId
    },
    include: {
      financialProfile: true,
      financeEntries: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      },
      appointments: {
        orderBy: {
          startsAt: "asc"
        },
        include: {
          notifications: {
            orderBy: {
              createdAt: "desc"
            },
            take: 1
          }
        }
      }
    }
  });

  if (!patient) {
    throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
  }

  return patient;
}

type PatientStatusFilter = "ativo" | "inativo" | "arquivado";

export async function searchPatients(
  userId: string,
  query = "",
  status?: PatientStatusFilter,
) {
  const normalizedQuery = query.trim();
  const digits = normalizedQuery.replace(/\D/g, "");

  return prisma.patient.findMany({
    where: {
      userId,
      ...(status ? { status } : {}),
      ...(normalizedQuery
        ? {
            OR: [
              {
                name: {
                  contains: normalizedQuery,
                  mode: "insensitive"
                }
              },
              {
                email: {
                  contains: normalizedQuery,
                  mode: "insensitive"
                }
              },
              ...(digits
                ? [
                    {
                      normalizedPhone: {
                        contains: digits
                      }
                    },
                    {
                      normalizedCpf: {
                        contains: digits
                      }
                    }
                  ]
                : [])
            ]
          }
        : {})
    },
    orderBy: {
      createdAt: "desc"
    },
    include: {
      financialProfile: true
    },
    take: 50
  });
}
