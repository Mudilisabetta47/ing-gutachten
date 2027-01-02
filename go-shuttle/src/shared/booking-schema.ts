/** Validation shared by the booking UI, the public API and the partner API. */
import { z } from 'zod';

export const geoPointSchema = z.object({
  address: z.string().trim().min(3).max(300),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  placeId: z.string().max(300).optional(),
});

const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'datetime');

export const quoteRequestSchema = z.object({
  tripType: z.enum(['one_way', 'return', 'hourly']),
  pickup: geoPointSchema,
  dropoff: geoPointSchema.nullable(),
  stops: z.array(geoPointSchema).max(5).default([]),
  /** Europe/Berlin wall-clock time. */
  pickupAt: localDateTime,
  returnAt: localDateTime.nullable().default(null),
  durationHours: z.number().int().min(1).max(24).nullable().default(null),
  passengers: z.number().int().min(1).max(60),
  luggage: z.number().int().min(0).max(80),
  extras: z.array(z.object({ code: z.string().max(40), quantity: z.number().int().min(0).max(10) })).max(10).default([]),
  extraWaitingMinutes: z.number().int().min(0).max(240).default(0),
  discountCode: z.string().trim().max(40).nullable().default(null),
});

export type QuoteRequestInput = z.input<typeof quoteRequestSchema>;
export type QuoteRequest = z.output<typeof quoteRequestSchema>;

/** A wished change to a booked ride; the trip type stays the same. */
export const changeSchema = z.object({
  pickup: geoPointSchema,
  dropoff: geoPointSchema.nullable(),
  stops: z.array(geoPointSchema).max(5).default([]),
  pickupAt: localDateTime,
  returnAt: localDateTime.nullable().default(null),
  durationHours: z.number().int().min(1).max(24).nullable().default(null),
  passengers: z.number().int().min(1).max(60),
  luggage: z.number().int().min(0).max(80),
  flightNumber: z.string().trim().max(12).regex(/^[A-Za-z0-9 ]*$/).nullable().default(null),
  wishes: z.string().trim().max(1000).nullable().default(null),
  message: z.string().trim().max(500).default(''),
});
export type ChangeInput = z.output<typeof changeSchema>;

export const billingAddressSchema = z.object({
  company: z.string().trim().max(160).optional(),
  name: z.string().trim().max(160).optional(),
  street: z.string().trim().min(2).max(160),
  zip: z.string().trim().min(3).max(12),
  city: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(60),
  vatId: z.string().trim().max(30).optional(),
});

export const bookingSchema = z.object({
  quoteId: z.uuid(),
  vehicleClass: z.string().max(40),
  customerType: z.enum(['private', 'business']),
  contactName: z.string().trim().min(2).max(160),
  contactEmail: z.email().max(200),
  contactPhone: z.string().trim().min(6).max(40).regex(/^[+0-9 ()/.-]+$/, 'phone'),
  passengerName: z.string().trim().max(160).nullable().default(null),
  passengerPhone: z.string().trim().max(40).nullable().default(null),
  billingAddress: billingAddressSchema.nullable().default(null),
  flightNumber: z.string().trim().max(12).regex(/^[A-Za-z0-9 ]*$/).nullable().default(null),
  wishes: z.string().trim().max(1000).nullable().default(null),
  paymentMethod: z.enum(['online', 'invoice']),
  costCenterId: z.uuid().nullable().default(null),
  passengerDirectoryId: z.uuid().nullable().default(null),
  acceptTerms: z.literal(true),
  idempotencyKey: z.string().min(16).max(80),
  locale: z.enum(['de', 'en']).default('de'),
  /** Set after the customer confirmed that a second, identical ride is intended. */
  allowDuplicate: z.boolean().default(false),
});

export type BookingInput = z.input<typeof bookingSchema>;
export type BookingData = z.output<typeof bookingSchema>;
