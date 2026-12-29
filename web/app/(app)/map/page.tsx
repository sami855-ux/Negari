import type { Metadata } from "next"
import { MapView } from "@/components/map/map-view"

export const metadata: Metadata = { title: "Map" }

const Page = () => <MapView />

export default Page
