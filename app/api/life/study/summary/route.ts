import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { prisma } from "@/lib/prisma/client";

export async function GET() {
  try {
    const userId = await getUserId();
    const today = new Date(new Date().toISOString().slice(0, 10));

    const [courses, attempts, studyToday] = await Promise.all([
      prisma.course.findMany({
        where: { userId, status: "ACTIVE" },
        orderBy: { title: "asc" },
        take: 30,
        select: { id: true, title: true },
      }),
      prisma.problemAttempt.findMany({
        where: { userId },
        orderBy: { attemptedAt: "desc" },
        take: 20,
        select: {
          id: true,
          title: true,
          topic: true,
          result: true,
          platform: true,
          attemptedAt: true,
        },
      }),
      prisma.studySession.aggregate({
        where: { userId, studiedAt: { gte: today } },
        _sum: { minutes: true },
        _count: true,
      }),
    ]);

    return jsonOk({
      topics: courses,
      recentAttempts: attempts,
      studyMinutesToday: studyToday._sum.minutes ?? 0,
      studySessionsToday: studyToday._count,
    });
  } catch (error) {
    return handleRouteError(error, "[life/study/summary]");
  }
}