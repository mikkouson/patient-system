"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownUp, Loader2, Package, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  canEditClinical,
  canManageAdmin,
  DOSAGE_FORMS,
  formatDate,
  formatDateTime,
  formatNumber,
  getMovementBadgeClass,
  parseStrength,
  STOCK_MOVEMENT_LABELS,
  STRENGTH_UNITS,
  type MembershipRole,
  type StockMovementType,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type InventoryRow = Database["public"]["Tables"]["inventory_items"]["Row"];
type MovementRow = Database["public"]["Tables"]["stock_movements"]["Row"];
type CatalogRow = Database["public"]["Tables"]["medication_catalog"]["Row"];

type InventoryTabProps = {
  patientId: string;
  role: MembershipRole | null;
  items: InventoryRow[];
  movements: MovementRow[];
  catalog: CatalogRow[];
  profileMap: Record<string, string>;
};

export function InventoryTab({
  patientId,
  role,
  items,
  movements,
  catalog,
  profileMap,
}: InventoryTabProps) {
  const router = useRouter();
  const canEdit = canEditClinical(role);
  const isAdmin = canManageAdmin(role);

  const [itemOpen, setItemOpen] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [catalogId, setCatalogId] = useState("custom");
  const [medName, setMedName] = useState("");
  const [dosageForm, setDosageForm] = useState("Tablet");
  const [customDosageForm, setCustomDosageForm] = useState("");
  const [strengthValue, setStrengthValue] = useState("");
  const [strengthUnit, setStrengthUnit] = useState("mg");
  const [customStrengthUnit, setCustomStrengthUnit] = useState("");
  const [initialStock, setInitialStock] = useState("0");
  const [minStock, setMinStock] = useState("5");
  const [unit, setUnit] = useState("tablets");
  const [expirationDate, setExpirationDate] = useState("");
  const [storageLocation, setStorageLocation] = useState("");

  const [moveItem, setMoveItem] = useState<InventoryRow | null>(null);
  const [moveType, setMoveType] = useState<StockMovementType>("restock");
  const [moveDirection, setMoveDirection] = useState<"increase" | "decrease">("increase");
  const [moveQty, setMoveQty] = useState("1");
  const [moveReason, setMoveReason] = useState("");
  const [savingMove, setSavingMove] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InventoryRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const itemMap = new Map(items.map((i) => [i.id, i]));

  const handleCatalogPick = (val: string) => {
    setCatalogId(val);
    if (val === "custom") return;
    const found = catalog.find((c) => c.id === val);
    if (!found) return;
    setMedName(
      [found.generic_name, found.brand_name ? `(${found.brand_name})` : null]
        .filter(Boolean)
        .join(" ")
    );
    if (found.dosage_form) {
      const knownForm = DOSAGE_FORMS.find(
        (f) => f !== "Other" && f.toLowerCase() === found.dosage_form?.toLowerCase()
      );
      if (knownForm) {
        setDosageForm(knownForm);
        setCustomDosageForm("");
      } else {
        setDosageForm("Other");
        setCustomDosageForm(found.dosage_form);
      }
    }
    if (found.strength) {
      const parsed = parseStrength(found.strength);
      setStrengthValue(parsed.value);
      setStrengthUnit(parsed.unit);
      setCustomStrengthUnit(parsed.customUnit);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !unit.trim()) {
      toast.error("Medication name and unit are required");
      return;
    }

    const resolvedUnit =
      strengthUnit === "Other" ? customStrengthUnit.trim() : strengthUnit;
    const resolvedStrength = strengthValue.trim()
      ? `${strengthValue.trim()} ${resolvedUnit || "mg"}`.trim()
      : null;
    const resolvedDosageForm =
      dosageForm === "none"
        ? null
        : dosageForm === "Other"
          ? customDosageForm.trim() || null
          : dosageForm;

    setSavingItem(true);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("inventory_items").insert({
        patient_id: patientId,
        medication_id: catalogId === "custom" ? null : catalogId,
        medication_name: medName.trim(),
        dosage_form: resolvedDosageForm,
        strength: resolvedStrength,
        current_stock: Number(initialStock || 0),
        minimum_stock: Number(minStock || 0),
        unit: unit.trim(),
        expiration_date: expirationDate || null,
        storage_location: storageLocation.trim() || null,
      });

      if (error) throw error;
      toast.success("Inventory item added");
      setItemOpen(false);
      setCatalogId("custom");
      setMedName("");
      setDosageForm("Tablet");
      setCustomDosageForm("");
      setStrengthValue("");
      setStrengthUnit("mg");
      setCustomStrengthUnit("");
      setInitialStock("0");
      setMinStock("5");
      setUnit("tablets");
      setExpirationDate("");
      setStorageLocation("");
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add inventory item");
    } finally {
      setSavingItem(false);
    }
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveItem) return;
    const qty = Number(moveQty);
    if (!qty || qty <= 0) {
      toast.error("Quantity must be greater than zero");
      return;
    }

    setSavingMove(true);
    const supabase = createClient();
    try {
      const { error } = await supabase.rpc("record_stock_movement", {
        p_inventory_item_id: moveItem.id,
        p_movement_type: moveType,
        p_quantity: qty,
        p_direction: moveType === "adjustment" ? moveDirection : "auto",
        p_reason: moveReason.trim() || undefined,
      });

      if (error) throw error;
      toast.success("Stock movement recorded");
      setMoveItem(null);
      setMoveQty("1");
      setMoveReason("");
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to record movement");
    } finally {
      setSavingMove(false);
    }
  };

  const handleConfirmDeleteItem = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("inventory_items")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success("Inventory item removed");
      setDeleteTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to remove inventory item");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold">Medication Stock</h3>
          <p className="text-xs text-muted-foreground">
            Track current balances, expiration dates, and atomic stock adjustments.
          </p>
        </div>

        {canEdit && (
          <Dialog open={itemOpen} onOpenChange={setItemOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1.5 h-4 w-4" />
                Add Inventory Item
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Add Inventory Item</DialogTitle>
                <DialogDescription>
                  Track a medication supply for this patient.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddItem} className="space-y-4">
                {catalog.length > 0 && (
                  <div className="grid gap-1.5">
                    <Label>Catalog Medication (optional)</Label>
                    <Select value={catalogId} onValueChange={handleCatalogPick}>
                      <SelectTrigger>
                        <SelectValue placeholder="Custom item" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="custom">Custom item</SelectItem>
                        {catalog.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {[c.generic_name, c.brand_name ? `(${c.brand_name})` : null, c.strength]
                              .filter(Boolean)
                              .join(" ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="grid gap-1.5">
                  <Label htmlFor="inv-name">Medication Name *</Label>
                  <Input
                    id="inv-name"
                    required
                    value={medName}
                    onChange={(e) => setMedName(e.target.value)}
                    placeholder="Metformin"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="inv-strength">Strength</Label>
                    <Input
                      id="inv-strength"
                      type="number"
                      step="any"
                      min="0"
                      value={strengthValue}
                      onChange={(e) => setStrengthValue(e.target.value)}
                      placeholder="500"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Strength Unit</Label>
                    <Select value={strengthUnit} onValueChange={setStrengthUnit}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STRENGTH_UNITS.map((u) => (
                          <SelectItem key={u} value={u}>
                            {u}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {strengthUnit === "Other" && (
                      <Input
                        value={customStrengthUnit}
                        onChange={(e) => setCustomStrengthUnit(e.target.value)}
                        placeholder="Custom unit"
                      />
                    )}
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Dosage Form</Label>
                    <Select value={dosageForm} onValueChange={setDosageForm}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select form" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Unspecified</SelectItem>
                        {DOSAGE_FORMS.map((form) => (
                          <SelectItem key={form} value={form}>
                            {form}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {dosageForm === "Other" && (
                      <Input
                        value={customDosageForm}
                        onChange={(e) => setCustomDosageForm(e.target.value)}
                        placeholder="Custom form"
                      />
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="inv-current">Opening Stock *</Label>
                    <Input
                      id="inv-current"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={initialStock}
                      onChange={(e) => setInitialStock(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="inv-min">Minimum Stock *</Label>
                    <Input
                      id="inv-min"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={minStock}
                      onChange={(e) => setMinStock(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="inv-unit">Unit *</Label>
                    <Input
                      id="inv-unit"
                      required
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="tablets"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="inv-exp">Expiration Date</Label>
                    <Input
                      id="inv-exp"
                      type="date"
                      value={expirationDate}
                      onChange={(e) => setExpirationDate(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="inv-loc">Storage Location</Label>
                    <Input
                      id="inv-loc"
                      value={storageLocation}
                      onChange={(e) => setStorageLocation(e.target.value)}
                      placeholder="Bedroom cabinet / Fridge"
                    />
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingItem}
                    onClick={() => setItemOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingItem}>
                    {savingItem && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    {savingItem ? "Saving..." : "Add Item"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Package className="h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium">No inventory items tracked</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add medication boxes or bottles to monitor stock levels and expiry.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y md:hidden">
                {items.map((item) => {
                  const isLow = Number(item.current_stock) <= Number(item.minimum_stock);
                  return (
                    <div key={item.id} className="space-y-2 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-sm">{item.medication_name}</p>
                          {(item.strength || item.dosage_form) && (
                            <p className="text-xs text-muted-foreground">
                              {[item.strength, item.dosage_form].filter(Boolean).join(" • ")}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-sm font-semibold">
                            {formatNumber(item.current_stock)} {item.unit}
                          </span>
                          {isLow && (
                            <Badge
                              variant="outline"
                              className="border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-400"
                            >
                              Low
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          Min: {formatNumber(item.minimum_stock)} {item.unit}
                        </span>
                        {item.expiration_date && (
                          <span>Exp: {formatDate(item.expiration_date)}</span>
                        )}
                        {item.storage_location && <span>{item.storage_location}</span>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 flex-1 text-xs"
                            onClick={() => {
                              setMoveItem(item);
                              setMoveType("dispensed");
                              setMoveQty("1");
                              setMoveReason("");
                            }}
                          >
                            <ArrowDownUp className="mr-1.5 h-3.5 w-3.5" />
                            Adjust Stock
                          </Button>
                          {isAdmin && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteTarget(item)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Medication</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead className="hidden sm:table-cell">Minimum</TableHead>
                      <TableHead className="hidden md:table-cell">Expiration</TableHead>
                      <TableHead className="hidden lg:table-cell">Location</TableHead>
                      {canEdit && <TableHead className="text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => {
                      const isLow = Number(item.current_stock) <= Number(item.minimum_stock);
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <p className="font-medium">{item.medication_name}</p>
                            {(item.strength || item.dosage_form) && (
                              <p className="text-xs text-muted-foreground">
                                {[item.strength, item.dosage_form].filter(Boolean).join(" • ")}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">
                                {formatNumber(item.current_stock)} {item.unit}
                              </span>
                              {isLow && (
                                <Badge
                                  variant="outline"
                                  className="border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-400"
                                >
                                  Low
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                            {formatNumber(item.minimum_stock)} {item.unit}
                          </TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                            {formatDate(item.expiration_date)}
                          </TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                            {item.storage_location || "—"}
                          </TableCell>
                          {canEdit && (
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setMoveItem(item);
                                    setMoveType("dispensed");
                                    setMoveQty("1");
                                    setMoveReason("");
                                  }}
                                >
                                  <ArrowDownUp className="mr-1.5 h-3.5 w-3.5" />
                                  Adjust
                                </Button>
                                {isAdmin && (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                    onClick={() => setDeleteTarget(item)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stock Movement Ledger</CardTitle>
          <CardDescription>Immutable audit trail of stock additions and deductions</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {movements.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No stock movements recorded yet.
            </p>
          ) : (
            <>
              <div className="divide-y md:hidden">
                {movements.map((m) => {
                  const inv = itemMap.get(m.inventory_item_id);
                  return (
                    <div key={m.id} className="space-y-1 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium">
                          {inv?.medication_name ?? "Item"}
                        </p>
                        <Badge
                          variant="outline"
                          className={getMovementBadgeClass(m.movement_type)}
                        >
                          {STOCK_MOVEMENT_LABELS[m.movement_type]}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Qty: {formatNumber(m.quantity)} • {formatNumber(m.stock_before)} →{" "}
                        <span className="font-medium text-foreground">
                          {formatNumber(m.stock_after)}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(m.created_at)}
                        {m.performed_by
                          ? ` • ${profileMap[m.performed_by] ?? "Caregiver"}`
                          : ""}
                      </p>
                      {m.reason && (
                        <p className="text-xs text-muted-foreground">{m.reason}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Balance</TableHead>
                      <TableHead className="hidden md:table-cell">By</TableHead>
                      <TableHead className="hidden lg:table-cell">Reason</TableHead>
                      <TableHead>When</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movements.map((m) => {
                      const inv = itemMap.get(m.inventory_item_id);
                      return (
                        <TableRow key={m.id}>
                          <TableCell className="font-medium">
                            {inv?.medication_name ?? "Item"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={getMovementBadgeClass(m.movement_type)}
                            >
                              {STOCK_MOVEMENT_LABELS[m.movement_type]}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatNumber(m.quantity)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatNumber(m.stock_before)} →{" "}
                            <span className="font-medium text-foreground">
                              {formatNumber(m.stock_after)}
                            </span>
                          </TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                            {m.performed_by ? profileMap[m.performed_by] ?? "Caregiver" : "—"}
                          </TableCell>
                          <TableCell className="hidden max-w-xs truncate text-xs text-muted-foreground lg:table-cell">
                            {m.reason || "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDateTime(m.created_at)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(moveItem)} onOpenChange={(v) => !v && setMoveItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Stock Movement</DialogTitle>
            <DialogDescription>
              {moveItem?.medication_name} — Current balance:{" "}
              {formatNumber(moveItem?.current_stock)} {moveItem?.unit}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecordMovement} className="space-y-4">
            <div className="grid gap-1.5">
              <Label>Movement Type</Label>
              <Select
                value={moveType}
                onValueChange={(v) => setMoveType(v as StockMovementType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="purchase">Purchase (+)</SelectItem>
                  <SelectItem value="restock">Restock (+)</SelectItem>
                  <SelectItem value="returned">Returned (+)</SelectItem>
                  <SelectItem value="dispensed">Dispensed (-)</SelectItem>
                  <SelectItem value="expired">Expired (-)</SelectItem>
                  <SelectItem value="damaged">Damaged (-)</SelectItem>
                  <SelectItem value="adjustment">Manual Adjustment</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {moveType === "adjustment" && (
              <div className="grid gap-1.5">
                <Label>Adjustment Direction</Label>
                <Select
                  value={moveDirection}
                  onValueChange={(v) => setMoveDirection(v as "increase" | "decrease")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="increase">Increase (+)</SelectItem>
                    <SelectItem value="decrease">Decrease (-)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="move-qty">Quantity ({moveItem?.unit}) *</Label>
              <Input
                id="move-qty"
                type="number"
                step="any"
                min="0.001"
                required
                value={moveQty}
                onChange={(e) => setMoveQty(e.target.value)}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="move-reason">Reason / Reference</Label>
              <Input
                id="move-reason"
                value={moveReason}
                onChange={(e) => setMoveReason(e.target.value)}
                placeholder="Pharmacy refill / morning dose..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingMove}
                onClick={() => setMoveItem(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingMove}>
                {savingMove && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {savingMove ? "Recording..." : "Save Movement"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
        title="Delete Inventory Item"
        description={`Are you sure you want to remove "${deleteTarget?.medication_name}" from inventory?`}
        confirmLabel="Delete Item"
        loadingLabel="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleConfirmDeleteItem}
      />
    </div>
  );
}
