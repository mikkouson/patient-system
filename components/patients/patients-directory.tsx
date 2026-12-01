"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Plus, Search, Users } from "lucide-react";
import type { Database } from "@/lib/supabase/database.types";
import {
  calculateAge,
  formatPatientName,
  getInitials,
  getRoleBadgeClass,
  ROLE_LABELS,
  type MembershipRole,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PatientFormDialog } from "@/components/patients/patient-form-dialog";

type PatientRow = Database["public"]["Tables"]["patients"]["Row"];

type PatientDirectoryItem = {
  patient: PatientRow;
  role: MembershipRole | null;
  activeMedCount: number;
};

export function PatientsDirectory({ items }: { items: PatientDirectoryItem[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(({ patient }) => {
      const name = formatPatientName(patient).toLowerCase();
      return (
        name.includes(q) ||
        (patient.blood_type?.toLowerCase().includes(q) ?? false) ||
        (patient.allergies?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Patients</h1>
          <p className="text-sm text-muted-foreground">
            All patient charts you have access to as part of a care team.
          </p>
        </div>
        <PatientFormDialog
          mode="create"
          trigger={
            <Button>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Patient
            </Button>
          }
        />
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, blood type, or allergy..."
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Users className="h-9 w-9 text-muted-foreground/60" />
            <h3 className="mt-3 text-sm font-medium">
              {items.length === 0 ? "No patients yet" : "No matching patients"}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              {items.length === 0
                ? "Add a patient to begin tracking prescriptions, schedules, vitals, and documents."
                : "Try adjusting your search query."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ patient, role, activeMedCount }) => {
            const fullName = formatPatientName(patient);
            const age = calculateAge(patient.birth_date);

            return (
              <Link key={patient.id} href={`/dashboard/patients/${patient.id}`}>
                <Card className="h-full transition-colors hover:border-primary/40 hover:bg-muted/20">
                  <CardContent className="flex h-full flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                              {getInitials(fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <h3 className="truncate font-semibold leading-tight">{fullName}</h3>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {[
                                age !== null ? `${age} yrs` : null,
                                patient.sex
                                  ? patient.sex.charAt(0).toUpperCase() + patient.sex.slice(1)
                                  : null,
                                patient.blood_type,
                              ]
                                .filter(Boolean)
                                .join(" • ") || "Demographics pending"}
                            </p>
                          </div>
                        </div>
                        {role && (
                          <Badge variant="outline" className={getRoleBadgeClass(role)}>
                            {ROLE_LABELS[role]}
                          </Badge>
                        )}
                      </div>

                      {patient.allergies && (
                        <div className="mt-3 rounded-md border border-rose-500/20 bg-rose-500/5 px-2.5 py-1.5 text-xs text-rose-700 dark:text-rose-400">
                          <span className="font-medium">Allergies:</span>{" "}
                          <span className="line-clamp-1">{patient.allergies}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                      <span>
                        {activeMedCount} active {activeMedCount === 1 ? "medication" : "medications"}
                      </span>
                      <span className="inline-flex items-center font-medium text-foreground">
                        Open chart
                        <ArrowRight className="ml-1 h-3.5 w-3.5" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
