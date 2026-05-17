import {
  boolean,
  date,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const SERVICE_TYPES = [
  "Baño",
  "Corte de uñas",
  "Limpieza de oídos",
  "Vacunación",
  "Aplicación de medicamentos",
  "Limpieza de heridas",
  "Guardería",
] as const;

// ─── Enums ──────────────────────────────────────────────────────────────────
export const userRoleEnum = pgEnum("user_role", ["VETERINARIAN", "TUTOR"]);
export const speciesEnum = pgEnum("species", ["DOG", "CAT"]);
export const notificationStatusEnum = pgEnum("notification_status", [
  "PENDING",
  "SENT",
  "READ",
]);
export const serviceTypeEnum = pgEnum("service_type", SERVICE_TYPES);
export const bookingStatusEnum = pgEnum("booking_status", ["PENDING", "CONFIRMED", "COMPLETED"]);

// ─── Users ──────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  role: userRoleEnum("role").notNull(),
  licenseNumber: varchar("license_number", { length: 50 }), // veterinarians only
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ─── Pets ───────────────────────────────────────────────────────────────────
export const pets = pgTable(
  "pets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tutorId: uuid("tutor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    species: speciesEnum("species").notNull(),
    breed: varchar("breed", { length: 100 }),
    birthDate: date("birth_date"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    tutorIdx: index("idx_pets_tutor").on(t.tutorId),
  }),
);

// ─── Vaccines (Digital Card) ────────────────────────────────────────────────
export const vaccines = pgTable(
  "vaccines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    petId: uuid("pet_id").notNull().references(() => pets.id, { onDelete: "cascade" }),
    veterinarianId: uuid("veterinarian_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    vaccineName: varchar("vaccine_name", { length: 150 }).notNull(),
    applicationDate: date("application_date").notNull(),
    nextDoseDate: date("next_dose_date"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    petIdx: index("idx_vaccines_pet").on(t.petId),
    nextDoseIdx: index("idx_vaccines_next_dose").on(t.nextDoseDate),
  }),
);

// ─── Consultations (Medical History) ────────────────────────────────────────
export const consultations = pgTable(
  "consultations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    petId: uuid("pet_id").notNull().references(() => pets.id, { onDelete: "cascade" }),
    veterinarianId: uuid("veterinarian_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    consultationDate: timestamp("consultation_date", { withTimezone: true }).notNull(),
    diagnosis: text("diagnosis").notNull(),
    procedures: text("procedures"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    petDateIdx: index("idx_consultations_pet_date").on(t.petId, t.consultationDate),
  }),
);

// ─── Notifications ──────────────────────────────────────────────────────────
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    petId: uuid("pet_id").references(() => pets.id, { onDelete: "cascade" }),
    vaccineId: uuid("vaccine_id").references(() => vaccines.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    message: text("message").notNull(),
    status: notificationStatusEnum("status").default("PENDING").notNull(),
    dispatched: boolean("dispatched").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userStatusIdx: index("idx_notifications_user_status").on(t.userId, t.status),
  }),
);

// ─── Service Bookings ────────────────────────────────────────────────────────
export const serviceBookings = pgTable(
  "service_bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tutorId: uuid("tutor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "cascade" }),
    serviceType: serviceTypeEnum("service_type").notNull(),
    scheduledDate: timestamp("scheduled_date", { withTimezone: true }).notNull(),
    status: bookingStatusEnum("status").default("PENDING").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    tutorIdx: index("idx_bookings_tutor").on(t.tutorId),
    statusIdx: index("idx_bookings_status").on(t.status),
  }),
);

// ─── Relations ──────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  pets: many(pets),
  consultations: many(consultations),
  notifications: many(notifications),
  bookings: many(serviceBookings),
}));

export const petsRelations = relations(pets, ({ one, many }) => ({
  tutor: one(users, { fields: [pets.tutorId], references: [users.id] }),
  vaccines: many(vaccines),
  consultations: many(consultations),
  bookings: many(serviceBookings),
}));

export const serviceBookingsRelations = relations(serviceBookings, ({ one }) => ({
  tutor: one(users, { fields: [serviceBookings.tutorId], references: [users.id] }),
  pet: one(pets, { fields: [serviceBookings.petId], references: [pets.id] }),
}));

export const vaccinesRelations = relations(vaccines, ({ one }) => ({
  pet: one(pets, { fields: [vaccines.petId], references: [pets.id] }),
  veterinarian: one(users, {
    fields: [vaccines.veterinarianId],
    references: [users.id],
  }),
}));

export const consultationsRelations = relations(consultations, ({ one }) => ({
  pet: one(pets, { fields: [consultations.petId], references: [pets.id] }),
  veterinarian: one(users, {
    fields: [consultations.veterinarianId],
    references: [users.id],
  }),
}));

// ─── Type exports ───────────────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Pet = typeof pets.$inferSelect;
export type NewPet = typeof pets.$inferInsert;
export type Vaccine = typeof vaccines.$inferSelect;
export type NewVaccine = typeof vaccines.$inferInsert;
export type Consultation = typeof consultations.$inferSelect;
export type NewConsultation = typeof consultations.$inferInsert;
export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
export type ServiceBooking = typeof serviceBookings.$inferSelect;
export type NewServiceBooking = typeof serviceBookings.$inferInsert;
