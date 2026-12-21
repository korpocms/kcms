<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The frame of a member's profile page (ADR 036): the name, the status
 * today, and whether it is the caller's own member.
 */
final readonly class MemberProfile
{
    public function __construct(
        public string $id,
        public string $name,
        public ?string $status,
        public bool $isOwn,
    ) {}
}
