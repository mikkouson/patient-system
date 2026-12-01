"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Loader2,
  Pencil,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  TrendingDown,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  canEditClinical,
  canManageAdmin,
  formatCurrency,
  formatDateTime,
  formatNumber,
  getMedicationStatusBadgeClass,
  MEDICATION_STATUS_LABELS,
  type MembershipRole,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type OrderRow = Database["public"]["Tables"]["medication_orders"]["Row"];
type PharmacyRow = Database["public"]["Tables"]["pharmacies"]["Row"];
type PriceRow = Database["public"]["Tables"]["medication_pharmacy_prices"]["Row"];

type PharmacyPricesTabProps = {
  patientId: string;
  userId: string;
  role: MembershipRole | null;
  orders: OrderRow[];
  pharmacies: PharmacyRow[];
  prices: PriceRow[];
};

const QUICK_PHARMACIES = [
  "Mercury Drug",
  "Southstar Drug",
  "Watsons",
  "TGP",
  "Generika",
];

const REFILL_DAY_OPTIONS = [1, 7, 15, 30] as const;

export function PharmacyPricesTab({
  patientId,
  userId,
  role,
  orders,
  pharmacies,
  prices,
}: PharmacyPricesTabProps) {
  const router = useRouter();
  const canEdit = canEditClinical(role);
  const isAdmin = canManageAdmin(role);

  const [orderFilter, setOrderFilter] = useState<"active_hold" | "active" | "all">("active_hold");
  const [refillDays, setRefillDays] = useState<number>(30);
  const [copiedPharmacyId, setCopiedPharmacyId] = useState<string | null>(null);

  const [pharmacyOpen, setPharmacyOpen] = useState(false);
  const [savingPharmacy, setSavingPharmacy] = useState(false);
  const [pharmacyName, setPharmacyName] = useState("");
  const [pharmacyBranch, setPharmacyBranch] = useState("");
  const [pharmacyContact, setPharmacyContact] = useState("");
  const [pharmacyNotes, setPharmacyNotes] = useState("");

  const [editingCell, setEditingCell] = useState<{
    order: OrderRow;
    pharmacy: PharmacyRow;
    existing: PriceRow | null;
  } | null>(null);
  const [cellPrice, setCellPrice] = useState("");
  const [cellAvailable, setCellAvailable] = useState(true);
  const [cellDiscounted, setCellDiscounted] = useState(false);
  const [cellNotes, setCellNotes] = useState("");
  const [savingCell, setSavingCell] = useState(false);

  const [editingQtyOrder, setEditingQtyOrder] = useState<OrderRow | null>(null);
  const [qtyValue, setQtyValue] = useState("");
  const [savingQty, setSavingQty] = useState(false);

  const [quickAddingName, setQuickAddingName] = useState<string | null>(null);
  const [deletePharmacyTarget, setDeletePharmacyTarget] = useState<PharmacyRow | null>(null);
  const [isDeletingPharmacy, setIsDeletingPharmacy] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const priceLookup = useMemo(() => {
    const map = new Map<string, PriceRow>();
    for (const p of prices) {
      map.set(`${p.medication_order_id}:${p.pharmacy_id}`, p);
    }
    return map;
  }, [prices]);

  const pharmacyMap = useMemo(
    () => new Map(pharmacies.map((p) => [p.id, p])),
    [pharmacies]
  );

  const visibleOrders = useMemo(() => {
    if (orderFilter === "active") {
      return orders.filter((o) => o.status === "active");
    }
    if (orderFilter === "active_hold") {
      return orders.filter((o) => o.status === "active" || o.status === "on_hold");
    }
    return orders;
  }, [orders, orderFilter]);

  const rowAnalysis = useMemo(() => {
    const map = new Map<
      string,
      {
        bestPrice: number | null;
        worstPrice: number | null;
        bestPharmacyIds: string[];
        bestPharmacy: PharmacyRow | null;
        quoteCount: number;
      }
    >();

    for (const order of orders) {
      const availableQuotes = prices.filter(
        (p) => p.medication_order_id === order.id && p.is_available
      );
      if (availableQuotes.length === 0) {
        map.set(order.id, {
          bestPrice: null,
          worstPrice: null,
          bestPharmacyIds: [],
          bestPharmacy: null,
          quoteCount: 0,
        });
        continue;
      }

      let minPrice = Number(availableQuotes[0].unit_price);
      let maxPrice = Number(availableQuotes[0].unit_price);
      for (const q of availableQuotes) {
        const val = Number(q.unit_price);
        if (val < minPrice) minPrice = val;
        if (val > maxPrice) maxPrice = val;
      }

      const winners = availableQuotes.filter((q) => Number(q.unit_price) === minPrice);
      const firstWinnerPharmacy = pharmacyMap.get(winners[0].pharmacy_id) ?? null;

      map.set(order.id, {
        bestPrice: minPrice,
        worstPrice: maxPrice,
        bestPharmacyIds: winners.map((w) => w.pharmacy_id),
        bestPharmacy: firstWinnerPharmacy,
        quoteCount: availableQuotes.length,
      });
    }

    return map;
  }, [orders, prices, pharmacyMap]);

  const summary = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status === "active");
    let dailyBestTotal = 0;
    let dailyWorstTotal = 0;
    let pricedActiveCount = 0;

    for (const order of activeOrders) {
      const analysis = rowAnalysis.get(order.id);
      if (!analysis || analysis.bestPrice === null) continue;
      pricedActiveCount += 1;
      const qty = Number(order.daily_quantity ?? 1);
      dailyBestTotal += qty * analysis.bestPrice;
      dailyWorstTotal += qty * (analysis.worstPrice ?? analysis.bestPrice);
    }

    return {
      activeCount: activeOrders.length,
      pricedActiveCount,
      dailyBestTotal,
      refillBestTotal: dailyBestTotal * refillDays,
      refillSavings: (dailyWorstTotal - dailyBestTotal) * refillDays,
    };
  }, [orders, rowAnalysis, refillDays]);

  const shoppingGroups = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status === "active");
    const byPharmacy = new Map<
      string,
      {
        pharmacy: PharmacyRow;
        items: Array<{
          order: OrderRow;
          unitPrice: number;
          dailyQty: number;
          totalQty: number;
          lineTotal: number;
          isDiscounted: boolean;
        }>;
        subtotal: number;
      }
    >();
    const unpriced: OrderRow[] = [];

    for (const order of activeOrders) {
      const analysis = rowAnalysis.get(order.id);
      if (!analysis || analysis.bestPrice === null || !analysis.bestPharmacy) {
        unpriced.push(order);
        continue;
      }

      const ph = analysis.bestPharmacy;
      const quote = priceLookup.get(`${order.id}:${ph.id}`);
      const dailyQty = Number(order.daily_quantity ?? 1);
      const totalQty = dailyQty * refillDays;
      const lineTotal = totalQty * analysis.bestPrice;

      const existing = byPharmacy.get(ph.id) ?? {
        pharmacy: ph,
        items: [],
        subtotal: 0,
      };
      existing.items.push({
        order,
        unitPrice: analysis.bestPrice,
        dailyQty,
        totalQty,
        lineTotal,
        isDiscounted: quote?.is_discounted ?? false,
      });
      existing.subtotal += lineTotal;
      byPharmacy.set(ph.id, existing);
    }

    return {
      groups: Array.from(byPharmacy.values()).sort((a, b) => b.subtotal - a.subtotal),
      unpriced,
    };
  }, [orders, rowAnalysis, priceLookup, refillDays]);

  const existingPharmacyLower = useMemo(
    () => new Set(pharmacies.map((p) => p.name.toLowerCase())),
    [pharmacies]
  );

  const handleAddPharmacy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pharmacyName.trim()) {
      toast.error("Pharmacy name is required");
      return;
    }

    setSavingPharmacy(true);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("pharmacies").insert({
        patient_id: patientId,
        name: pharmacyName.trim(),
        branch: pharmacyBranch.trim() || null,
        contact_number: pharmacyContact.trim() || null,
        notes: pharmacyNotes.trim() || null,
        created_by: userId,
      });

      if (error) {
        throw new Error(
          error.code === "23505"
            ? "A pharmacy with this name already exists for this patient"
            : error.message
        );
      }

      toast.success("Pharmacy added");
      setPharmacyName("");
      setPharmacyBranch("");
      setPharmacyContact("");
      setPharmacyNotes("");
      setPharmacyOpen(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add pharmacy");
    } finally {
      setSavingPharmacy(false);
    }
  };

  const handleQuickAddPharmacy = async (name: string) => {
    setQuickAddingName(name);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("pharmacies").insert({
        patient_id: patientId,
        name,
        created_by: userId,
      });
      if (error) throw error;
      toast.success(`${name} added`);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add pharmacy");
    } finally {
      setQuickAddingName(null);
    }
  };

  const handleConfirmDeletePharmacy = async () => {
    if (!deletePharmacyTarget) return;
    setIsDeletingPharmacy(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("pharmacies")
        .delete()
        .eq("id", deletePharmacyTarget.id);
      if (error) throw error;
      toast.success(`${deletePharmacyTarget.name} removed`);
      setDeletePharmacyTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to remove pharmacy");
    } finally {
      setIsDeletingPharmacy(false);
    }
  };

  const openPriceCell = (order: OrderRow, pharmacy: PharmacyRow) => {
    if (!canEdit) return;
    const existing = priceLookup.get(`${order.id}:${pharmacy.id}`) ?? null;
    setEditingCell({ order, pharmacy, existing });
    setCellPrice(existing ? String(existing.unit_price) : "");
    setCellAvailable(existing ? existing.is_available : true);
    setCellDiscounted(existing ? existing.is_discounted : false);
    setCellNotes(existing?.notes ?? "");
  };

  const handleSaveCell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    const numericPrice = Number(cellPrice);
    if (cellPrice === "" || Number.isNaN(numericPrice) || numericPrice < 0) {
      toast.error("Enter a valid unit price");
      return;
    }

    setSavingCell(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("medication_pharmacy_prices")
        .upsert(
          {
            patient_id: patientId,
            medication_order_id: editingCell.order.id,
            pharmacy_id: editingCell.pharmacy.id,
            unit_price: numericPrice,
            currency: "PHP",
            is_available: cellAvailable,
            is_discounted: cellDiscounted,
            notes: cellNotes.trim() || null,
            price_checked_at: new Date().toISOString(),
            recorded_by: userId,
          },
          { onConflict: "patient_id,medication_order_id,pharmacy_id" }
        );

      if (error) throw error;
      toast.success("Price saved");
      setEditingCell(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save price");
    } finally {
      setSavingCell(false);
    }
  };

  const handleClearCell = async () => {
    if (!editingCell?.existing) return;
    setSavingCell(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("medication_pharmacy_prices")
        .delete()
        .eq("id", editingCell.existing.id);

      if (error) throw error;
      toast.success("Price cleared");
      setConfirmClearOpen(false);
      setEditingCell(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to clear price");
    } finally {
      setSavingCell(false);
    }
  };

  const openQtyModal = (order: OrderRow) => {
    if (!canEdit) return;
    setEditingQtyOrder(order);
    setQtyValue(order.daily_quantity ? String(order.daily_quantity) : "1");
  };

  const handleSaveQty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQtyOrder) return;
    const num = Number(qtyValue);
    if (!num || num <= 0) {
      toast.error("Daily quantity must be greater than zero");
      return;
    }

    setSavingQty(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("medication_orders")
        .update({ daily_quantity: num })
        .eq("id", editingQtyOrder.id);

      if (error) throw error;
      toast.success("Daily quantity updated");
      setEditingQtyOrder(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update quantity");
    } finally {
      setSavingQty(false);
    }
  };

  const handleCopyShoppingList = async (group: (typeof shoppingGroups.groups)[number]) => {
    const lines = [
      `${group.pharmacy.name}${group.pharmacy.branch ? ` (${group.pharmacy.branch})` : ""} — ${refillDays}-Day Refill`,
      ...group.items.map(
        (item) =>
          `- ${item.order.medication_name}: ${formatNumber(item.totalQty)} ${item.order.dose_unit} @ ${formatCurrency(item.unitPrice)} = ${formatCurrency(item.lineTotal)}`
      ),
      `Subtotal: ${formatCurrency(group.subtotal)}`,
    ];
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedPharmacyId(group.pharmacy.id);
    toast.success(`Copied ${group.pharmacy.name} list`);
    setTimeout(() => setCopiedPharmacyId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Best Daily Cost (Active)
            </CardTitle>
            <Tag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(summary.dailyBestTotal)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Using lowest available price per med
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {refillDays}-Day Refill Budget
            </CardTitle>
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(summary.refillBestTotal)}</p>
            <div className="mt-2 flex items-center gap-1">
              {REFILL_DAY_OPTIONS.map((days) => (
                <Button
                  key={days}
                  type="button"
                  size="sm"
                  variant={refillDays === days ? "default" : "outline"}
                  className="h-6 px-2 text-[11px]"
                  onClick={() => setRefillDays(days)}
                >
                  {days}d
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {refillDays}-Day Savings
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatCurrency(summary.refillSavings)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Saved vs highest quoted pharmacy
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Price Coverage
            </CardTitle>
            <Store className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {summary.pricedActiveCount} / {summary.activeCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Active meds with quotes across {pharmacies.length}{" "}
              {pharmacies.length === 1 ? "pharmacy" : "pharmacies"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={orderFilter === "active_hold" ? "default" : "outline"}
            onClick={() => setOrderFilter("active_hold")}
          >
            Active &amp; On Hold
          </Button>
          <Button
            size="sm"
            variant={orderFilter === "active" ? "default" : "outline"}
            onClick={() => setOrderFilter("active")}
          >
            Active Only
          </Button>
          <Button
            size="sm"
            variant={orderFilter === "all" ? "default" : "outline"}
            onClick={() => setOrderFilter("all")}
          >
            All Orders
          </Button>
        </div>

        {canEdit && (
          <Dialog open={pharmacyOpen} onOpenChange={setPharmacyOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1.5 h-4 w-4" />
                Add Pharmacy
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add Pharmacy</DialogTitle>
                <DialogDescription>
                  Add a drugstore column to compare unit prices across medications.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddPharmacy} className="space-y-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="ph-name">Pharmacy Name *</Label>
                  <Input
                    id="ph-name"
                    required
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    placeholder="e.g., Mercury Drug, Green Paper"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="ph-branch">Branch</Label>
                    <Input
                      id="ph-branch"
                      value={pharmacyBranch}
                      onChange={(e) => setPharmacyBranch(e.target.value)}
                      placeholder="Makati / SM North"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="ph-contact">Contact Number</Label>
                    <Input
                      id="ph-contact"
                      value={pharmacyContact}
                      onChange={(e) => setPharmacyContact(e.target.value)}
                      placeholder="Viber / landline"
                    />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="ph-notes">Notes</Label>
                  <Textarea
                    id="ph-notes"
                    rows={2}
                    value={pharmacyNotes}
                    onChange={(e) => setPharmacyNotes(e.target.value)}
                    placeholder="Accepts Senior/PWD booklet, delivery fee..."
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingPharmacy}
                    onClick={() => setPharmacyOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingPharmacy}>
                    {savingPharmacy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    {savingPharmacy ? "Adding..." : "Add Pharmacy"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {canEdit && pharmacies.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <Store className="h-8 w-8 text-muted-foreground/60" />
            <h3 className="mt-3 text-sm font-medium">No pharmacies added yet</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Add your local drugstores to start comparing prices side by side. You can also quick-add common pharmacies below:
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {QUICK_PHARMACIES.filter((n) => !existingPharmacyLower.has(n.toLowerCase())).map(
                (name) => (
                  <Button
                    key={name}
                    size="sm"
                    variant="outline"
                    disabled={quickAddingName !== null}
                    onClick={() => handleQuickAddPharmacy(name)}
                  >
                    {quickAddingName === name ? (
                      <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="mr-1 h-3.5 w-3.5" />
                    )}
                    {name}
                  </Button>
                )
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {pharmacies.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Pharmacy Price Comparison Matrix</CardTitle>
            <CardDescription>
              Lowest available price per medication is highlighted automatically. Click any cell to update its price or click QTY to edit daily quantity.
              <span className="mt-1 block font-medium text-foreground sm:hidden">
                Swipe sideways on the table to compare all pharmacies.
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {visibleOrders.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No medication orders match the current filter. Add medications in the Medications tab first.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">Status</TableHead>
                      <TableHead className="min-w-[200px]">Medicine</TableHead>
                      <TableHead className="w-20 text-center">QTY/day</TableHead>
                      {pharmacies.map((ph) => (
                        <TableHead key={ph.id} className="min-w-[130px] text-right">
                          <div className="flex items-center justify-end gap-1">
                            <div className="text-right">
                              <div className="font-semibold text-foreground">{ph.name}</div>
                              {ph.branch && (
                                <div className="text-[10px] font-normal text-muted-foreground">
                                  {ph.branch}
                                </div>
                              )}
                            </div>
                            {isAdmin && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                                onClick={() => setDeletePharmacyTarget(ph)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </TableHead>
                      ))}
                      <TableHead className="min-w-[160px] text-right">
                        Best ({refillDays}d)
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleOrders.map((order) => {
                      const analysis = rowAnalysis.get(order.id);
                      const isHold = order.status === "on_hold";
                      const dailyQty = Number(order.daily_quantity ?? 1);
                      const refillCost =
                        analysis?.bestPrice !== null && analysis?.bestPrice !== undefined
                          ? analysis.bestPrice * dailyQty * refillDays
                          : null;

                      return (
                        <TableRow
                          key={order.id}
                          className={
                            isHold
                              ? "bg-rose-500/5 hover:bg-rose-500/10"
                              : undefined
                          }
                        >
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={getMedicationStatusBadgeClass(order.status)}
                            >
                              {MEDICATION_STATUS_LABELS[order.status]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{order.medication_name}</div>
                            <div className="text-xs text-muted-foreground">
                              {order.prescribed_dose
                                ? `${formatNumber(order.prescribed_dose)} ${order.dose_unit}`
                                : order.dose_unit}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            {canEdit ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 gap-1 px-2 font-mono text-xs"
                                onClick={() => openQtyModal(order)}
                              >
                                {formatNumber(dailyQty)}
                                <Pencil className="h-3 w-3 text-muted-foreground" />
                              </Button>
                            ) : (
                              <span className="font-mono text-xs">{formatNumber(dailyQty)}</span>
                            )}
                          </TableCell>
                          {pharmacies.map((ph) => {
                            const quote = priceLookup.get(`${order.id}:${ph.id}`) ?? null;
                            const isBest =
                              quote !== null &&
                              quote.is_available &&
                              (analysis?.bestPharmacyIds.includes(ph.id) ?? false);

                            return (
                              <TableCell key={ph.id} className="p-1.5 text-right">
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => openPriceCell(order, ph)}
                                  className={`group flex w-full flex-col items-end justify-center rounded-md border px-2.5 py-2 text-right transition-colors ${
                                    isBest
                                      ? "border-amber-500/50 bg-amber-400/20 text-amber-950 hover:bg-amber-400/30 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200"
                                      : quote && !quote.is_available
                                        ? "border-dashed border-border bg-muted/40 text-muted-foreground line-through hover:bg-muted"
                                        : quote
                                          ? "border-transparent hover:border-border hover:bg-muted/50"
                                          : "border-transparent text-muted-foreground/40 hover:border-dashed hover:border-border hover:text-muted-foreground"
                                  } ${canEdit ? "cursor-pointer" : "cursor-default"}`}
                                >
                                  {quote ? (
                                    <>
                                      <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold">
                                        {isBest && (
                                          <Trophy className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                                        )}
                                        {formatCurrency(quote.unit_price, quote.currency)}
                                      </span>
                                      <div className="mt-0.5 flex items-center gap-1 text-[10px]">
                                        {!quote.is_available && (
                                          <span className="text-rose-600 no-underline">OOS</span>
                                        )}
                                        {quote.is_discounted && (
                                          <span className="rounded bg-primary/10 px-1 text-primary">
                                            SC/PWD
                                          </span>
                                        )}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-xs">
                                      {canEdit ? "+ Add" : "—"}
                                    </span>
                                  )}
                                </button>
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-right">
                            {analysis?.bestPharmacy && refillCost !== null ? (
                              <div>
                                <p className="font-mono text-sm font-semibold">
                                  {formatCurrency(refillCost)}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {analysis.bestPharmacy.name}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Unpriced</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {shoppingGroups.groups.length > 0 && (
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-semibold">
              Recommended Shopping Split ({refillDays}-Day Refill)
            </h3>
            <p className="text-xs text-muted-foreground">
              Active medications grouped by their lowest-price available pharmacy.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {shoppingGroups.groups.map((group) => (
              <Card key={group.pharmacy.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{group.pharmacy.name}</CardTitle>
                      <CardDescription>
                        {group.items.length}{" "}
                        {group.items.length === 1 ? "medicine" : "medicines"}
                        {group.pharmacy.branch ? ` • ${group.pharmacy.branch}` : ""}
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-xs"
                      onClick={() => handleCopyShoppingList(group)}
                    >
                      {copiedPharmacyId === group.pharmacy.id ? (
                        <Check className="mr-1 h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="mr-1 h-3 w-3" />
                      )}
                      Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="divide-y text-sm">
                    {group.items.map((item) => (
                      <div
                        key={item.order.id}
                        className="flex items-start justify-between gap-2 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{item.order.medication_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatNumber(item.totalQty)} × {formatCurrency(item.unitPrice)}
                            {item.isDiscounted ? " (SC/PWD)" : ""}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold">
                          {formatCurrency(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t pt-3 text-sm font-semibold">
                    <span>Pharmacy Total</span>
                    <span className="font-mono text-primary">
                      {formatCurrency(group.subtotal)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {shoppingGroups.unpriced.length > 0 && pharmacies.length > 0 && (
        <Card className="border-dashed">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Active Medications Missing Prices</CardTitle>
            <CardDescription className="text-xs">
              Click a pharmacy cell in the table above to add a quote for these active medications.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {shoppingGroups.unpriced.map((o) => (
              <Badge key={o.id} variant="secondary">
                {o.medication_name}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(editingCell)} onOpenChange={(v) => !v && setEditingCell(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCell?.order.medication_name}</DialogTitle>
            <DialogDescription>
              Unit price at <span className="font-medium text-foreground">{editingCell?.pharmacy.name}</span>
              {editingCell?.existing && (
                <span> • Last checked {formatDateTime(editingCell.existing.price_checked_at)}</span>
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCell} className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="cell-price">Unit Price (PHP ₱) *</Label>
              <Input
                id="cell-price"
                type="number"
                step="0.01"
                min="0"
                required
                autoFocus
                value={cellPrice}
                onChange={(e) => setCellPrice(e.target.value)}
                placeholder="27.50"
              />
            </div>

            <div className="flex items-center justify-between rounded-md border px-3 py-2.5">
              <div>
                <Label htmlFor="cell-avail" className="text-sm font-medium">
                  In Stock / Available
                </Label>
                <p className="text-xs text-muted-foreground">
                  Out-of-stock quotes are excluded from best-price selection.
                </p>
              </div>
              <Switch
                id="cell-avail"
                checked={cellAvailable}
                onCheckedChange={setCellAvailable}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border px-3 py-2.5">
              <div>
                <Label htmlFor="cell-disc" className="text-sm font-medium">
                  Senior / PWD Discount Applied
                </Label>
                <p className="text-xs text-muted-foreground">
                  Mark if this quoted price already includes the 20% discount.
                </p>
              </div>
              <Switch
                id="cell-disc"
                checked={cellDiscounted}
                onCheckedChange={setCellDiscounted}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="cell-notes">Notes</Label>
              <Input
                id="cell-notes"
                value={cellNotes}
                onChange={(e) => setCellNotes(e.target.value)}
                placeholder="Generic brand / promo / box of 10..."
              />
            </div>

            <DialogFooter className="gap-2 sm:justify-between">
              {editingCell?.existing ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={savingCell}
                  onClick={() => setConfirmClearOpen(true)}
                >
                  Clear Price
                </Button>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingCell}
                  onClick={() => setEditingCell(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingCell}>
                  {savingCell && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                  {savingCell ? "Saving..." : "Save Price"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingQtyOrder)}
        onOpenChange={(v) => !v && setEditingQtyOrder(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Daily Quantity</DialogTitle>
            <DialogDescription>{editingQtyOrder?.medication_name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQty} className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="daily-qty-input">
                Units per day ({editingQtyOrder?.dose_unit}) *
              </Label>
              <Input
                id="daily-qty-input"
                type="number"
                step="any"
                min="0.001"
                required
                autoFocus
                value={qtyValue}
                onChange={(e) => setQtyValue(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingQty}
                onClick={() => setEditingQtyOrder(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingQty}>
                {savingQty && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {savingQty ? "Saving..." : "Save Quantity"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletePharmacyTarget)}
        onOpenChange={(next) => !next && setDeletePharmacyTarget(null)}
        title="Remove Pharmacy"
        description={`Remove "${deletePharmacyTarget?.name}" and all of its quoted prices for this patient?`}
        confirmLabel="Remove Pharmacy"
        loadingLabel="Removing..."
        isLoading={isDeletingPharmacy}
        onConfirm={handleConfirmDeletePharmacy}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title="Clear Price Quote"
        description={`Clear the quoted price for "${editingCell?.order.medication_name}" at ${editingCell?.pharmacy.name}?`}
        confirmLabel="Clear Price"
        loadingLabel="Clearing..."
        isLoading={savingCell}
        onConfirm={handleClearCell}
      />
    </div>
  );
}
