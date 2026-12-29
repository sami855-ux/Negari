import clsx from "clsx"
import Image, { type StaticImageData } from "next/image"
import { ROLES } from "@/lib/format"
import type { Role } from "@/lib/types"
import admin from "@/public/screens/admin.webp"
import citizen from "@/public/screens/citizen.webp"
import officer from "@/public/screens/officer.webp"
import worker from "@/public/screens/worker.webp"
import { Phone } from "./phone"

type Side = { role: Role; title: string; text: string; image: StaticImageData; alt: string; isPhone?: boolean }

const SIDES: Side[] = [
  {
    role: "CITIZEN",
    title: "Report it in about a minute",
    text: "Take a photo, mark the place and send it. If a neighbor was faster, add your voice to their report instead.",
    image: citizen,
    alt: "The home screen of a resident with their open reports",
    isPhone: true,
  },
  {
    role: "OFFICER",
    title: "Only what happens in your area",
    text: "Check what comes in, ask for details, give it to the right worker and see at once what runs late.",
    image: officer,
    alt: "The overview of an officer with the reports of one area",
  },
  {
    role: "ADMIN",
    title: "The whole city on one page",
    text: "Draw regions, invite staff, decide what each role can do and see where reports get stuck.",
    image: admin,
    alt: "The overview of an administrator",
  },
  {
    role: "WORKER",
    title: "A clear list for the day",
    text: "Tasks in the order they are due, the way to the place, and a photo when the work is done.",
    image: worker,
    alt: "The task list of a worker",
    isPhone: true,
  },
]

export const Sides = () => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
    {SIDES.map(({ role, title, text, image, alt, isPhone }) => (
      <article key={role} data-role={role} className={clsx("group flex h-[36rem] flex-col overflow-hidden rounded-[2.25rem] bg-role-soft sm:h-[40rem]", isPhone ? "lg:col-span-5" : "lg:col-span-7")}>
        <div className="p-7 sm:p-10">
          <p className="flex items-center gap-2.5 font-semibold text-role">
            <span className="size-2.5 rounded-full bg-role" aria-hidden />
            {ROLES[role].name}
          </p>
          <h3 className="display mt-3 text-[clamp(1.75rem,3vw,2.4rem)] !leading-[1.1] text-role-deep">{title}</h3>
          <p className="mt-3 max-w-[44ch] text-lg leading-relaxed text-role-deep/80">{text}</p>
        </div>
        {isPhone ? (
          <div className="relative min-h-0 grow">
            <Phone image={image} alt={alt} className="mx-auto w-66 transition-transform duration-500 ease-out group-hover:-translate-y-2" />
          </div>
        ) : (
          <div className="relative min-h-0 grow pl-7 sm:pl-10">
            <Image
              src={image}
              alt={alt}
              sizes="(min-width: 1024px) 860px, 160vw"
              className="h-auto w-[56rem] max-w-none rounded-tl-3xl shadow-float transition-transform duration-500 ease-out group-hover:-translate-x-2 group-hover:-translate-y-2"
            />
          </div>
        )}
      </article>
    ))}
  </div>
)
