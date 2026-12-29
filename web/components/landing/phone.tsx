import clsx from "clsx"
import Image, { type StaticImageData } from "next/image"

type Props = { image: StaticImageData; alt: string; className?: string; priority?: boolean }

export const Phone = ({ image, alt, className, priority }: Props) => (
  <span className={clsx("block overflow-hidden rounded-[2.4rem] bg-ink p-1.75 shadow-float", className)}>
    <Image src={image} alt={alt} priority={priority} sizes="300px" className="w-full rounded-[2rem]" />
  </span>
)
