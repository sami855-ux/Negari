"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/bits"

const loading = () => <Skeleton className="size-full min-h-52" />

export const ReportMap = dynamic(() => import("./report-map"), { ssr: false, loading })
export const PlacePicker = dynamic(() => import("./place-picker"), { ssr: false, loading })
export const RegionEditor = dynamic(() => import("./region-editor"), { ssr: false, loading })
export const AreaMap = dynamic(() => import("./area-map"), { ssr: false, loading })
