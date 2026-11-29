import type { Role } from "@/lib/rbac";

// Mirrors the backend's serializeAdminUser() (admin/helpers/admin-auth.helpers.ts).
export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: string; // ISO
  passwordChangedAt: string | null; // ISO
}

export interface NewUserInput {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
}

export type UserUpdate = Partial<Omit<NewUserInput, "email">> & {
  email?: string;
};

// The backend also emails this to the user (see create.service.ts /
// create-bulk.service.ts / reset-password.service.ts) — it's handed back
// here too, once, so the admin doing this can see and copy it immediately
// rather than wait on the email, and so there's still a way to get it to
// them if `emailQueued` comes back false (send failed).
export interface TemporaryPassword {
  email: string;
  temporaryPassword: string;
  emailQueued: boolean;
}
