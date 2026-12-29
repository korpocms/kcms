<?php

declare(strict_types=1);

namespace Kcms\Features\Association\DataAccess;

use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstanceThemeFailure;
use Kcms\Core\Configuration\PublicApi\WriteInstanceThemeFailure;
use Kcms\Features\Association\Domain\Model\Theme;
use Kcms\Features\Association\Domain\Ports\ReplaceThemeFailure;
use Kcms\Features\Association\Domain\Ports\ThemeFailure;
use Kcms\Features\Association\Domain\Ports\ThemeSetting;
use Psr\Log\LoggerInterface;

/**
 * The colour theme as the "theme" of config/instance.php (ADR 019).
 */
final readonly class ConfiguredTheme implements ThemeSetting
{
    public function __construct(
        private InstallationConfiguration $configuration,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function theme(): Theme|ThemeFailure
    {
        $theme = $this->configuration->instanceTheme();
        if ($theme instanceof InstanceThemeFailure) {
            $this->logger->error('Reading the colour theme failed', ['failure' => $theme]);

            return match ($theme) {
                // Like an unknown theme, so that saving the settings can repair it.
                InstanceThemeFailure::EntryInvalid => Theme::Violet,
                InstanceThemeFailure::FileUnreadable, InstanceThemeFailure::FileMalformed => ThemeFailure::ConfigurationFailed,
            };
        }

        return Theme::tryFrom($theme) ?? Theme::Violet;
    }

    #[\NoDiscard]
    public function replace(Theme $theme): ?ReplaceThemeFailure
    {
        $failure = $this->configuration->writeInstanceTheme($theme->value);
        if ($failure instanceof WriteInstanceThemeFailure) {
            $this->logger->error('Writing the colour theme failed', ['failure' => $failure]);

            return ReplaceThemeFailure::ConfigurationFailed;
        }

        return null;
    }
}
