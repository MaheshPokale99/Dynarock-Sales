import type { Preferences } from "./preferences.js";
import type { SignatureDoc, UserRole, UserStatus } from "./user.model.js";

export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    status: UserStatus;
    signatureHtml: string;
    signatures: SignatureDoc[];
    defaultSignatureId: string | null;
    designation: string;
    phone: string;
    avatar: string;
    preferences: Preferences;
    invitedBy: string | null;
    lastLoginAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface UserWithSecret extends User {
    passwordHash: string | null;
    lockedUntil: Date | null;
}

export interface TeamMember extends Omit<User, "preferences" | "signatures"> {
    invite: { expiresAt: Date; expired: boolean } | null;
}

export interface Invitation {
    user: User;
    // Shown once; only its hash is stored.
    inviteUrl: string;
    expiresAt: Date;
}
