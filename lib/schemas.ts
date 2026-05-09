import { z } from 'zod';

/** Schema used by the public lead-intake webhook. All fields optional except phone. */
export const leadWebhookSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().min(7).max(20),
  email: z.string().trim().email().optional().or(z.literal('').transform(() => undefined)),
  tripType: z.enum(['ONE_WAY', 'ROUND_TRIP', 'AIRPORT', 'LOCAL']).optional(),
  pickupCity: z.string().trim().max(120).optional(),
  pickupAddress: z.string().trim().max(500).optional(),
  pickupLat: z.coerce.number().min(-90).max(90).optional(),
  pickupLng: z.coerce.number().min(-180).max(180).optional(),
  pickupPlaceId: z.string().max(200).optional(),
  dropCity: z.string().trim().max(120).optional(),
  dropAddress: z.string().trim().max(500).optional(),
  dropLat: z.coerce.number().min(-90).max(90).optional(),
  dropLng: z.coerce.number().min(-180).max(180).optional(),
  dropPlaceId: z.string().max(200).optional(),
  travelDate: z.string().trim().max(50).optional(),
  travelTime: z.string().trim().max(20).optional(),
  vehicleClass: z.enum(['HATCHBACK', 'SEDAN', 'ETIOS', 'SUV', 'INNOVA', 'CRYSTA']).optional(),
  passengers: z.coerce.number().int().min(1).max(20).optional(),
  notes: z.string().trim().max(2000).optional(),
  source: z.enum(['WEBSITE', 'TELEGRAM', 'WHATSAPP', 'PHONE', 'REFERRAL', 'GOOGLE', 'ANDROID_APP', 'OTHER']).optional(),
});

export type LeadWebhookInput = z.infer<typeof leadWebhookSchema>;

export const quoteRequestSchema = z.object({
  leadId: z.string().min(1),
  vehicleClass: z.enum(['HATCHBACK', 'SEDAN', 'ETIOS', 'SUV', 'INNOVA', 'CRYSTA']).optional(),
  ratePerKm: z.number().int().min(1).max(200).optional(),
  distanceKm: z.number().min(1).max(5000).optional(),
  toll: z.number().int().min(0).optional(),
  extra: z.number().int().min(0).optional(),
});

export const sendWhatsAppSchema = z.object({
  leadId: z.string().min(1),
  template: z.enum(['quote', 'booking_confirm', 'reminder', 'follow_up']),
});

export const reminderSchema = z.object({
  leadId: z.string().optional(),
  kind: z.enum(['CALLBACK', 'FOLLOW_UP', 'TRIP_REMINDER', 'PAYMENT', 'CUSTOM']).default('CALLBACK'),
  dueAt: z.string(), // ISO
  note: z.string().max(500).optional(),
});

export const updateLeadSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'QUOTED', 'CONFIRMED', 'ASSIGNED', 'IN_TRIP', 'COMPLETED', 'FOLLOW_UP', 'LOST']).optional(),
  name: z.string().max(120).optional(),
  notes: z.string().max(2000).optional(),
  lostReason: z.string().max(500).optional(),
  vehicleClass: z.enum(['HATCHBACK', 'SEDAN', 'ETIOS', 'SUV', 'INNOVA', 'CRYSTA']).optional(),
  travelDate: z.string().optional(),
  travelTime: z.string().max(20).optional(),
  pickupCity: z.string().max(120).optional(),
  pickupAddress: z.string().max(500).optional(),
  pickupLat: z.coerce.number().min(-90).max(90).optional(),
  pickupLng: z.coerce.number().min(-180).max(180).optional(),
  dropCity: z.string().max(120).optional(),
  dropAddress: z.string().max(500).optional(),
  dropLat: z.coerce.number().min(-90).max(90).optional(),
  dropLng: z.coerce.number().min(-180).max(180).optional(),
});
