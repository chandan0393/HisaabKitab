"use client";

import React from "react";
import {
  UtensilsCrossed,
  ShoppingBasket,
  ShoppingBag,
  Car,
  Ticket,
  HeartPulse,
  Home,
  GraduationCap,
  Landmark,
  TrendingUp,
  Sparkles,
  Tag,
  Briefcase,
  Laptop,
  Building2,
  Percent,
  Gift,
  Award,
  PlusCircle,
  ArrowLeftRight,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/format";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "Food & Dining": UtensilsCrossed,
  Groceries: ShoppingBasket,
  Shopping: ShoppingBag,
  "Travel & Transportation": Car,
  Entertainment: Ticket,
  "Medical & Healthcare": HeartPulse,
  "Rent & Utilities": Home,
  Education: GraduationCap,
  "EMI & Loans": Landmark,
  Investments: TrendingUp,
  "Personal Care": Sparkles,
  Other: Tag,
  "Monthly Salary": Briefcase,
  Freelancing: Laptop,
  "Business Income": Building2,
  Interest: Percent,
  Cashback: Gift,
  Bonuses: Award,
  "Other Income": PlusCircle,
  Transfer: ArrowLeftRight,
  Uncategorized: HelpCircle,
};

export function getCategoryIconComponent(category: string) {
  return ICON_MAP[category] || Tag;
}

/** Crisp, neutral Lucide category icon badge — replaces all emoji icons across Finora. */
export function CategoryIcon({
  category,
  size = "md",
  tone = "neutral",
  className,
}: {
  category: string;
  size?: "sm" | "md" | "lg";
  tone?: "neutral" | "income" | "accent" | "warning" | "danger";
  className?: string;
}) {
  const Icon = getCategoryIconComponent(category);

  const boxSizes = {
    sm: "h-8 w-8 rounded-lg",
    md: "h-10 w-10 rounded-xl",
    lg: "h-12 w-12 rounded-2xl",
  };
  const iconSizes = {
    sm: "h-4 w-4",
    md: "h-[18px] w-[18px]",
    lg: "h-5 w-5",
  };
  const tones = {
    neutral: "bg-[var(--bg-muted)] text-[var(--text-secondary)]",
    income: "bg-[var(--accent-soft)] text-[var(--accent)]",
    accent: "bg-[var(--accent-soft)] text-[var(--accent-text)]",
    warning: "bg-[var(--warning-soft)] text-[var(--warning)]",
    danger: "bg-[var(--danger-soft)] text-[var(--danger)]",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-[var(--border-subtle)]",
        boxSizes[size],
        tones[tone],
        className
      )}
    >
      <Icon className={iconSizes[size]} />
    </span>
  );
}
