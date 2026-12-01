const weekday = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  timeZone: "UTC",
});
const heading = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "full",
  timeZone: "UTC",
});
const dateAtNoon = (day) => new Date(`${day}T12:00:00Z`);
export const dateWeekday = (day) => weekday.format(dateAtNoon(day));
export const dateHeading = (day) => heading.format(dateAtNoon(day));
