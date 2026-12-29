import type { Metadata } from "next"
import { Notifications } from "@/components/account/notifications"

export const metadata: Metadata = { title: "Notifications" }

const Page = () => <Notifications />

export default Page
