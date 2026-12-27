import type { PhotosSemesters } from "../../features/photos/presentation/entry/photos-screen";
import { semesterOn } from "../../features/semesters/presentation/entry/semester-days";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";

/**
 * The semesters for the filters of the photos, from the Semesters
 * feature, while they are known and there are any (PRD 005).
 */
export function usePhotosSemesters(): PhotosSemesters | undefined {
  const semesters = useSemesters();
  // Without any semester there is nothing to filter or group by.
  if (semesters === undefined || semesters.length === 0) {
    return undefined;
  }
  return {
    list: semesters.map((semester) => ({
      id: semester.id,
      name: semester.displayName,
      startsOn: semester.startsOn,
    })),
    semesterOf: (day) => semesterOn(semesters, day)?.id,
  };
}
