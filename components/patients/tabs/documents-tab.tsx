"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileUp, FolderOpen, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  canEditClinical,
  canManageAdmin,
  DOCUMENT_TYPE_LABELS,
  formatDateTime,
  formatFileSize,
  type DocumentType,
  type MembershipRole,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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

type DocumentRow = Database["public"]["Tables"]["medical_documents"]["Row"];

type DocumentsTabProps = {
  patientId: string;
  userId: string;
  role: MembershipRole | null;
  documents: DocumentRow[];
  profileMap: Record<string, string>;
};

const DOC_TYPES = Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[];

export function DocumentsTab({
  patientId,
  userId,
  role,
  documents,
  profileMap,
}: DocumentsTabProps) {
  const router = useRouter();
  const canEdit = canEditClinical(role);
  const isAdmin = canManageAdmin(role);

  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [docName, setDocName] = useState("");
  const [docType, setDocType] = useState<DocumentType>("prescription");
  const [notes, setNotes] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    if (selected && !docName) {
      setDocName(selected.name);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Please choose a file to upload");
      return;
    }

    setUploading(true);
    const supabase = createClient();
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${patientId}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("medical-documents")
        .upload(storagePath, file, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase.from("medical_documents").insert({
        patient_id: patientId,
        document_name: docName.trim() || file.name,
        document_type: docType,
        storage_path: storagePath,
        mime_type: file.type || null,
        file_size: file.size,
        uploaded_by: userId,
        notes: notes.trim() || null,
      });

      if (dbError) {
        await supabase.storage.from("medical-documents").remove([storagePath]);
        throw dbError;
      }

      toast.success("Document uploaded");
      setOpen(false);
      setFile(null);
      setDocName("");
      setNotes("");
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to upload document");
    } finally {
      setUploading(false);
    }
  };

  const handleOpenDocument = async (doc: DocumentRow) => {
    setOpeningDocId(doc.id);
    const supabase = createClient();
    try {
      const { data, error } = await supabase.storage
        .from("medical-documents")
        .createSignedUrl(doc.storage_path, 300);

      if (error || !data?.signedUrl) {
        toast.error(error?.message ?? "Failed to open document");
        return;
      }

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } finally {
      setOpeningDocId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const supabase = createClient();
    try {
      const { error: dbError } = await supabase
        .from("medical_documents")
        .delete()
        .eq("id", deleteTarget.id);

      if (dbError) throw dbError;

      await supabase.storage.from("medical-documents").remove([deleteTarget.storage_path]);
      toast.success("Document removed");
      setDeleteTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to remove document");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold">Medical Documents</h3>
          <p className="text-xs text-muted-foreground">
            Prescriptions, lab results, clinical abstracts, and certificates stored privately.
          </p>
        </div>

        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <FileUp className="mr-1.5 h-4 w-4" />
                Upload Document
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Upload Medical Document</DialogTitle>
                <DialogDescription>
                  PDF, JPEG, PNG, WebP, or text files up to 20 MB.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleUpload} className="space-y-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="doc-file">File *</Label>
                  <Input
                    id="doc-file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                    required
                    onChange={handleFileChange}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="doc-name">Document Name *</Label>
                    <Input
                      id="doc-name"
                      required
                      value={docName}
                      onChange={(e) => setDocName(e.target.value)}
                      placeholder="CBC Lab Result"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Document Type</Label>
                    <Select
                      value={docType}
                      onValueChange={(v) => setDocType(v as DocumentType)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DOC_TYPES.map((dt) => (
                          <SelectItem key={dt} value={dt}>
                            {DOCUMENT_TYPE_LABELS[dt]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="doc-notes">Notes</Label>
                  <Textarea
                    id="doc-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Clinic name, test date, summary..."
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={uploading}
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={uploading}>
                    {uploading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    {uploading ? "Uploading..." : "Upload"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <FolderOpen className="h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium">No documents uploaded</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Upload prescriptions, lab reports, or medical certificates to keep them accessible.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y md:hidden">
                {documents.map((doc) => (
                  <div key={doc.id} className="space-y-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{doc.document_name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="text-[11px]">
                            {DOCUMENT_TYPE_LABELS[doc.document_type]}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatFileSize(doc.file_size)}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={openingDocId === doc.id}
                          onClick={() => handleOpenDocument(doc)}
                        >
                          {openingDocId === doc.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        {isAdmin && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeleteTarget(doc)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(doc.uploaded_at)}
                      {doc.uploaded_by
                        ? ` • ${profileMap[doc.uploaded_by] ?? "Caregiver"}`
                        : ""}
                    </p>
                    {doc.notes && (
                      <p className="text-xs text-muted-foreground">{doc.notes}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Document</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="hidden sm:table-cell">Size</TableHead>
                      <TableHead className="hidden md:table-cell">Uploaded By</TableHead>
                      <TableHead className="hidden md:table-cell">Uploaded At</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {documents.map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell>
                          <p className="font-medium">{doc.document_name}</p>
                          {doc.notes && (
                            <p className="line-clamp-1 text-xs text-muted-foreground">
                              {doc.notes}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {DOCUMENT_TYPE_LABELS[doc.document_type]}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                          {formatFileSize(doc.file_size)}
                        </TableCell>
                        <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                          {doc.uploaded_by ? profileMap[doc.uploaded_by] ?? "Caregiver" : "—"}
                        </TableCell>
                        <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                          {formatDateTime(doc.uploaded_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={openingDocId === doc.id}
                              onClick={() => handleOpenDocument(doc)}
                            >
                              {openingDocId === doc.id ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="mr-1.5 h-3.5 w-3.5" />
                              )}
                              Open
                            </Button>
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => setDeleteTarget(doc)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
        title="Delete Medical Document"
        description={`Permanently delete "${deleteTarget?.document_name}" and remove its file from storage?`}
        confirmLabel="Delete Document"
        loadingLabel="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
