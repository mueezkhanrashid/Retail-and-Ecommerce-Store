"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { CreditDashboard } from "@/components/account/credit-panel";

export default function AccountCreditPage() {
  return (
    <div className="storefront min-h-screen">
      <StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container py-8">
        <Link href="/account" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> My Account</Link>
        <h1 className="mb-1 text-3xl font-bold tracking-tight">My <span className="text-gradient">Store Credit</span></h1>
        <p className="mb-6 text-sm text-muted-foreground">Buy now, pay later — track your balance and pay it off little by little.</p>
        <CreditDashboard />
      </div>
    </div>
  );
}
