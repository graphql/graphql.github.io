import { SchedSpeaker, ScheduleSession } from "@/app/conf/2023/types"
import { readSpeakers } from "../_api/sched-data"

import speakersData from "../../../../scripts/sync-sched/speakers.json"
import schedule2023 from "../../../../scripts/sync-sched/schedule-2023.json"
import schedule2024 from "../../../../scripts/sync-sched/schedule-2024.json"
import schedule2025 from "../../../../scripts/sync-sched/schedule-2025.json"
import schedule2026 from "../../../../scripts/sync-sched/schedule-2026.json"

const equalitySets: string[][] = speakersData.equal || []

export const schedule: ScheduleSession[] = (
  schedule2026 as unknown as ScheduleSession[]
).map(session => ({
  ...session,
  hasSlides: session.files?.length ? "Yes" : "No",
}))

type SpeakerUsername = SchedSpeaker["username"]

export const speakerSessions = new Map<SpeakerUsername, ScheduleSession[]>()

for (const session of schedule) {
  for (const speaker of session.speakers || []) {
    if (!speakerSessions.has(speaker.username)) {
      speakerSessions.set(speaker.username, [])
    }

    speakerSessions.get(speaker.username)!.push(session)
  }
}

export const speakers: SchedSpeaker[] = readSpeakers(2026).filter(speaker =>
  speakerSessions.has(speaker.username),
)

export const previousEditionSessions = new Map<
  SpeakerUsername,
  ScheduleSession[]
>()

collectSessionsFromPreviousYears(schedule2023 as unknown as ScheduleSession[])
collectSessionsFromPreviousYears(schedule2024 as unknown as ScheduleSession[])
collectSessionsFromPreviousYears(schedule2025 as unknown as ScheduleSession[])

function collectSessionsFromPreviousYears(schedule: ScheduleSession[]) {
  for (const session of schedule) {
    for (const speaker of session.speakers || []) {
      const duplicates = equalitySets.find(set =>
        set.includes(speaker.username),
      )

      for (const username of duplicates || [speaker.username]) {
        if (!previousEditionSessions.has(username)) {
          previousEditionSessions.set(username, [])
        }
        previousEditionSessions.get(username)!.push(session)
      }
    }
  }
}
