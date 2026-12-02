import { z } from "zod";
import { DOC_TYPES, IMAGE_TYPES, MAX_CAR_YEAR, MAX_FILE_BYTES, UPLOADS, type UploadKind } from "@/lib/apply/constants";

const phone = z.string().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\+63|63|0)9\d{9}$/, "Enter a valid mobile number, like 09XX XXX XXXX."));

export const applicationSchema = z.object({
  vehicle_type: z.enum(["car", "motorcycle"]).default("car"),
  car_type: z.string().trim().min(1).max(80).default("Sedan"),
  engine_cc: z.preprocess((value) => value === "" || value == null ? undefined : value, z.coerce.number().int().min(50).max(2000).optional()),
  helmets_included: z.coerce.number().int().min(0).max(2).default(0),
  preferred_plan: z.string().regex(/^[a-z][a-z0-9_]{1,30}$/).default("starter"),
  full_name: z.string().trim().min(2, "Enter your full name.").max(100),
  phone,
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  address: z.string().trim().max(200).optional(),
  car_make: z.string().trim().min(2, "Enter the car make.").max(50),
  car_model: z.string().trim().min(1, "Enter the car model.").max(50),
  car_year: z.coerce.number().int().min(1990, "Enter a valid year.").max(MAX_CAR_YEAR),
  plate_number: z.string().trim().min(3, "Enter the plate number.").max(12).transform((v) => v.toUpperCase()),
  seats: z.coerce.number().int().min(1).max(20),
  transmission: z.enum(["manual", "automatic", "semi-automatic"]),
  fuel_type: z.enum(["gasoline", "diesel", "hybrid", "electric"]),
  offers_self_drive: z.boolean(), offers_with_driver: z.boolean(),
  daily_rate_self_drive: z.preprocess((value) => value === "" || value == null ? undefined : value, z.coerce.number().positive("Enter a daily rate.").optional()),
  daily_rate_with_driver: z.preprocess((value) => value === "" || value == null ? undefined : value, z.coerce.number().positive("Enter a daily rate.").optional()),
  pickup_location: z.string().trim().min(3, "Enter the pickup location.").max(200),
  notes: z.string().trim().max(500).optional(), agree: z.literal(true),
}).superRefine((v, ctx) => {
  if (v.vehicle_type === "motorcycle") {
    if (!["Scooter", "Standard", "Adventure", "Big bike"].includes(v.car_type)) ctx.addIssue({ code: "custom", path: ["car_type"], message: "Choose a motorcycle type." });
    if (!["gasoline", "electric"].includes(v.fuel_type)) ctx.addIssue({ code: "custom", path: ["fuel_type"], message: "Choose gasoline or electric for a motorcycle." });
    if (v.seats > 2) ctx.addIssue({ code: "custom", path: ["seats"], message: "Motorcycles can have 1 or 2 passengers." });
    if (v.offers_with_driver) ctx.addIssue({ code: "custom", path: ["offers_with_driver"], message: "Motorcycles are self-drive only." });
  } else {
    if (!["Sedan", "SUV", "MPV", "Van", "Pickup", "Coupe", "Other"].includes(v.car_type)) ctx.addIssue({ code: "custom", path: ["car_type"], message: "Choose a vehicle type." });
    if (v.seats > 20) ctx.addIssue({ code: "custom", path: ["seats"], message: "Enter a valid number of seats." });
    if (v.helmets_included !== 0) ctx.addIssue({ code: "custom", path: ["helmets_included"], message: "Cars cannot include motorcycle helmets." });
  }
  if (!v.offers_self_drive && !v.offers_with_driver) ctx.addIssue({ code: "custom", path: ["offers_self_drive"], message: "Choose at least one way to rent your vehicle." });
  if (v.offers_self_drive && !v.daily_rate_self_drive) ctx.addIssue({ code: "custom", path: ["daily_rate_self_drive"], message: "Enter a daily rate." });
  if (v.offers_with_driver && !v.daily_rate_with_driver) ctx.addIssue({ code: "custom", path: ["daily_rate_with_driver"], message: "Enter a daily rate." });
});
export type ApplicationInput = z.input<typeof applicationSchema>;
const uploadMetaSchema=z.object({kind:z.enum(UPLOADS),name:z.string().min(1).max(255),type:z.string(),size:z.number().int().positive().max(MAX_FILE_BYTES),path:z.string().optional()});
export const applicationUploadsSchema=z.array(uploadMetaSchema).min(1).max(13).superRefine((files,ctx)=>{
  const count=(kind:UploadKind)=>files.filter(file=>file.kind===kind).length;
  if(count("selfie_id")!==1)ctx.addIssue({code:"custom",message:"Add exactly one selfie with your ID."});
  if(count("car_photos")>8)ctx.addIssue({code:"custom",message:"Choose no more than 8 vehicle photos."});
  for(const kind of ["orcr","license","valid_id","payment_qr"] as const)if(count(kind)>1)ctx.addIssue({code:"custom",message:`Choose no more than one ${kind} file.`});
  for(const file of files){const allowed=file.kind==="orcr"||file.kind==="license"||file.kind==="valid_id"?DOC_TYPES:IMAGE_TYPES;const error=checkFile(file,allowed);if(error)ctx.addIssue({code:"custom",message:error});}
});
export function checkFile(file: Pick<File, "name" | "type" | "size">, allowed: readonly string[]) {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const extensionTypes: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };
  if (!allowed.includes(file.type) || extensionTypes[ext ?? ""] !== file.type) return "This file type is not allowed.";
  if (file.size > 5 * 1024 * 1024) return "This file is bigger than 5MB.";
  return null;
}
