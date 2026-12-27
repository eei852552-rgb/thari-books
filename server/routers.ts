import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { nanoid } from "nanoid";
import * as db from "./db";

const orderStatus = z.enum(["pending_payment", "payment_review", "paid", "rejected", "fulfilled"]);

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  orders: router({
    // Public catalogue checkout creates an order record; payment is never auto-approved.
    create: publicProcedure
      .input(z.object({
        bookId: z.string().trim().min(1).max(120),
        bookTitle: z.string().trim().min(1).max(255),
        priceKyat: z.number().int().min(1).max(100000000),
        buyerName: z.string().trim().min(2).max(120),
        contactPhone: z.string().trim().min(6).max(40),
        paymentTransactionId: z.string().trim().max(120).optional(),
        transferNote: z.string().trim().max(255).optional(),
        website: z.string().max(0).optional(),
      }))
      .mutation(async ({ input }) => {
        const order = await db.createOrder({
          orderNumber: `NX-${Date.now().toString(36).toUpperCase()}-${nanoid(6).toUpperCase()}`,
          bookId: input.bookId,
          bookTitle: input.bookTitle,
          priceKyat: input.priceKyat,
          buyerName: input.buyerName,
          contactPhone: input.contactPhone,
          paymentMethod: "wavepay",
          paymentTransactionId: input.paymentTransactionId || null,
          transferNote: input.transferNote || null,
          status: "pending_payment",
        });
        return {
          orderNumber: order.orderNumber,
          status: order.status,
          message: "Order received. Payment must be checked by an administrator.",
        };
      }),
    adminList: adminProcedure.query(() => db.listOrders(100)),
    adminUpdate: adminProcedure
      .input(z.object({
        id: z.number().int().positive(),
        status: orderStatus,
        adminNote: z.string().trim().max(500).optional(),
      }))
      .mutation(({ input }) => db.updateOrderStatus(input.id, input.status, input.adminNote)),
  }),
});

export type AppRouter = typeof appRouter;
