<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Fakes;

use Kcms\Features\Association\Domain\Model\Theme;
use Kcms\Features\Association\Domain\Ports\ReplaceThemeFailure;
use Kcms\Features\Association\Domain\Ports\ThemeFailure;
use Kcms\Features\Association\Domain\Ports\ThemeSetting;

/**
 * Keeps the colour theme in memory.
 */
final class InMemoryTheme implements ThemeSetting
{
    public int $replacements = 0;

    public bool $configurationFails = false;

    public Theme $stored = Theme::Violet;

    #[\NoDiscard]
    public function theme(): Theme|ThemeFailure
    {
        return $this->configurationFails ? ThemeFailure::ConfigurationFailed : $this->stored;
    }

    #[\NoDiscard]
    public function replace(Theme $theme): ?ReplaceThemeFailure
    {
        if ($this->configurationFails) {
            return ReplaceThemeFailure::ConfigurationFailed;
        }
        $this->stored = $theme;
        ++$this->replacements;

        return null;
    }
}
