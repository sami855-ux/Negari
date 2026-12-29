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
    ["Someone could get hurt", "Turn on \"Someone could get hurt\" when you report it. Whoever is on call hears about it at once. In an emergency, call the numbers shown there first."],
    ["It says on hold", "The work waits for something, such as parts or better weather. The reason is on the report, and you hear when it goes on."],
    ["The officer asked for details", "Open the report, choose \"Add the details\" and answer. You can add more photos too."],
  ],
  WORKER: [
    ["Where do my tasks come from?", "An officer gives them to you. New ones show up under Today, with the ones that are due first at the top."],
    ["How do I finish a task?", "Start it when you get there. When the work is done, choose \"Mark as fixed\", say what you did and add at least one photo."],
    ["The work takes longer than planned", "Post an update. The resident and the officer both see it, so nobody has to ask."],
    ["I have to wait for something", "Choose \"Put on hold\" and say why. The clock stops, and the resident sees the reason."],
    ["I can't do this task", "Choose \"I can't do this\" and say what stops you. It goes back to the officer, who finds someone else."],
    ["Why does it want to know where I am?", "The photo of the finished work then shows that it was taken at the place. Your position is only read at that moment."],
    ["Where do I write down what I used?", "Open the report and choose \"Add a cost\". Materials, labor and transport all go there."],
  ],
  OFFICER: [
    ["Which reports do I get?", "If a team takes care of that kind of problem, it goes to them. Otherwise it goes to the officer of the area with the fewest open reports."],
    ["The same problem was reported twice", "Open one of them and choose \"Join\" under \"The same problem?\". Both residents then get the updates."],
    ["Another company has to fix it", "Choose \"Give to someone else\" and pick the partner. They get a private link, take the job and send photos when it is done."],
    ["I will be away", "Open your profile, choose \"Plan time off\" and name a colleague. They see your reports and get your notifications."],
    ["What should I check before I verify?", "Read the description, look at the photos and the place, and correct the category or severity if needed. Severity sets when the report is due."],
    ["The report isn't clear enough", "Choose \"Ask for details\". The resident gets your question and the report waits for the answer."],
    ["A report is late", "You and the administrators get a notification once. Late reports are marked in red and have their own filter."],
    ["The suggestion is wrong", "It is only a suggestion. What you choose counts."],
  ],
  ADMIN: [
    ["How do I add an officer or worker?", "Open People and choose Invite. They get an email with a link to set their own password."],
    ["How do reports find the right officer?", "First by category, if a team takes care of it. Then by region: draw the area on the map and choose its officers. A report outside every region goes to the nearest one that has an officer."],
    ["Who hears about emergencies?", "Whoever is on call at that hour. Set the times under On call. If nobody answers in time, all officers of the area and the administrators are alerted."],
    ["How do costs and budgets work?", "Costs are added on each report. Give every region a yearly budget under Regions, and the Costs page compares the two."],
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
