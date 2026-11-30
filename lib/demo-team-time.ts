import { DEMO_TEAM_TIME_ZONE } from "./demo-team";

export function getDemoTeamToday(now = new Date()) {
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: DEMO_TEAM_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = dateParts.find(({ type }) => type === "year")?.value;
  const month = dateParts.find(({ type }) => type === "month")?.value;
  const day = dateParts.find(({ type }) => type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Could not determine today's date in the Demo Team time zone.");
  }

  return `${year}-${month}-${day}`;
}
