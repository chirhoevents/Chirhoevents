import { prisma } from '@/lib/prisma'

// Siblings legitimately share a parent email, but the same address showing up on
// dozens of different participants means someone is typing one address (often the
// group's or organizer's own) into every form, which floods that inbox.
export const MAX_FORMS_PER_PARENT_EMAIL = 4

export const PARENT_EMAIL_LIMIT_MESSAGE =
  `This parent/guardian email has already been used for ${MAX_FORMS_PER_PARENT_EMAIL} liability forms for this event. ` +
  'Please use the email address of each participant\'s own parent/guardian, or contact your group leader or the event organizer for help.'

/**
 * Number of distinct participants already tied to this parent email for the event.
 * `excludeFormId` is the form being updated (it shouldn't count against itself).
 */
export async function countFormsForParentEmail(
  eventId: string,
  parentEmail: string,
  excludeFormId?: string | null
): Promise<number> {
  return prisma.liabilityForm.count({
    where: {
      eventId,
      parentEmail: { equals: parentEmail.trim(), mode: 'insensitive' },
      ...(excludeFormId ? { id: { not: excludeFormId } } : {}),
    },
  })
}

export async function parentEmailLimitReached(
  eventId: string,
  parentEmail: string,
  excludeFormId?: string | null
): Promise<boolean> {
  return (
    (await countFormsForParentEmail(eventId, parentEmail, excludeFormId)) >=
    MAX_FORMS_PER_PARENT_EMAIL
  )
}
