import type { Metadata } from "next"
import { Messages } from "@/components/messages/messages"

export const metadata: Metadata = { title: "Messages" }

const Page = () => <Messages />

export default Page
