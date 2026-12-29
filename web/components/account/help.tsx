"use client"

import { Plus } from "lucide-react"
import { useMe } from "@/components/shell/live"
import { PageHeader } from "@/components/ui/bits"
import type { Role } from "@/lib/types"

const TOPICS: Record<Role, [string, string][]> = {
  CITIZEN: [
    ["What happens after I send a report?", "It goes to the officer for that area. They verify it and give it to a worker. The worker adds photos of the finished work, and you confirm that it is really fixed. You hear about every step."],
    ["It says fixed, but it isn't", "Open the report and choose \"It's not fixed\". Say what is still wrong and it goes back to the same people."],
    ["Who can see that a report is from me?", "The officer and the worker see your name. Other residents never do. Choose \"Hide my name\" and nobody sees it."],
    ["Someone already reported my problem", "Choose \"I have this problem too\" on their report. Officers see how many people a problem affects."],
    ["The officer asked for details", "Open the report, choose \"Add the details\" and answer. You can add more photos too."],
  ],
  WORKER: [
    ["Where do my tasks come from?", "An officer gives them to you. New ones show up under Today, with the ones that are due first at the top."],
    ["How do I finish a task?", "Start it when you get there. When the work is done, choose \"Mark as fixed\", say what you did and add at least one photo."],
    ["The work takes longer than planned", "Post an update. The resident and the officer both see it, so nobody has to ask."],
    ["I can't do this task", "Write a staff only comment on the report or message the officer. They can give it to someone else."],
  ],
  OFFICER: [
    ["Which reports do I get?", "New reports from your region go to the officer there with the fewest open ones. You can also open the other reports in your region."],
    ["What should I check before I verify?", "Read the description, look at the photos and the place, and correct the category or severity if needed. Severity sets when the report is due."],
    ["The report isn't clear enough", "Choose \"Ask for details\". The resident gets your question and the report waits for the answer."],
    ["A report is late", "You and the administrators get a notification once. Late reports are marked in red and have their own filter."],
    ["The suggestion is wrong", "It is only a suggestion. What you choose counts."],
  ],
  ADMIN: [
    ["How do I add an officer or worker?", "Open People and choose Invite. They get an email with a link to set their own password."],
    ["How do reports find the right officer?", "By region. Draw the area on the map under Regions and choose its officers. A report outside every region goes to the nearest one that has an officer."],
    ["Can I change what a role may do?", "Yes, under Permissions. A change counts from the next click."],
    ["Someone left the team", "Move their open reports first, then pause or close the account under People. Their past work stays in the history."],
    ["How do I get the data out?", "Reports download as CSV from the report list. Settings has a file with everything."],
  ],
}

export const Help = () => {
  const { role } = useMe()
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Help" />
      <div className="space-y-2.5">
        {TOPICS[role].map(([question, answer]) => (
          <details key={question} name="help" className="panel group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[1.75rem] px-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
              {question}
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white transition-transform duration-250 group-open:rotate-45">
                <Plus className="size-5" aria-hidden />
              </span>
            </summary>
            <p className="max-w-[60ch] animate-fade px-6 pb-6 leading-relaxed text-muted">{answer}</p>
          </details>
        ))}
      </div>
    </div>
  )
}
