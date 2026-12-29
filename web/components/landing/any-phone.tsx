import { Send, Smartphone } from "lucide-react"
import type { ReactNode } from "react"
import { buttonStyle } from "@/components/ui/button"

const Bubble = ({ children, isMine, delay }: { children: ReactNode; isMine?: boolean; delay: number }) => (
  <li
    className={`max-w-[85%] animate-rise rounded-[1.4rem] px-5 py-3 text-[17px] leading-snug ${isMine ? "self-end rounded-br-md bg-role text-white" : "self-start rounded-bl-md bg-white text-ink"}`}
    style={{ animationDelay: `${delay}ms` }}
  >
    {children}
  </li>
)

/** For everyone without a smartphone, or without room for one more app. */
export const AnyPhone = ({ smsNumber, telegramBot }: { smsNumber: string | null; telegramBot: string | null }) => {
  if (!smsNumber && !telegramBot) return null
  const title = smsNumber && telegramBot ? "Any phone will do" : smsNumber ? "An SMS is enough" : "Or tell our bot on Telegram"
  return (
    <section className="mx-auto max-w-[1240px] px-5 sm:px-8">
      <div className="grid grid-cols-1 items-center gap-x-12 gap-y-10 rounded-[2.25rem] bg-role-soft p-7 sm:p-12 lg:grid-cols-2 lg:p-16">
        <div>
          <h2 className="display text-[clamp(2.25rem,5vw,3.75rem)] text-role-deep">{title}</h2>
          <p className="mt-5 max-w-[30rem] text-xl leading-relaxed text-role-deep/85">Write what is wrong and where. You get a code back, and a message when something happens.</p>
          <div className="mt-8 flex flex-wrap gap-2.5">
            {smsNumber && (
              <a href={`sms:${smsNumber.replace(/\s/g, "")}`} className={buttonStyle({ size: "lg" })}>
                <Smartphone className="size-5" aria-hidden />
                SMS to {smsNumber}
              </a>
            )}
            {telegramBot && (
              <a href={`https://t.me/${telegramBot}`} target="_blank" rel="noreferrer" className={buttonStyle({ size: "lg", look: smsNumber ? "white" : "primary" })}>
                <Send className="size-5" aria-hidden />
                Telegram @{telegramBot}
              </a>
            )}
          </div>
        </div>
        <ol className="flex flex-col gap-2.5" aria-label="An example of the messages">
          <Bubble isMine delay={0}>
            Big water leak in Bole near the post office since last night
          </Bubble>
          <Bubble delay={120}>Thank you. Your report is NG-00042. We write to you when something happens.</Bubble>
          <Bubble delay={240}>NG-00042 is fixed. Answer 1 to 5 (5 is best) to rate it, or NO if it isn&apos;t fixed.</Bubble>
          <Bubble isMine delay={360}>
            5
          </Bubble>
        </ol>
      </div>
    </section>
  )
}
