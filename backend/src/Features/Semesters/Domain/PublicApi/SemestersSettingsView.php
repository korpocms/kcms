<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * The settings of the Semesters feature.
 */
final readonly class SemestersSettingsView
{
    /**
     * @param int $handoverDays the days around the turn of the semester in
     *                          which outgoing and incoming office holders
     *                          both keep the permissions of their position
     */
    public function __construct(public int $handoverDays) {}
}
