"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { AddTransactionDialog } from "@/components/finance/AddTransactionDialog";
import { FinanceOverviewSkeleton } from "@/components/finance/FinanceSkeletons";
import { TransactionRow } from "@/components/finance/TransactionRow";
import { EmptyState } from "@/components/music/EmptyState";
import { Input } from "@/components/ui/input";
import { deleteTransaction, getFinanceOverview } from "@/lib/finance/api-client";
import { formatInrAmount } from "@/lib/finance/format";
import type { FinanceMonthSummary, TransactionSummary } from "@/modules/finance/types";
import { cn } from "@/lib/utils";

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export function FinanceOverview() {
  const [month, setMonth] = useState(currentMonth());
  const [summary, setSummary] = useState<FinanceMonthSummary | null>(null);
  const [transactions, setTransactions] = useState<TransactionSummary[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [degraded, setDegraded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const hasLoadedOnce = useRef(false);

  const load = useCallback(async () => {
    if (hasLoadedOnce.current) setRefreshing(true);
    else setInitialLoading(true);
    setError(null);
    try {
      const result = await getFinanceOverview(month);
      setSummary(result.summary);
      setTransactions(result.transactions);
      setDegraded(Boolean(result.degraded));
      hasLoadedOnce.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load finance data");
      if (!hasLoadedOnce.current) {
        setSummary(null);
        setTransactions([]);
      }
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, [month]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this transaction?")) return;
    setBusyId(id);
    try {
      await deleteTransaction(id);
      setTransactions((prev) => prev.filter((item) => item.id !== id));
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete transaction");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          type="month"
          value={month}
          onChange={(event) => setMonth(event.target.value || currentMonth())}
          className="max-w-[12rem]"
        />
        <AddTransactionDialog onCreated={() => void load()} />
      </div>

      {degraded && !initialLoading && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          Database was temporarily unavailable.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {initialLoading ? (
        <FinanceOverviewSkeleton />
      ) : (
        <div className={cn("space-y-6", refreshing && "opacity-70 transition-opacity")}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Income</p>
              <p className="mt-1 text-lg font-semibold text-emerald-600">
                {formatInrAmount(summary?.income ?? "0")}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Expense</p>
              <p className="mt-1 text-lg font-semibold text-rose-600">
                {formatInrAmount(summary?.expense ?? "0")}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Net</p>
              <p className="mt-1 text-lg font-semibold">{formatInrAmount(summary?.net ?? "0")}</p>
            </div>
          </div>

          {transactions.length === 0 ? (
            <EmptyState title="No transactions" description="Add income or expenses for this month." />
          ) : (
            <div className="space-y-2">
              {transactions.map((transaction) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  busy={busyId === transaction.id}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}