export function isMissingFreeClarityColumn(error) {
  return ["42703", "PGRST204"].includes(error?.code) &&
    error.message?.includes("free_clarity_verified_at");
}
