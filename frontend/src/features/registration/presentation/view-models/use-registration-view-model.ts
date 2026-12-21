import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type {
  RegistrationFacade,
  RegistrationSubmitResult,
} from "../../domain/public-api/registration-facade";
import type {
  RegistrationField,
  RegistrationState,
  RegistrationStatus,
} from "../views/registration-view";

const FIELDS: readonly RegistrationField[] = [
  "email",
  "firstName",
  "lastName",
  "birthday",
];

/**
 * The state and actions of the registration screen. It checks that every
 * field is filled before sending; the server decides everything else.
 */
export function useRegistrationViewModel(facade: RegistrationFacade): {
  readonly state: RegistrationState;
  readonly onChange: (field: RegistrationField, value: string) => void;
  readonly onHoneypotChange: (value: string) => void;
  readonly onSubmit: () => void;
} {
  const [values, setValues] = useState<RegistrationState["values"]>({
    email: "",
    firstName: "",
    lastName: "",
    birthday: "",
  });
  const [honeypot, setHoneypot] = useState("");
  const [missing, setMissing] = useState<readonly RegistrationField[]>([]);
  const [status, setStatus] = useState<RegistrationStatus>("idle");
  const submit = useMutation({
    mutationFn: () => facade.submit({ ...values, website: honeypot }),
    onMutate: () => setStatus("submitting"),
    onSuccess: (result) => setStatus(statusAfter(result)),
    onError: () => setStatus("failed"),
  });

  return {
    state: { values, honeypot, missing, status },
    onChange: (field, value) => {
      setValues((current) => ({ ...current, [field]: value }));
      setMissing((current) => current.filter((name) => name !== field));
    },
    onHoneypotChange: setHoneypot,
    onSubmit: () => {
      if (submit.isPending) {
        return;
      }
      const empty = FIELDS.filter((field) => values[field].trim() === "");
      setMissing(empty);
      if (empty.length > 0) {
        setStatus("idle");
        return;
      }
      submit.mutate();
    },
  };
}

function statusAfter(result: RegistrationSubmitResult): RegistrationStatus {
  switch (result) {
    case "received":
      return "sent";
    case "invalid":
      return "invalid";
  }
}
