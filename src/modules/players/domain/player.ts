// The DB column is String — the enum is enforced at the application layer.
// A future migration can add a DB-level CHECK constraint if needed.
export type DominantSide = "DERECHA" | "REVES" | "AMBAS";

export type Player = {
  id: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  nickName: string | null;
  fullName: string | null;
  profileImageUrl: string | null;
  birthDate: Date | null;
  dominantSide: DominantSide | null;
  bio: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CreatePlayerData = {
  userId?: string;
  firstName: string;
  lastName: string;
  nickName?: string;
  fullName?: string;
  profileImageUrl?: string;
  birthDate?: Date;
  dominantSide?: DominantSide;
  bio?: string;
};
