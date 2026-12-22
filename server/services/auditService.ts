import type { Db } from "../db/client";
import { adminAuditLog } from "../db/schema";

export async function audit(
  db: Db,
  adminId: string,
  action: string,
  targetType = "",
  targetId = "",
  details: Record<string, unknown> = {},
) {
  await db.insert(adminAuditLog).values({ adminId, action, targetType, targetId, details });
}
