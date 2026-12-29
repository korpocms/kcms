import { useState } from "react";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import type {
  RegistrationFacade,
  RegistrationSubmitResult,
} from "../../domain/public-api/registration-facade";
import type {
  RegistrationField,
  RegistrationFieldError,
  RegistrationState,
  RegistrationStatus,
} from "../views/registration-view";

// Catches typos only; the server checks the address fully.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELDS: readonly RegistrationField[] = [
  "email",
  "firstName",
  "lastName",
  "birthday",
];

/**
 * The state and actions of the registration screen. It checks that every
 * field is filled and the e-mail address looks valid before sending; the
 * server decides everything else.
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
  const [errors, setErrors] = useState<RegistrationState["errors"]>({});
  const [status, setStatus] = useState<RegistrationStatus>("idle");
  const submit = useChange({
    run: () => facade.submit({ ...values, website: honeypot }),
    onOutcome: (result) => setStatus(statusAfter(result)),
  });

  return {
    state: { values, honeypot, errors, status },
    onChange: (field, value) => {
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    },
    onHoneypotChange: setHoneypot,
    onSubmit: () => {
      if (submit.isRunning) {
        return;
      }
      const found = fieldErrors(values);
      setErrors(found);
      if (Object.keys(found).length > 0) {
        setStatus("idle");
        return;
      }
      setStatus("submitting");
      submit.start();
    },
  };
}

function fieldErrors(
  values: RegistrationState["values"],
): RegistrationState["errors"] {
  const errors: Partial<Record<RegistrationField, RegistrationFieldError>> = {};
  for (const field of FIELDS) {
    if (values[field].trim() === "") {
      errors[field] = "missing";
    }
  }
  if (!errors.email && !EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "invalidEmail";
  }
  return errors;
}

function statusAfter(
  result: ReportedOutcome<RegistrationSubmitResult>,
): RegistrationStatus {
  switch (result.kind) {
    case "received":
      return "sent";
    case "invalid":
      return "invalid";
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
