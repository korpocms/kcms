<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * A value of the mail settings or one of their headers was refused.
 * Nothing was saved.
 */
final readonly class MailSettingsRejected implements SaveMailSettingsFailure
{
    /**
     * @param null|int $headerIndex the position of the refused header in the list, for the header problems
     */
    public function __construct(
        public MailSettingsProblem $problem,
        public ?int $headerIndex = null,
    ) {}
}
