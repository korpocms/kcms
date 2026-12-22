import { queryOptions } from "@tanstack/react-query";
import type { BirthdaysFacade } from "../../domain/public-api/birthdays-facade";

export function birthdaysQuery(
  facade: BirthdaysFacade,
  from: string,
  to: string,
) {
  return queryOptions({
    queryKey: ["birthdays", from, to],
    queryFn: () => facade.birthdays(from, to),
  });
}
