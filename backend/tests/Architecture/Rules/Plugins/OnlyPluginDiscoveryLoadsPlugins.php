<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Plugins;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\MessageRule;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PhpParser\Node\Expr\Include_;
use PHPStan\Analyser\Scope;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks the
 * include part of ARCH-10: application code is loaded by the Composer
 * autoloader, so the only code that includes files is plugin discovery.
 *
 * @extends MessageRule<Include_>
 */
final readonly class OnlyPluginDiscoveryLoadsPlugins extends MessageRule
{
    private const string MODULE = 'PluginDiscovery';

    public function matrixId(): string
    {
        return 'ARCH-10';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'include, include_once, require, and require_once are used only in the Internal unit of the core PluginDiscovery module.',
            why: 'First-party code is loaded by the Composer autoloader. Plugins are the only code loaded from files at runtime, and only enabled plugins may be loaded, through their manifest\'s entry class (ADR 011). An include elsewhere can load plugin code past discovery and its lifecycle checks, or run a file that was never meant to run.',
            howToFix: 'Use classes through the autoloader instead of including their files. Load plugin code only through the PublicApi of the core PluginDiscovery module. To read data from a file, read and parse it instead of including it.',
            bad: <<<'PHP'
                namespace Kcms\App\Plugins;

                require $pluginDirectory.'/entry.php';
                PHP,
            good: <<<'PHP'
                namespace Kcms\App\Plugins;

                $plugins = $this->pluginRegistry->enabledPlugins();
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return Include_::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $unit = $this->sourceTree->unitOf($scope->getFile());
        if ('core:internal' === $unit?->unitId && self::MODULE === $unit->core) {
            return [];
        }
        $keyword = match ($node->type) {
            Include_::TYPE_INCLUDE => 'include',
            Include_::TYPE_INCLUDE_ONCE => 'include_once',
            Include_::TYPE_REQUIRE => 'require',
            default => 'require_once',
        };

        return [new Violation(
            sprintf('%s may be used only in Core/%s/Internal.', $keyword, self::MODULE),
        )];
    }
}
