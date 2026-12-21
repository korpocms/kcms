<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * A registration request, open or archived.
 */
final readonly class RequestEntry
{
    /**
     * @param string      $birthday    as Y-m-d
     * @param string      $submittedAt as an ISO 8601 UTC time
     * @param null|string $archivedAt  as an ISO 8601 UTC time, null while open
     */
    public function __construct(
        public string $id,
        public string $email,
        public string $firstName,
        public string $lastName,
        public string $birthday,
        public string $submittedAt,
        public ?string $archivedAt,
    ) {}
}
