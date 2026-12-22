<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * A group of fields another feature keeps about members, which the
 * management area shows and edits as part of the member's data record
 * (ADR 036). App implements it with that feature's facade; the feature
 * keeps storage, validation, and its own permission checks.
 */
interface MemberFieldProvider
{
    /**
     * The stable key of the group, such as "kartellverband".
     */
    public function key(): string;

    /**
     * The group with the member's values. GroupDenied means the caller
     * may not see it.
     */
    #[\NoDiscard]
    public function group(string $memberRef): GroupFailure|MemberFieldGroup;

    /**
     * Saves the values by field key; null or an empty string clears a
     * field.
     *
     * @param array<string, ?string> $values
     */
    #[\NoDiscard]
    public function save(string $memberRef, array $values): ?SaveMemberFieldsFailure;
}
