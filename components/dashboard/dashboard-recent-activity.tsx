import { Receipt } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export type ActivityItem = {
  id: string;
  type: "transaction";
  title: string;
  description: string;
  time: string;
  amount?: number;
};

function formatMoney(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function DashboardRecentActivity({ activities }: { activities: ActivityItem[] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="border-b border-line-subtle pb-4">
        <CardTitle className="flex items-center gap-2 text-sm font-extrabold sm:text-base">
          <span className="relative flex size-2 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-accent opacity-65" />
            <span className="relative inline-flex size-2 rounded-full bg-brand-accent" />
          </span>
          Aktivitas Terkini
        </CardTitle>
        <CardDescription className="text-xs">
          Transaksi terbaru berdasarkan periode dan gerai
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto pt-4">
        {activities.length === 0 ? (
          <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-subtle/40 px-5 py-8 text-center">
            <span
              aria-hidden="true"
              className="mb-3 grid size-10 place-items-center rounded-xl border border-brand-soft-border bg-brand-soft text-brand"
            >
              <Receipt className="size-5" />
            </span>
            <p className="m-0 text-sm font-bold text-ink">Belum ada aktivitas transaksi</p>
            <p className="m-0 mt-1 text-xs leading-5 text-ink-muted">
              Transaksi baru akan tampil di sini setelah pembayaran selesai.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {activities.map((activity) => (
              <div
                key={activity.id}
                className="flex items-start gap-3 rounded-xl p-2.5 transition-colors hover:bg-subtle"
              >
                <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-brand-soft-border bg-brand-soft text-brand">
                  <Receipt className="size-4" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="m-0 truncate text-xs font-bold text-ink sm:text-sm">
                      {activity.title}
                    </p>
                    {activity.amount !== undefined && (
                      <p className="m-0 shrink-0 font-mono text-xs font-bold tabular-nums text-brand-deep sm:text-sm">
                        {formatMoney(activity.amount)}
                      </p>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className="m-0 truncate text-xs text-ink-muted">
                      {activity.description}
                    </p>
                    <p className="m-0 shrink-0 text-[10px] font-medium text-ink-subtle">
                      {activity.time}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
