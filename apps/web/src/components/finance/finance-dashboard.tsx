"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Filter,
  LayoutGrid,
  PieChart as PieIcon,
  Plus,
  Receipt,
  Search,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CapabilityNotice } from "@/components/feedback/capability-notice";
import { generateReceiptAction } from "@/actions/documents";
import {
  FinanceEntryControls,
  FinanceEntryDialog,
} from "@/components/financeEntryEditor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { FinanceEntryView, FinancePatientOption } from "@/types/finance";
import type { IssuedReceiptView } from "@/types/documents";
import {
  buildFinanceSummary,
  filterFinanceEntries,
} from "@/components/finance/finance-view-model";

type TabKey = "todos" | "receitas" | "despesas" | "recibos" | "categorias";
type ChartKind = "donut" | "bars";
const tabs: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: "todos", label: "Todos" },
  { key: "receitas", label: "Receitas" },
  { key: "despesas", label: "Despesas" },
  { key: "recibos", label: "Recibos" },
  { key: "categorias", label: "Categorias" },
];
const unavailable = {
  key: "finance-ledger-write",
  mode: "unavailable" as const,
  affectedAction: "mutate" as const,
  title: "Serviço financeiro em preparação",
  message:
    "A experiência já está reconstruída, mas este lançamento não será salvo enquanto o livro-caixa financeiro não estiver conectado. Nenhum dado fictício foi criado.",
};

function money(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}
function dateBR(value: string) {
  return new Intl.DateTimeFormat("pt-BR").format(new Date(value));
}
function payment(value: string | null) {
  if (!value) return "Não informado";
  return (
    (
      {
        pix: "Pix",
        card: "Cartão",
        cash: "Dinheiro",
        insurance: "Convênio",
      } as Record<string, string>
    )[value] ?? value
  );
}
function isoFromBR(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : "";
}
function brFromIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}
function maskDate(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 8);
  return d
    .replace(/^(\d{2})(\d)/, "$1/$2")
    .replace(/^(\d{2}\/\d{2})(\d)/, "$1/$2");
}

function monthsForPeriod(period: string) {
  if (period === "3m") return 3;
  if (period === "6m") return 6;
  if (period === "1y") return 12;
  return 1;
}

function initialFinanceEntryType(value: string | null) {
  if (value === "despesa") return "despesa" as const;
  if (value === "receita") return "receita" as const;
  return null;
}

function financeEntryStatusTone(status: FinanceEntryView["status"]) {
  if (status === "efetivado") return "success" as const;
  if (status === "cancelado") return "danger" as const;
  return "default" as const;
}

function financeEntryStatusLabel(status: FinanceEntryView["status"]) {
  if (status === "efetivado") return "Efetivado";
  if (status === "cancelado") return "Cancelado";
  return "Previsto";
}

function rangeFor(period: string, from: string, to: string) {
  const now = new Date();
  if (period === "custom")
    return {
      start: from
        ? new Date(`${isoFromBR(from)}T00:00:00`)
        : new Date(1970, 0, 1),
      end: to ? new Date(`${isoFromBR(to)}T23:59:59`) : new Date(2999, 11, 31),
    };
  const end =
    period === "week"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
      : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const months = monthsForPeriod(period);
  const start =
    period === "week"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
      : new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
  return { start, end };
}

export function FinanceDashboard({
  entries,
  patients,
  receipts = [],
}: {
  entries: FinanceEntryView[];
  patients: FinancePatientOption[];
  receipts?: readonly IssuedReceiptView[];
}) {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = (
    tabs.some((item) => item.key === search.get("tab"))
      ? search.get("tab")
      : "todos"
  ) as TabKey;
  const period = search.get("period") ?? search.get("periodo") ?? "1m";
  const status = search.get("status") ?? "todos";
  const category = search.get("category") ?? search.get("categoria") ?? "todas";
  const query = search.get("q") ?? "";
  const from = brFromIso(search.get("from") ?? "");
  const to = brFromIso(search.get("to") ?? "");
  const [chartKind, setChartKind] = React.useState<ChartKind>("donut");
  const [newType, setNewType] = React.useState<"receita" | "despesa" | null>(
    () => initialFinanceEntryType(search.get("new")),
  );
  const [receiptOpen, setReceiptOpen] = React.useState(false);
  const [editingEntry, setEditingEntry] = React.useState<FinanceEntryView | null>(null);
  const patchQuery = React.useCallback(
    (patch: Record<string, string | null>) => {
      const params = new URLSearchParams(search.toString());
      Object.entries(patch).forEach(([key, value]) =>
        value ? params.set(key, value) : params.delete(key),
      );
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, search],
  );
  const range = rangeFor(period, from, to);
  let selectedType: "receita" | "despesa" | undefined;
  if (tab === "receitas") selectedType = "receita";
  if (tab === "despesas") selectedType = "despesa";
  const filtered = filterFinanceEntries(entries, {
    type: selectedType,
    status:
      status === "todos"
        ? undefined
        : (status as FinanceEntryView["status"] | "pendentes"),
    category,
    query,
    start: range.start,
    end: range.end,
  });
  const active = filtered.filter((entry) => entry.status !== "cancelado");
  const filteredTotal = active.reduce((total, entry) => total + (entry.type === "receita" ? entry.valueCents : -entry.valueCents), 0);
  const summary = buildFinanceSummary(filtered);
  const effectiveRevenue = summary.effectiveRevenue;
  const effectiveExpense = summary.effectiveExpense;
  const expected = summary.expectedRevenue;
  const chartData = [
    { name: "Receitas", value: effectiveRevenue },
    { name: "Despesas", value: effectiveExpense },
  ];
  const daily = Array.from({ length: 6 }, (_, index) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - index));
    const same = active.filter((item) => {
      const x = new Date(item.date);
      return (
        x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear()
      );
    });
    const receitas = same
      .filter((x) => x.type === "receita" && x.status === "efetivado")
      .reduce((s, x) => s + x.valueCents / 100, 0);
    const despesas = same
      .filter((x) => x.type === "despesa" && x.status === "efetivado")
      .reduce((s, x) => s + x.valueCents / 100, 0);
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      mes: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""),
      receitas,
      despesas,
      saldo: receitas - despesas,
    };
  });
  const isTable = tab === "todos" || tab === "receitas" || tab === "despesas";
  let primaryContent: React.ReactNode = <CategoriesPanel />;
  if (tab === "recibos") {
    primaryContent = (
      <EmptyPanel
        icon={Receipt}
        title="Recibos de pagamento"
        text="Selecione uma receita efetivada para emitir o primeiro recibo."
        action="Emitir recibo"
        onAction={() => setReceiptOpen(true)}
      />
    );
  }
  if (tab === "recibos" && receipts.length > 0) {
    primaryContent = <div className="mt-5 space-y-4"><p className="text-sm text-muted-foreground">Recibos internos gerados a partir de pagamentos efetivados. Não substituem Receita Saúde ou nota fiscal.</p><Button variant="outline" onClick={() => setReceiptOpen(true)}>Emitir recibo</Button><ul className="divide-y">{receipts.map((receipt) => <li key={receipt.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-medium">{receipt.title}</p><p className="text-sm text-muted-foreground">{receipt.patientName}</p></div><Button variant="outline" asChild><a href={`/api/patient-documents/${receipt.id}`} target="_blank" rel="noreferrer">Baixar recibo</a></Button></li>)}</ul>{receipts.length >= 100 && <p className="text-xs text-muted-foreground">Exibindo os 100 recibos mais recentes.</p>}</div>;
  }
  if (isTable) {
    primaryContent = (
      <>
        <div className="mt-5 grid gap-3 md:grid-cols-[140px_150px_150px_160px_1fr]">
          <div>
            <Label className="text-xs">Período</Label>
            <Select
              value={period}
              onValueChange={(value) =>
                patchQuery({
                  period: value,
                  periodo: null,
                  from: null,
                  to: null,
                })
              }
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Semana</SelectItem>
                <SelectItem value="1m">Mês atual</SelectItem>
                <SelectItem value="3m">3 meses</SelectItem>
                <SelectItem value="6m">6 meses</SelectItem>
                <SelectItem value="1y">Ano</SelectItem>
                <SelectItem value="custom">Personalizado</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">De</Label>
            <Input
              className="mt-1"
              inputMode="numeric"
              placeholder="dd/mm/aaaa"
              value={from}
              onChange={(e) =>
                patchQuery({
                  from: isoFromBR(maskDate(e.target.value)) || null,
                  period: "custom",
                })
              }
            />
          </div>
          <div>
            <Label className="text-xs">Até</Label>
            <Input
              className="mt-1"
              inputMode="numeric"
              placeholder="dd/mm/aaaa"
              value={to}
              onChange={(e) =>
                patchQuery({
                  to: isoFromBR(maskDate(e.target.value)) || null,
                  period: "custom",
                })
              }
            />
          </div>
          <div>
            <Label className="text-xs">Status</Label>
            <Select
              value={status}
              onValueChange={(value) =>
                patchQuery({ status: value === "todos" ? null : value })
              }
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="pendentes">Pendentes</SelectItem>
                <SelectItem value="efetivado">Efetivados</SelectItem>
                <SelectItem value="cancelado">Cancelados</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Pesquisar</Label>
            <div className="relative mt-1">
              <Search className="absolute left-3 top-3.5 size-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Nome ou descrição..."
                value={query}
                onChange={(e) => patchQuery({ q: e.target.value || null })}
              />
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <button
            type="button"
            className="inline-flex items-center gap-1 hover:text-foreground"
            onClick={() =>
              patchQuery({
                period: null,
                periodo: null,
                from: null,
                to: null,
                status: null,
                category: null,
                categoria: null,
                q: null,
              })
            }
          >
            <X className="size-3.5" /> Limpar filtros
          </button>
          <span>
            Total filtrado:{" "}
            <strong className={filteredTotal < 0 ? "text-expense" : "text-income"}>
              {money(filteredTotal)}
            </strong>
          </span>
        </div>
        <FinanceTable entries={filtered} onEdit={setEditingEntry} />
      </>
    );
  }
  const hasEffectiveEntries = Boolean(effectiveRevenue || effectiveExpense);
  let flowChartContent: React.ReactNode = (
    <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">
      <div>
        <PieIcon className="mx-auto mb-3 size-9 opacity-30" />
        Nenhum lançamento efetivado no período.
      </div>
    </div>
  );
  if (hasEffectiveEntries && chartKind === "donut") {
    flowChartContent = (
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            innerRadius={48}
            outerRadius={78}
          >
            <Cell fill="var(--income)" />
            <Cell fill="var(--expense)" />
          </Pie>
          <ChartTooltip formatter={(v) => money(Number(v))} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    );
  }
  if (hasEffectiveEntries && chartKind === "bars") {
    flowChartContent = (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis tickFormatter={(v) => `R$${Number(v) / 100}`} />
          <ChartTooltip formatter={(v) => money(Number(v))} />
          <Bar dataKey="value" radius={[5, 5, 0, 0]}>
            <Cell fill="var(--income)" />
            <Cell fill="var(--expense)" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    );
  }
  return (
    <div className="mx-auto max-w-[1360px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Financeiro</h1>
          <p className="mt-1 text-muted-foreground">
            Receitas, despesas e fluxo de caixa
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setReceiptOpen(true)}>
            <Receipt className="size-4" /> Emitir recibo
          </Button>
          <Button variant="outline" onClick={() => setNewType("despesa")}>
            <Plus className="size-4" /> Nova despesa
          </Button>
          <Button onClick={() => setNewType("receita")}>
            <Plus className="size-4" /> Nova receita
          </Button>
        </div>
      </header>
      <div className="flex justify-end">
        <CapabilityNotice
          descriptor={{
            ...unavailable,
            key: "finance-layout",
            title: "Personalização do Financeiro",
            message:
              "A disposição atual segue o protótipo. A persistência de um layout financeiro personalizado ainda não está conectada.",
          }}
          trigger={
            <Button variant="outline" size="sm">
              <LayoutGrid className="size-4" /> Editar layout
            </Button>
          }
        />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="min-h-[560px] min-w-0 max-w-full p-5">
          <Tabs
            value={tab}
            onValueChange={(value) =>
              patchQuery({ tab: value === "todos" ? null : value })
            }
          >
            <div className="max-w-full overflow-x-auto"><TabsList className="flex w-max min-w-full">
              <>
                {tabs.map((item) => (
                  <TabsTrigger key={item.key} value={item.key} className="flex-1 whitespace-nowrap">
                    {item.label}
                  </TabsTrigger>
                ))}
              </>
            </TabsList></div>
          </Tabs>
          {primaryContent}
        </Card>
        <aside className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between border-b pb-3">
              <span className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
                <Filter className="size-3.5" /> Resumo do período
              </span>
              <span className="text-[11px] text-muted-foreground">
                {period === "1m" ? "Mês atual" : "Período filtrado"}
              </span>
            </div>
            <Metric
              label="Saldo"
              value={money(effectiveRevenue - effectiveExpense)}
              icon={Wallet}
              tone={effectiveRevenue < effectiveExpense ? "text-expense" : "text-income"}
            />
            <Metric
              label="Receita efetivada"
              value={money(effectiveRevenue)}
              icon={TrendingUp}
              tone="text-income"
            />
            <Metric
              label="Despesa efetivada"
              value={money(effectiveExpense)}
              icon={TrendingDown}
              tone="text-expense"
            />
            <Metric
              label="Receita prevista"
              value={money(expected)}
              icon={AlertCircle}
              tone="text-income"
            />
          </Card>
          <Card className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold">Fluxo financeiro</h2>
                <p className="text-xs text-muted-foreground">
                  Receitas vs. despesas — período
                </p>
              </div>
            </div>
            <div className="mt-2 flex w-fit rounded-md border p-0.5">
              <button
                type="button"
                className={cn(
                  "min-h-11 rounded px-2 py-1 text-xs",
                  chartKind === "donut" && "bg-primary text-primary-foreground",
                )}
                onClick={() => setChartKind("donut")}
              >
                <PieIcon className="mr-1 inline size-3" />
                Donut
              </button>
              <button
                type="button"
                className={cn(
                  "min-h-11 rounded px-2 py-1 text-xs",
                  chartKind === "bars" && "bg-primary text-primary-foreground",
                )}
                onClick={() => setChartKind("bars")}
              >
                <BarChart3 className="mr-1 inline size-3" />
                Barras
              </button>
            </div>
            <div className="mt-3 h-64">{flowChartContent}</div>
          </Card>
        </aside>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Saldo acumulado</h2>
          <p className="text-xs text-muted-foreground">
            Clique em um ponto para filtrar pelo mês
          </p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="mes" />
                <YAxis tickFormatter={(v) => `R$${v}`} />
                <ChartTooltip formatter={(v) => money(Number(v) * 100)} />
                <Line
                  type="monotone"
                  dataKey="saldo"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Despesas por categoria</h2>
          <p className="text-xs text-muted-foreground">
            De onde sai o dinheiro do consultório
          </p>
          <div className="grid h-64 place-items-center text-sm text-muted-foreground">
            Sem despesas cadastradas ainda.
          </div>
        </Card>
      </div>
      <FinanceEntryDialog
        open={newType !== null}
        onOpenChange={(open) => !open && setNewType(null)}
        initialType={newType ?? "receita"}
        patients={patients}
        defaultPatientId={search.get("patientId") ?? ""}
      />
      <FinanceEntryDialog
        open={editingEntry !== null}
        onOpenChange={(open) => !open && setEditingEntry(null)}
        initialType={editingEntry?.type ?? "receita"}
        patients={patients}
        defaultPatientId={editingEntry?.patientId ?? ""}
        entry={editingEntry}
      />
      <ReceiptDialog
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        entries={entries.filter(
          (item) => item.type === "receita" && item.status === "efetivado",
        )}
      />
    </div>
  );
}

function FinanceTable({
  entries,
  onEdit,
}: {
  entries: FinanceEntryView[];
  onEdit: (entry: FinanceEntryView) => void;
}) {
  return (
    <div className="mt-5 max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Lançamentos financeiros. Role para os lados para ver todas as colunas.">
      <table className="w-full min-w-[780px] text-sm">
        <thead>
          <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-3">Data</th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Tipo</th>
            <th>Pagamento</th>
            <th>Status</th>
            <th className="text-right">Valor</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {entries.length ? (
            entries.map((entry) => (
              <tr key={entry.id} className="border-b last:border-0">
                <td className="py-4">{dateBR(entry.date)}</td>
                <td className="max-w-72 truncate font-medium">
                  {entry.description}
                </td>
                <td>
                  <Badge tone="neutral">{entry.category}</Badge>
                </td>
                <td
                  className={
                    entry.type === "receita" ? "text-income" : "text-expense"
                  }
                >
                  {entry.type === "receita" ? "Receita" : "Despesa"}
                </td>
                <td>{payment(entry.paymentMethod)}</td>
                <td>
                  <Badge tone={financeEntryStatusTone(entry.status)}>
                    {financeEntryStatusLabel(entry.status)}
                  </Badge>
                </td>
                <td
                  className={cn(
                    "text-right font-semibold",
                    entry.type === "receita" ? "text-income" : "text-expense",
                  )}
                >
                  {money(entry.valueCents)}
                </td>
                <td>
                  <div className="flex justify-end">
                    <FinanceEntryControls entry={entry} onEdit={() => onEdit(entry)} />
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={8}
                className="py-24 text-center text-muted-foreground"
              >
                Nenhum lançamento no período selecionado.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function Metric({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: typeof Wallet;
  tone: string;
}) {
  return (
    <div className="flex items-center justify-between border-b py-3 last:border-0">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className={cn("mt-1 text-xl font-bold", tone)}>{value}</p>
      </div>
      <span
        className={cn(
          "grid size-9 place-items-center rounded-lg bg-muted",
          tone,
        )}
      >
        <Icon className="size-4" />
      </span>
    </div>
  );
}
function EmptyPanel({
  icon: Icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: typeof Receipt;
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="grid min-h-96 place-items-center text-center">
      <div>
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-muted">
          <Icon className="size-5 text-muted-foreground" />
        </span>
        <h2 className="mt-4 font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        <Button className="mt-4" onClick={onAction}>
          {action}
        </Button>
      </div>
    </div>
  );
}
function CategoriesPanel() {
  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <Card className="p-4">
        <h2 className="font-semibold">Categorias de receita</h2>
        <div className="mt-3 flex items-center justify-between rounded-lg border p-3">
          <span>Avulso</span>
          <Badge tone="neutral">Padrão</Badge>
        </div>
      </Card>
      <Card className="p-4">
        <h2 className="font-semibold">Categorias de despesa</h2>
        <p className="py-10 text-center text-sm text-muted-foreground">
          Nenhuma categoria personalizada.
        </p>
      </Card>
    </div>
  );
}

function ReceiptDialog({ open, onOpenChange, entries }: {
  open: boolean; onOpenChange: (open: boolean) => void; entries: FinanceEntryView[];
}) {
  const [selected, setSelected] = React.useState("");
  const [pending, start] = React.useTransition();
  const [feedback, setFeedback] = React.useState("");
  const [documentId, setDocumentId] = React.useState<string | null>(null);
  const eligible = entries.filter((entry) => entry.type === "receita" && entry.status === "efetivado" && entry.patientId);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Emitir recibo</DialogTitle><DialogDescription>Selecione uma receita efetivada vinculada a um paciente. O recibo interno não substitui nota fiscal ou Receita Saúde.</DialogDescription></DialogHeader>
    <Select value={selected} onValueChange={setSelected}><SelectTrigger><SelectValue placeholder="Selecione um lançamento" /></SelectTrigger><SelectContent>{eligible.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.patientName} · {dateBR(entry.date)} · {money(entry.valueCents)}</SelectItem>)}</SelectContent></Select>
    {eligible.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma receita efetivada vinculada a paciente está disponível.</p>}
    {feedback && <p role="status" className="text-sm">{feedback}</p>}
    {documentId && <Button asChild variant="outline"><a href={`/api/patient-documents/${documentId}`} target="_blank" rel="noreferrer">Baixar recibo</a></Button>}
    <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button><Button disabled={pending || !selected} onClick={() => start(async () => {
      const entry = eligible.find((item) => item.id === selected); if (!entry?.patientId) return;
      try { const result = await generateReceiptAction(entry.patientId, entry.id); setFeedback(result.message); if (result.ok) setDocumentId(result.documentId); }
      catch { setFeedback("Não foi possível gerar o recibo."); }
    })}>{pending ? "Gerando…" : "Gerar PDF"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
