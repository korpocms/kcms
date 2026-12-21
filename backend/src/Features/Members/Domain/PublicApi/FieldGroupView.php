<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The fields of one feature about a member, with its links.
 */
final readonly class FieldGroupView
{
    /**
     * @param list<FieldView>                         $fields
     * @param list<array{label: string, url: string}> $links
     */
    public function __construct(
        public string $key,
        public string $title,
        public array $fields,
        public array $links,
    ) {}
}
