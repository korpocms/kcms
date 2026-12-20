<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Plugins;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\PhpStanTip;
use Kcms\Tools\Architecture\PhpStan\UnitSelectors;
use PHPat\Selector\Selector;
use PHPat\Test\Attributes\TestRule;
use PHPat\Test\Builder\BuildStep;
use PHPat\Test\PHPat;

/**
 * A PHPat test that PHPStan runs during `composer analyse`. Includes of
 * plugin files are checked by a separate rule.
 */
final readonly class PluginNamespacesStayInDiscovery implements ArchitectureRule
{
    /**
     * The root namespace of all plugin code, KcmsPlugin\<PluginId>\.
     */
    public const string PLUGIN_NAMESPACE = 'KcmsPlugin';

    public function __construct(
        private string $sourceRoot,
        private string $allowListPath,
    ) {}

    public function matrixId(): string
    {
        return 'ARCH-10';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'First-party code never references plugin classes in the KcmsPlugin namespace. Only the Internal unit of the core PluginDiscovery module may, to load plugin entry classes dynamically.',
            why: 'Plugins are optional, installed per installation, and may be missing or disabled at any time. First-party code that names a plugin class breaks when that plugin is absent, and couples the core to one plugin instead of to the versioned plugin contract (ADR 009, ADR 011).',
            howToFix: 'Program against the plugin contract package (Kcms\PluginApi) and let app adapt registered contributions to feature extension ports. Leave loading plugin entry classes to PluginDiscovery.',
            bad: <<<'PHP'
                namespace Kcms\App\Plugins;

                use KcmsPlugin\Gallery\GalleryPlugin;
                PHP,
            good: <<<'PHP'
                namespace Kcms\App\Plugins;

                use Kcms\PluginApi\PluginEntry;
                PHP,
        );
    }

    #[TestRule]
    public function pluginNamespacesStayInDiscovery(): BuildStep
    {
        $graph = AllowList::fromFile($this->allowListPath)->graph('php');

        return PHPat::rule()
            ->classes(Selector::AllOf(
                UnitSelectors::sourceFiles($this->sourceRoot),
                Selector::NOT(UnitSelectors::unit($graph, 'core:internal', 'PluginDiscovery')),
            ))
            ->shouldNot()
            ->dependOn()
            ->classes(UnitSelectors::namespaces(self::PLUGIN_NAMESPACE))
            ->because(PhpStanTip::fromMessage($this->message()->format(self::ruleName(), $this->matrixId())))
        ;
    }

    private static function ruleName(): string
    {
        return new \ReflectionClass(self::class)->getShortName();
    }
}
