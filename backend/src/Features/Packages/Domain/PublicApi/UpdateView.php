<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The update that administrators see.
 */
final readonly class UpdateView
{
    /**
     * @param string                   $changesUrl  the page that lists the changes since the installed version
     * @param null|string              $requiredPhp the PHP constraint, such as ">=8.6", only for an unsuitable update
     * @param null|FailedUpdateAttempt $failure     only for a failed update
     */
    public function __construct(
        public string $id,
        public string $version,
        public string $changesUrl,
        public UpdateState $state,
        public ?string $requiredPhp,
        public ?FailedUpdateAttempt $failure,
    ) {}
}
