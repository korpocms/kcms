import { defineRead } from "../../../../core/query/public-api/read";
import type {
  BirthdayKind,
  BirthdaysFacade,
} from "../../domain/public-api/birthdays-facade";

export const birthdaysRead = (
  facade: BirthdaysFacade,
  from: string,
  to: string,
  kind: BirthdayKind,
) =>
  defineRead({
    key: ["birthdays", from, to, kind],
    run: (signal) => facade.birthdays(from, to, kind, signal),
  });
