import type { Metadata } from "next"
import { PersonDetail } from "@/components/people/person"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Person" }

const Page = async ({ params }: PageProps<"/people/[id]">) => {
  await requireMe({ permission: "canViewUsers" })
  return <PersonDetail id={(await params).id} />
}

export default Page
