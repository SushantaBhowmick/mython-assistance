import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { LIST_LIMITS } from "@/lib/api/list-limits";
import { buildCourseListWhere, courseInclude, serializeCourseDetail, serializeStudySession } from "@/lib/learning/serialize";
import { prisma, safePrismaRead } from "@/lib/prisma/client";

/** One round-trip for the learning page (courses with topics + recent sessions). */
export async function GET() {
  try {
    const userId = await getUserId();

    const { data, degraded } = await safePrismaRead(
      async () => {
        const [courses, sessions] = await Promise.all([
          prisma.course.findMany({
            where: buildCourseListWhere(userId, {}),
            include: courseInclude,
            orderBy: { updatedAt: "desc" },
            take: LIST_LIMITS.courses,
          }),
          prisma.studySession.findMany({
            where: { userId },
            include: { course: { select: { id: true, title: true } } },
            orderBy: { studiedAt: "desc" },
            take: LIST_LIMITS.studySessions,
          }),
        ]);

        return {
          courses: courses.map(serializeCourseDetail),
          sessions: sessions.map(serializeStudySession),
        };
      },
      { courses: [], sessions: [] },
      "learning/overview",
    );

    return jsonOk({
      ...data,
      degraded: degraded || undefined,
    });
  } catch (error) {
    return handleRouteError(error, "[learning/overview]");
  }
}