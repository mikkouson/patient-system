"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, FileText, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  canEditClinical,
  canManageAdmin,
  CARE_NOTE_CATEGORIES,
  formatDateTime,
  type MembershipRole,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CareNoteRow = Database["public"]["Tables"]["care_notes"]["Row"];

type CareNotesTabProps = {
  patientId: string;
  userId: string;
  role: MembershipRole | null;
  notes: CareNoteRow[];
  profileMap: Record<string, string>;
};

const QUICK_TEMPLATES: Record<string, string[]> = {
  turning: [
    "Turned to Left side — skin intact, comfortable",
    "Turned to Right side — skin intact, comfortable",
    "Positioned Supine — pillows placed for support",
    "Head elevated 30°",
  ],
  feeding: [
    "6 scoops Glucerna SR in 240 mL water — tolerated well",
    "NGT feeding completed, water flush 50 mL, no residual",
    "Oral feeding completed — good appetite, no choking",
  ],
  suction: [
    "Oral suctioning done — scant clear secretions, SpO2 stable",
    "Tracheal suctioning done — moderate secretions cleared, tolerated well",
    "Nasal suctioning done — airway clear",
  ],
  pt: [
    "Passive ROM exercises completed (30 mins) — tolerated well",
    "Active-assisted ROM & stretching completed",
    "Chest PT & percussion done",
  ],
  output_hygiene: [
    "Diaper changed — urine output logged",
    "Bowel movement — diaper changed & cleaned",
    "Sponge bath & oral care completed",
  ],
};

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toLocalDateKey(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function CareNotesTab({
  patientId,
  userId,
  role,
  notes,
  profileMap,
}: CareNotesTabProps) {
  const router = useRouter();
  const canEdit = canEditClinical(role);
  const isAdmin = canManageAdmin(role);

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<CareNoteRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CareNoteRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [category, setCategory] = useState("feeding");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [recordedAt, setRecordedAt] = useState(() => toLocalDateTimeInput(new Date()));

  const filtered = useMemo(() => {
    return notes.filter((n) => {
      if (categoryFilter !== "all" && n.category !== categoryFilter) {
        return false;
      }
      if (dateFilter && toLocalDateKey(n.recorded_at) !== dateFilter) {
        return false;
      }
      return true;
    });
  }, [notes, categoryFilter, dateFilter]);

  const openCreate = (presetCategory = "feeding") => {
    setEditingNote(null);
    setCategory(presetCategory);
    setTitle("");
    setContent("");
    setRecordedAt(toLocalDateTimeInput(new Date()));
    setOpen(true);
  };

  const openEdit = (note: CareNoteRow) => {
    setEditingNote(note);
    setCategory(note.category);
    setTitle(note.title ?? "");
    setContent(note.content);
    setRecordedAt(toLocalDateTimeInput(new Date(note.recorded_at)));
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      toast.error("Note content is required");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    try {
      const recordedIso = recordedAt
        ? new Date(recordedAt).toISOString()
        : new Date().toISOString();

      if (editingNote) {
        const { error } = await supabase
          .from("care_notes")
          .update({
            category,
            title: title.trim() || null,
            content: content.trim(),
            recorded_at: recordedIso,
          })
          .eq("id", editingNote.id);
        if (error) throw error;
        toast.success("Care note updated");
      } else {
        const { error } = await supabase.from("care_notes").insert({
          patient_id: patientId,
          category,
          title: title.trim() || null,
          content: content.trim(),
          recorded_at: recordedIso,
          recorded_by: userId,
        });
        if (error) throw error;
        toast.success("Care note added");
      }
      setOpen(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save care note");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("care_notes")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success("Care note deleted");
      setDeleteTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete care note");
    } finally {
      setIsDeleting(false);
    }
  };

  const templates = QUICK_TEMPLATES[category] ?? [];

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => openCreate("feeding")}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Feeding
          </Button>
          <Button size="sm" variant="secondary" onClick={() => openCreate("turning")}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Turning
          </Button>
          <Button size="sm" variant="secondary" onClick={() => openCreate("suction")}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Suctioning
          </Button>
          <Button size="sm" variant="secondary" onClick={() => openCreate("pt")}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            PT
          </Button>
          <Button size="sm" variant="secondary" onClick={() => openCreate("output_hygiene")}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Output / Hygiene
          </Button>
          <Button size="sm" variant="outline" onClick={() => openCreate("general")}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Other Note
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={categoryFilter === "all" ? "default" : "outline"}
            className="h-8 text-xs"
            onClick={() => setCategoryFilter("all")}
          >
            All
          </Button>
          {CARE_NOTE_CATEGORIES.map((cat) => (
            <Button
              key={cat.value}
              size="sm"
              variant={categoryFilter === cat.value ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setCategoryFilter(cat.value)}
            >
              {cat.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-8 w-44 pl-8 text-xs"
            />
          </div>
          {dateFilter && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title="Clear date filter"
              onClick={() => setDateFilter("")}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="h-8 w-8 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium">No care notes found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Log turning, feeding, suctioning, PT sessions, output/hygiene, or daily observations.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((note) => {
            const canEditNote =
              isAdmin || (role === "caregiver" && note.recorded_by === userId);
            const categoryLabel =
              CARE_NOTE_CATEGORIES.find((c) => c.value === note.category)?.label ??
              note.category;

            return (
              <Card key={note.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="capitalize">
                          {categoryLabel}
                        </Badge>
                        {note.title && (
                          <CardTitle className="text-base">{note.title}</CardTitle>
                        )}
                      </div>
                      <CardDescription className="mt-1 text-xs">
                        {formatDateTime(note.recorded_at)} •{" "}
                        {note.recorded_by
                          ? profileMap[note.recorded_by] ?? "Caregiver"
                          : "Caregiver"}
                      </CardDescription>
                    </div>
                    {(canEditNote || isAdmin) && (
                      <div className="flex items-center gap-1">
                        {canEditNote && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground"
                            onClick={() => openEdit(note)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {isAdmin && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeleteTarget(note)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">
                    {note.content}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={(next) => !saving && setOpen(next)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingNote ? "Edit Care Note" : "New Care Note"}</DialogTitle>
            <DialogDescription>
              Log feeding, turning, suctioning, PT, hygiene, or clinical observations with date and time.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CARE_NOTE_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="note-date">Date &amp; Time *</Label>
                <Input
                  id="note-date"
                  type="datetime-local"
                  required
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="note-title">Title (optional)</Label>
              <Input
                id="note-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 10AM Feeding / 2-Hour Turn / Morning PT"
              />
            </div>

            {templates.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Quick Fill</Label>
                <div className="flex flex-wrap gap-1.5">
                  {templates.map((tpl) => (
                    <Button
                      key={tpl}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-auto whitespace-normal py-1 text-left text-xs"
                      onClick={() =>
                        setContent((prev) => (prev ? `${prev}\n${tpl}` : tpl))
                      }
                    >
                      {tpl}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="note-content">Details *</Label>
              <Textarea
                id="note-content"
                rows={4}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write position, volume, secretions, exercises, tolerance, or observations..."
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
                {saving ? "Saving..." : editingNote ? "Save Changes" : "Add Note"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
        title="Delete Care Note"
        description="Are you sure you want to delete this care note? This action cannot be undone."
        confirmLabel="Delete Note"
        loadingLabel="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
