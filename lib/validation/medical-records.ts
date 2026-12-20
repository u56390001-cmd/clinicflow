import { z } from "zod";

export const medicalRecordsFilterSchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  patient: z.string().trim().max(64).optional().default(""),
  status: z.enum(["all", "completed", "cancelled", "no_show"]).optional().default("all"),
  visitType: z.enum(["all", "scheduled", "checked_in", "waiting", "in_consultation", "completed"]).optional().default("all"),
  abnormal: z.enum(["all", "abnormal", "normal"]).optional().default("all"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).default(""),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).default(""),
});

export type MedicalRecordsFilters = z.infer<typeof medicalRecordsFilterSchema>;

export function parseMedicalRecordsFilters(
  input: Record<string, string | string[] | undefined>,
): MedicalRecordsFilters {
  const pick = (key: string) => (typeof input[key] === "string" ? (input[key] as string) : undefined);
  const parsed = medicalRecordsFilterSchema.safeParse({
    q: pick("q"),
    patient: pick("patient"),
    status: pick("status"),
    visitType: pick("visitType"),
    abnormal: pick("abnormal"),
    from: pick("from"),
    to: pick("to"),
  });
  return parsed.success ? parsed.data : medicalRecordsFilterSchema.parse({});
}
