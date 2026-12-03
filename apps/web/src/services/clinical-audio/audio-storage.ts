import { prisma } from "@/lib/prisma";
import { discardUncommittedObject } from "@/services/storage/r2-storage";

/** Keep the durable key until deletion succeeds, so maintenance can retry safely. */
export async function cleanupClinicalAudioObject(job: { id: string; userId: string; storageKey: string | null }) {
  if (!job.storageKey) return;
  try {
    await discardUncommittedObject(job.storageKey, job.userId);
  } catch (error) {
    const absent = error && typeof error === "object" && "code" in error && error.code === "ENOENT";
    if (!absent) return;
  }
  await prisma.clinicalAudioJob.updateMany({ where: { id: job.id, userId: job.userId, storageKey: job.storageKey }, data: { storageKey: null } });
}
