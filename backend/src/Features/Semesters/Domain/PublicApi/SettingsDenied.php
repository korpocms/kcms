<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * The principal lacks semesters.manage (ADR 027): a session might grant
 * it to an anonymous principal.
 */
final readonly class SettingsDenied implements SettingsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
