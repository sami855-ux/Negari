import type { Metadata } from "next"
import { Categories } from "@/components/admin/categories"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Categories" }

const Page = async () => {
  await requireMe({ permission: "canManageCategories" })
  return <Categories />
}

export default Page
