import { TransactionType } from "@prisma/client";

import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { LIST_LIMITS } from "@/lib/api/list-limits";
import { financeSummaryQuerySchema } from "@/lib/finance/schemas";
import { monthRange, serializeMonthSummary, serializeTransaction, transactionInclude } from "@/lib/finance/serialize";
import { prisma, safePrismaRead } from "@/lib/prisma/client";

/** One round-trip for the finance page (summary + recent transactions). */
export async function GET(request: Request) {
  try {
    const userId = await getUserId();
    const { searchParams } = new URL(request.url);
    const parsed = financeSummaryQuerySchema.safeParse({
      month: searchParams.get("month") ?? undefined,
    });

    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid query", 400);
    }

    const range = monthRange(parsed.data.month);

    const { data, degraded } = await safePrismaRead(
      async () => {
        const [incomeAggregate, expenseAggregate, transactionCount, transactions] = await Promise.all([
          prisma.transaction.aggregate({
            where: {
              userId,
              type: TransactionType.INCOME,
              occurredAt: { gte: range.start, lt: range.end },
            },
            _sum: { amount: true },
          }),
          prisma.transaction.aggregate({
            where: {
              userId,
              type: TransactionType.EXPENSE,
              occurredAt: { gte: range.start, lt: range.end },
            },
            _sum: { amount: true },
          }),
          prisma.transaction.count({
            where: {
              userId,
              occurredAt: { gte: range.start, lt: range.end },
            },
          }),
          prisma.transaction.findMany({
            where: {
              userId,
              occurredAt: { gte: range.start, lt: range.end },
            },
            include: transactionInclude,
            orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
            take: LIST_LIMITS.transactions,
          }),
        ]);

        return {
          summary: serializeMonthSummary({
            month: range.normalized,
            income: incomeAggregate._sum.amount,
            expense: expenseAggregate._sum.amount,
            transactionCount,
          }),
          transactions: transactions.map(serializeTransaction),
        };
      },
      {
        summary: serializeMonthSummary({
          month: range.normalized,
          income: null,
          expense: null,
          transactionCount: 0,
        }),
        transactions: [],
      },
      "finance/overview",
    );

    return jsonOk({
      month: range.normalized,
      ...data,
      degraded: degraded || undefined,
    });
  } catch (error) {
    return handleRouteError(error, "[finance/overview]");
  }
}