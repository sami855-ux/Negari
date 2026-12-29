import { CircleAlert, Construction, Droplet, Lightbulb, type LucideIcon, ShieldAlert, Trash2, TreePine, Zap } from "lucide-react"

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  construction: Construction,
  trash: Trash2,
  droplet: Droplet,
  lightbulb: Lightbulb,
  zap: Zap,
  shield: ShieldAlert,
  tree: TreePine,
  alert: CircleAlert,
}
