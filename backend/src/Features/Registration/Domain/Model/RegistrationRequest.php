<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Model;

/**
 * A request for an account from the login page. It is pending until an
 * account and a member are created from it or it is archived. The e-mail
 * address is stored lower-cased. The archive time is null until it is
 * archived.
 */
final readonly class RegistrationRequest
{
    public function __construct(
        public string $id,
        public string $email,
        public string $firstName,
        public string $lastName,
        public \DateTimeImmutable $birthday,
        public \DateTimeImmutable $createdAt,
        public ?\DateTimeImmutable $archivedAt = null,
    ) {}
}
