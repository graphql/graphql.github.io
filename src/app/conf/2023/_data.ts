import { SchedSpeaker, ScheduleSession } from "../_api/sched-types"
import { readSpeakers } from "../_api/sched-data"
import scheduleData from "../../../../scripts/sync-sched/schedule-2023.json"

export const schedule = scheduleData as unknown as ScheduleSession[]
export const speakers: SchedSpeaker[] = readSpeakers(2023)
