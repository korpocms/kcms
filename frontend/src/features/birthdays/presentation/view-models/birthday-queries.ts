import { queryOptions } from "@tanstack/react-query";
import type {
  BirthdayKind,
  BirthdaysFacade,
} from "../../domain/public-api/birthdays-facade";

export function birthdaysQuery(
  facade: BirthdaysFacade,
  from: string,
  to: string,
  kind: BirthdayKind,
) {
  return queryOptions({
    queryKey: ["birthdays", from, to, kind],
    queryFn: () => facade.birthdays(from, to, kind),
  });
}
