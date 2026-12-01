const dhakaHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  hour: "2-digit",
  hourCycle: "h23",
});

export function dashboardGreeting(instant: Date) {
  const hour = Number(dhakaHour.format(instant));
  if (hour < 12) return "Good morning, {{name}}.";
  if (hour < 18) return "Good afternoon, {{name}}.";
  return "Good evening, {{name}}.";
}

export function toDhakaDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
