import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  ArrowRight,
  ClipboardList,
  FileText,
  HeartPulse,
  Package,
  Pill,
  ShieldCheck,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeSwitcher } from "@/components/theme-switcher";

async function NavActions() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims);

  if (isAuthenticated) {
    return (
      <div className="flex items-center gap-2">
        <ThemeSwitcher />
        <Button asChild size="sm">
          <Link href="/dashboard">
            Open Dashboard
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <ThemeSwitcher />
      <Button asChild variant="ghost" size="sm">
        <Link href="/auth/login">Sign in</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/auth/sign-up">Get started</Link>
      </Button>
    </div>
  );
}

async function HeroCTA() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims);

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {isAuthenticated ? (
        <Button asChild size="lg">
          <Link href="/dashboard">
            Go to Dashboard
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      ) : (
        <>
          <Button asChild size="lg">
            <Link href="/auth/sign-up">
              Create Care Account
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/auth/login">Sign in</Link>
          </Button>
        </>
      )}
    </div>
  );
}

const FEATURES = [
  {
    icon: Pill,
    title: "Medication Orders & Schedules",
    description:
      "Track active prescriptions, PRN orders, hold reasons, status history, and day-of-week dosing schedules.",
  },
  {
    icon: ClipboardList,
    title: "Medication Administration Record",
    description:
      "Log administered, missed, skipped, refused, or held doses with timestamped caregiver accountability.",
  },
  {
    icon: Package,
    title: "Inventory & Stock Ledger",
    description:
      "Monitor medication stock levels, low-stock alerts, expiration dates, and atomic stock movement history.",
  },
  {
    icon: Activity,
    title: "Vital Signs Monitoring",
    description:
      "Capture blood pressure, heart rate, temperature, SpO2, respiratory rate, blood glucose, and weight.",
  },
  {
    icon: FileText,
    title: "Care Notes & Medical Documents",
    description:
      "Keep shift handoffs, clinical observations, prescriptions, and lab results organized in one chart.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based Care Team Access",
    description:
      "Database-enforced Row Level Security across owners, admins, caregivers, and viewers per patient.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <HeartPulse className="h-4 w-4" />
            </div>
            <span>CareLedger</span>
          </Link>
          <Suspense
            fallback={
              <div className="flex items-center gap-2">
                <div className="h-8 w-20 animate-pulse rounded-md bg-muted" />
              </div>
            }
          >
            <NavActions />
          </Suspense>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto flex max-w-6xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:py-28">
          <Badge variant="secondary" className="mb-5 gap-1.5 px-3 py-1">
            <Users className="h-3.5 w-3.5" />
            Patient Care & Medication Management
          </Badge>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Coordinated patient care, from daily MAR to vitals and stock
          </h1>
          <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            A secure, structured clinical workspace for families and care teams to manage
            prescriptions, dosing schedules, inventory, vital signs, and medical records.
          </p>
          <div className="mt-8">
            <Suspense
              fallback={<div className="h-10 w-44 animate-pulse rounded-md bg-muted" />}
            >
              <HeroCTA />
            </Suspense>
          </div>
        </section>

        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="mb-10 text-center">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Everything in one patient chart
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Built on PostgreSQL Row Level Security and structured clinical workflows.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card key={feature.title} className="bg-card">
                    <CardHeader className="pb-3">
                      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-md border bg-muted/60">
                        <Icon className="h-4 w-4 text-foreground" />
                      </div>
                      <CardTitle className="text-base">{feature.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <CardDescription className="text-sm leading-relaxed">
                        {feature.description}
                      </CardDescription>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 text-xs text-muted-foreground sm:px-6">
          <span>CareLedger Patient System</span>
          <span>Secured with Supabase Auth & PostgreSQL RLS</span>
        </div>
      </footer>
    </div>
  );
}
