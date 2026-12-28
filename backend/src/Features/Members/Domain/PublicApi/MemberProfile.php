<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member's profile page (ADR 036): the name, the status today, whether
 * it is the caller's own member, the profile data, the status history
 * oldest first, whether the caller may change the profile data, and
 * whether the member's account administers the CMS.
 * birthDate is YYYY-MM-DD; vita is Markdown.
 */
final readonly class MemberProfile
{
    /**
     * @param list<AddressView>        $addresses     at most four, in their order
     * @param list<StatusHistoryEntry> $statusHistory oldest first
     */
    public function __construct(
        public string $id,
        public string $name,
        public ?string $status,
        public bool $isOwn,
        public ?string $nickname = null,
        public ?string $birthDate = null,
        public ?string $birthPlace = null,
        public ?string $vita = null,
        public ?string $email = null,
        public ?string $mobile = null,
        public ?string $phone = null,
        public array $addresses = [],
        public array $statusHistory = [],
        public bool $hasPhoto = false,
        public bool $canEdit = false,
        public bool $isAdministrator = false,
    ) {}
}
