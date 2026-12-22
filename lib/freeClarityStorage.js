export function isMissingFreeClarityColumn(error) {
  return ["42703", "PGRST204"].includes(error?.code) &&
    ["is_free_clarity", "free_clarity_verified_at"].some(column => error.message?.includes(column));
}
