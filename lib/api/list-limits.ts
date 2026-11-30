/** Default caps for module list endpoints — keeps pages fast under large datasets. */
export const LIST_LIMITS = {
  notes: 120,
  bookmarks: 100,
  reminders: 80,
  transactions: 100,
  studySessions: 12,
  courses: 50,
  applications: 80,
  aiBriefs: 10,
} as const;