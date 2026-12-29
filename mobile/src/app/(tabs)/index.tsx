import { CitizenHome } from "@/components/home/citizen"
import { StaffHome } from "@/components/home/staff"
import { WorkerHome } from "@/components/home/worker"
import { useMe } from "@/lib/session"

export default function HomePage() {
  const { role } = useMe()
  if (role === "CITIZEN") return <CitizenHome />
  if (role === "WORKER") return <WorkerHome />
  return <StaffHome />
}
