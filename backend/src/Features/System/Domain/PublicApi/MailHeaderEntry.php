<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * A header that is added to every mail, such as BIMI-Selector.
 */
final readonly class MailHeaderEntry
{
    public function __construct(
        public string $name,
        public string $value,
    ) {}
}
