import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing the existing OAuth admin authentication.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const orders = mysqlTable("orders", {
  id: int("id").autoincrement().primaryKey(),
  orderNumber: varchar("orderNumber", { length: 24 }).notNull().unique(),
  bookId: varchar("bookId", { length: 120 }).notNull(),
  bookTitle: varchar("bookTitle", { length: 255 }).notNull(),
  priceKyat: int("priceKyat").notNull(),
  buyerName: varchar("buyerName", { length: 120 }).notNull(),
  contactPhone: varchar("contactPhone", { length: 40 }).notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["wavepay"]).default("wavepay").notNull(),
  paymentTransactionId: varchar("paymentTransactionId", { length: 120 }),
  transferNote: varchar("transferNote", { length: 255 }),
  status: mysqlEnum("status", ["pending_payment", "payment_review", "paid", "rejected", "fulfilled"])
    .default("pending_payment").notNull(),
  adminNote: varchar("adminNote", { length: 500 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;
