import {
  Briefcase,
  Calculator,
  ChefHat,
  ConciergeBell,
  CookingPot,
  Cpu,
  Megaphone,
  ShieldCheck,
  TrendingUp,
  Truck,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";

const MAPA: Record<string, LucideIcon> = {
  "trending-up": TrendingUp,
  megaphone: Megaphone,
  cpu: Cpu,
  "shield-check": ShieldCheck,
  "cooking-pot": CookingPot,
  calculator: Calculator,
  briefcase: Briefcase,
  truck: Truck,
  "chef-hat": ChefHat,
  "concierge-bell": ConciergeBell,
};

export function AreaIcon({ icono, className }: { icono: string | null; className?: string }) {
  const Icon = (icono && MAPA[icono]) || LayoutGrid;
  return <Icon className={className} />;
}
