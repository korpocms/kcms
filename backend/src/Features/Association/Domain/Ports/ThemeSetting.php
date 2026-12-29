<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

use Kcms\Features\Association\Domain\Model\Theme;

/**
 * The colour theme, as the installation configuration stores it
 * (ADR 019). It is readable without the database.
 */
interface ThemeSetting
{
    /**
     * The stored theme; violet while none, or one unknown to this
     * release, is stored.
     */
    #[\NoDiscard]
    public function theme(): Theme|ThemeFailure;

    #[\NoDiscard]
    public function replace(Theme $theme): ?ReplaceThemeFailure;
}
