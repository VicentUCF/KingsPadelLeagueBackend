export type GlobalRole = "ADMIN" | "USER";

export type UserGlobalRole = {
  id: string;
  userId: string;
  role: GlobalRole;
  createdAt: Date;
};

export type User = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  isActive: boolean;
  globalRoles: GlobalRole[];
  createdAt: Date;
  updatedAt: Date;
};

export type CreateUserData = {
  email: string;
  username: string;
  displayName: string;
};

export type UpsertUserData = {
  email: string;
  displayName: string;
};
