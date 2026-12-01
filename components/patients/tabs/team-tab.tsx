"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Shield, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  canManageAdmin,
  formatDateTime,
  getInitials,
  getRoleBadgeClass,
  ROLE_LABELS,
  type MembershipRole,
  type MembershipStatus,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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

type MembershipRow = Database["public"]["Tables"]["patient_memberships"]["Row"];
type AuditRow = Database["public"]["Tables"]["audit_logs"]["Row"];

type TeamTabProps = {
  patientId: string;
  currentUserId: string;
  currentRole: MembershipRole | null;
  memberships: MembershipRow[];
  auditLogs: AuditRow[];
  profileMap: Record<string, string>;
};

export function TeamTab({
  patientId,
  currentUserId,
  currentRole,
  memberships,
  auditLogs,
  profileMap,
}: TeamTabProps) {
  const router = useRouter();
  const isAdmin = canManageAdmin(currentRole);
  const isOwner = currentRole === "owner";

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<MembershipRow | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [targetUserId, setTargetUserId] = useState("");
  const [role, setRole] = useState<MembershipRole>("caregiver");

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = targetUserId.trim();
    if (!/^[0-9a-fA-F-]{36}$/.test(cleanedId)) {
      toast.error("Enter a valid caregiver User ID (UUID from Profile Settings)");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("patient_memberships").insert({
        patient_id: patientId,
        user_id: cleanedId,
        role,
        status: "active",
        invited_by: currentUserId,
        joined_at: new Date().toISOString(),
      });

      if (error) throw error;
      toast.success("Care team member added");
      setTargetUserId("");
      setRole("caregiver");
      setOpen(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (member: MembershipRow, nextRole: MembershipRole) => {
    setUpdatingMemberId(member.id);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("patient_memberships")
        .update({ role: nextRole })
        .eq("id", member.id);

      if (error) throw error;
      toast.success("Member role updated");
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleStatusChange = async (member: MembershipRow, nextStatus: MembershipStatus) => {
    setUpdatingMemberId(member.id);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("patient_memberships")
        .update({
          status: nextStatus,
          joined_at:
            nextStatus === "active" && !member.joined_at
              ? new Date().toISOString()
              : member.joined_at,
        })
        .eq("id", member.id);

      if (error) throw error;
      toast.success("Member status updated");
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setIsRemoving(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("patient_memberships")
        .delete()
        .eq("id", removeTarget.id);

      if (error) throw error;
      toast.success("Member removed");
      setRemoveTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to remove member");
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold">Care Team Members</h3>
          <p className="text-xs text-muted-foreground">
            Manage who can view or update this patient&apos;s chart.
          </p>
        </div>

        {isAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <UserPlus className="mr-1.5 h-4 w-4" />
                Add Member
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add Care Team Member</DialogTitle>
                <DialogDescription>
                  Ask the caregiver for their User ID from their Profile Settings page.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddMember} className="space-y-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="member-uid">Caregiver User ID *</Label>
                  <Input
                    id="member-uid"
                    required
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    className="font-mono text-xs"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Role</Label>
                  <Select value={role} onValueChange={(v) => setRole(v as MembershipRole)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {isOwner && <SelectItem value="owner">Owner</SelectItem>}
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="caregiver">Caregiver</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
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
                    {saving ? "Adding..." : "Add Member"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="divide-y md:hidden">
            {memberships.map((m) => {
              const name = profileMap[m.user_id] ?? m.user_id.slice(0, 8);
              const canModifyRow =
                isAdmin &&
                m.user_id !== currentUserId &&
                (isOwner || m.role !== "owner");

              return (
                <div key={m.id} className="space-y-2.5 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-xs text-primary">
                          {getInitials(name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {name}
                          {m.user_id === currentUserId && (
                            <span className="ml-1.5 text-xs text-muted-foreground">(You)</span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(m.joined_at ?? m.created_at)}
                        </p>
                      </div>
                    </div>
                    {canModifyRow && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setRemoveTarget(m)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canModifyRow ? (
                      <>
                        <Select
                          value={m.role}
                          disabled={updatingMemberId === m.id}
                          onValueChange={(v) => handleRoleChange(m, v as MembershipRole)}
                        >
                          <SelectTrigger className="h-8 flex-1 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {isOwner && <SelectItem value="owner">Owner</SelectItem>}
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="caregiver">Caregiver</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select
                          value={m.status}
                          disabled={updatingMemberId === m.id}
                          onValueChange={(v) => handleStatusChange(m, v as MembershipStatus)}
                        >
                          <SelectTrigger className="h-8 flex-1 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="invited">Invited</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                          </SelectContent>
                        </Select>
                      </>
                    ) : (
                      <>
                        <Badge variant="outline" className={getRoleBadgeClass(m.role)}>
                          {ROLE_LABELS[m.role]}
                        </Badge>
                        <Badge variant="secondary" className="capitalize">
                          {m.status}
                        </Badge>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Joined</TableHead>
                  {isAdmin && <TableHead className="w-12" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {memberships.map((m) => {
                  const name = profileMap[m.user_id] ?? m.user_id.slice(0, 8);
                  const canModifyRow =
                    isAdmin &&
                    m.user_id !== currentUserId &&
                    (isOwner || m.role !== "owner");

                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-primary/10 text-xs text-primary">
                              {getInitials(name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium">
                              {name}
                              {m.user_id === currentUserId && (
                                <span className="ml-1.5 text-xs text-muted-foreground">(You)</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {canModifyRow ? (
                          <Select
                            value={m.role}
                            disabled={updatingMemberId === m.id}
                            onValueChange={(v) => handleRoleChange(m, v as MembershipRole)}
                          >
                            <SelectTrigger className="h-8 w-32 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {isOwner && <SelectItem value="owner">Owner</SelectItem>}
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="caregiver">Caregiver</SelectItem>
                              <SelectItem value="viewer">Viewer</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge variant="outline" className={getRoleBadgeClass(m.role)}>
                            {ROLE_LABELS[m.role]}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {canModifyRow ? (
                          <Select
                            value={m.status}
                            disabled={updatingMemberId === m.id}
                            onValueChange={(v) => handleStatusChange(m, v as MembershipStatus)}
                          >
                            <SelectTrigger className="h-8 w-28 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="invited">Invited</SelectItem>
                              <SelectItem value="inactive">Inactive</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge variant="secondary" className="capitalize">
                            {m.status}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                        {formatDateTime(m.joined_at ?? m.created_at)}
                      </TableCell>
                      {isAdmin && (
                        <TableCell>
                          {canModifyRow && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => setRemoveTarget(m)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {isAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-base">Audit Logs</CardTitle>
            </div>
            <CardDescription>System change log visible only to owners and admins</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {auditLogs.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No audit log entries recorded for this patient yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Table</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-medium">{log.action}</TableCell>
                      <TableCell className="font-mono text-xs">{log.table_name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {log.performed_by ? profileMap[log.performed_by] ?? "System" : "System"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(log.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(next) => !next && setRemoveTarget(null)}
        title="Remove Care Team Member"
        description={`Remove ${removeTarget ? (profileMap[removeTarget.user_id] ?? "this member") : "this member"} from this patient's care team? They will immediately lose access to the chart.`}
        confirmLabel="Remove Member"
        loadingLabel="Removing..."
        isLoading={isRemoving}
        onConfirm={handleConfirmRemove}
      />
    </div>
  );
}
