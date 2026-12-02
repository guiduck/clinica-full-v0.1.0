type AdminIdentity = { email: string; role?: string; emailVerifiedAt?: Date | null; emailOwnershipVerifiedAt?: Date | null };

export function isAdminIdentity(user: AdminIdentity) {
  if (user.role === "admin") return true;
  if (!user.emailOwnershipVerifiedAt) return false;
  const allowed = (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(user.email.trim().toLowerCase());
}

