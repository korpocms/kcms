<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * The fields of one feature about a member, with links it offers.
 */
final readonly class MemberFieldGroup
{
    /**
     * @param list<MemberField>     $fields
     * @param list<MemberFieldLink> $links
     */
    public function __construct(
        public string $key,
        public string $title,
        public array $fields,
        public array $links,
    ) {}
}
