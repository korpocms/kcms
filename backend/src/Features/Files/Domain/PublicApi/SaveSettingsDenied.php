<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The principal is anonymous, when it is true, or lacks files.manage.
 */
final readonly class SaveSettingsDenied implements SaveSettingsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
