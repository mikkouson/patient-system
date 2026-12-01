"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  DOSAGE_FORMS,
  MEDICATION_ROUTES,
  STRENGTH_UNITS,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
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

type CatalogItem = Database["public"]["Tables"]["medication_catalog"]["Row"];

export function CatalogManager({
  items,
  canAdd,
}: {
  items: CatalogItem[];
  canAdd: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [genericName, setGenericName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [strengthValue, setStrengthValue] = useState("");
  const [strengthUnit, setStrengthUnit] = useState("mg");
  const [customStrengthUnit, setCustomStrengthUnit] = useState("");
  const [dosageForm, setDosageForm] = useState("Tablet");
  const [customDosageForm, setCustomDosageForm] = useState("");
  const [route, setRoute] = useState("Oral");
  const [customRoute, setCustomRoute] = useState("");
  const [description, setDescription] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.generic_name.toLowerCase().includes(q) ||
        (item.brand_name?.toLowerCase().includes(q) ?? false) ||
        (item.strength?.toLowerCase().includes(q) ?? false) ||
        (item.dosage_form?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genericName.trim()) {
      toast.error("Generic name is required");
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
    const resolvedRoute =
      route === "none"
        ? null
        : route === "Other"
          ? customRoute.trim() || null
          : route;

    setSaving(true);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("medication_catalog").insert({
        generic_name: genericName.trim(),
        brand_name: brandName.trim() || null,
        strength: resolvedStrength,
        dosage_form: resolvedDosageForm,
        route: resolvedRoute,
        description: description.trim() || null,
      });
      if (error) throw error;
      toast.success("Medication added to catalog");
      setGenericName("");
      setBrandName("");
      setStrengthValue("");
      setStrengthUnit("mg");
      setCustomStrengthUnit("");
      setDosageForm("Tablet");
      setCustomDosageForm("");
      setRoute("Oral");
      setCustomRoute("");
      setDescription("");
      setOpen(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add medication");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Medication Catalog</h1>
          <p className="text-sm text-muted-foreground">
            Shared master reference of generic and brand medications for prescriptions and inventory.
          </p>
        </div>
        {canAdd && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-1.5 h-4 w-4" />
                Add Medication
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Add Catalog Medication</DialogTitle>
                <DialogDescription>
                  Add a reusable medication entry for orders and stock tracking.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="generic-name">Generic Name *</Label>
                    <Input
                      id="generic-name"
                      required
                      value={genericName}
                      onChange={(e) => setGenericName(e.target.value)}
                      placeholder="Amlodipine"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="brand-name">Brand Name</Label>
                    <Input
                      id="brand-name"
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      placeholder="Norvasc"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="strength-value">Strength</Label>
                    <Input
                      id="strength-value"
                      type="number"
                      step="any"
                      min="0"
                      value={strengthValue}
                      onChange={(e) => setStrengthValue(e.target.value)}
                      placeholder="5"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Unit</Label>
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
                        placeholder="Enter custom unit"
                        required={Boolean(strengthValue.trim())}
                      />
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Dosage Form</Label>
                    <Select value={dosageForm} onValueChange={setDosageForm}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select dosage form" />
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
                        placeholder="Enter dosage form"
                      />
                    )}
                  </div>

                  <div className="grid gap-1.5">
                    <Label>Route</Label>
                    <Select value={route} onValueChange={setRoute}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select route" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Unspecified</SelectItem>
                        {MEDICATION_ROUTES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {route === "Other" && (
                      <Input
                        value={customRoute}
                        onChange={(e) => setCustomRoute(e.target.value)}
                        placeholder="Enter route"
                      />
                    )}
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Calcium channel blocker for hypertension..."
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    {saving ? "Saving..." : "Save Medication"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search generic name, brand, strength..."
          className="pl-9"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <BookOpen className="h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium">No medications in catalog</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {canAdd
                  ? "Add medications here to reuse them across patient orders."
                  : "Create or join a patient chart as care staff to add catalog entries."}
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y md:hidden">
                {filtered.map((item) => (
                  <div key={item.id} className="space-y-1 p-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-sm">{item.generic_name}</p>
                      {item.strength && (
                        <span className="shrink-0 text-xs font-medium text-primary">
                          {item.strength}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[item.brand_name, item.dosage_form, item.route]
                        .filter(Boolean)
                        .join(" • ") || "—"}
                    </p>
                    {item.description && (
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Generic Name</TableHead>
                      <TableHead>Brand</TableHead>
                      <TableHead>Strength</TableHead>
                      <TableHead>Form</TableHead>
                      <TableHead>Route</TableHead>
                      <TableHead className="hidden md:table-cell">Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.generic_name}</TableCell>
                        <TableCell>{item.brand_name || "—"}</TableCell>
                        <TableCell>{item.strength || "—"}</TableCell>
                        <TableCell>{item.dosage_form || "—"}</TableCell>
                        <TableCell>{item.route || "—"}</TableCell>
                        <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell">
                          {item.description || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
