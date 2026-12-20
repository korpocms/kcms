<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Layering;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\AllowList\Graph;
use Kcms\Tools\Architecture\AllowList\UnitResolver;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * The unit resolver picks a single unit by precedence, so a file it
 * resolves belongs to exactly one unit. This rule reports the files it
 * cannot resolve and the directories that are no layer of a feature or
 * core module.
 *
 * @internal
 *
 * @coversNothing
 */
final class EverySourceFileBelongsToOneUnit extends ArchitectureTestCase
{
    private const string ALLOW_LIST = 'docs/architecture/dependencies.json';
    private const string FEATURE = '{feature}';
    private const string CORE = '{core}';

    private const array FIXTURE_VIOLATIONS = [
        'Core/Clock/Testing/FrozenClock.php: belongs to no unit',
        'Core/Clock/Testing: not a directory of a core module; allowed: Internal, PublicApi',
        'Core/Undeclared/PublicApi/Thing.php: core module Undeclared is not declared',
        'Features/Alpha/Helpers/MemberFormatter.php: belongs to no unit',
        'Features/Alpha/Helpers: not a layer directory of a feature; allowed: DataAccess, Domain, Presentation',
        'Utilities/Strings.php: belongs to no unit',
    ];

    public function matrixId(): string
    {
        return 'ARCH-01';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Every PHP file in backend/src belongs to exactly one unit of docs/architecture/dependencies.json. A feature root contains only the layer directories Presentation, Domain, and DataAccess; a core module root contains only PublicApi and Internal; every core module is declared.',
            why: 'The dependency rules check only the files of declared units (ARCH-15). A file outside every unit, or in a module the allow-list does not declare, is checked by no rule and may depend on anything.',
            howToFix: 'Move the file into the unit it belongs to, such as Domain/Internal for business logic or DataAccess for storage code. Declare a new core module in docs/architecture/dependencies.json through an ADR change before adding its code.',
            bad: <<<'TEXT'
                backend/src/Features/Members/Helpers/NameFormatter.php
                backend/src/Utilities/Strings.php
                TEXT,
            good: <<<'TEXT'
                backend/src/Features/Members/Domain/Internal/NameFormatter.php
                backend/src/Core/Rendering/PublicApi/Strings.php
                TEXT,
        );
    }

    public function testEverySourceFileBelongsToOneUnit(): void
    {
        $graph = self::graph();

        $this->assertNoViolations(
            self::violations($graph, self::repositoryPath($graph->root())),
            'Checked: '.$graph->root(),
        );
    }

    public function testFixtureFilesOutsideUnitsAreReported(): void
    {
        $violations = self::violations(self::graph(), __DIR__.'/../../Fixtures/src');

        self::assertSame(self::FIXTURE_VIOLATIONS, $violations);
        $this->assertViolationsFound($violations);
    }

    private static function graph(): Graph
    {
        return AllowList::fromFile(self::repositoryPath(self::ALLOW_LIST))->graph('php');
    }

    /**
     * @return list<string>
     */
    private static function violations(Graph $graph, string $sourceRoot): array
    {
        $resolver = UnitResolver::discover($graph, $sourceRoot);
        $violations = [
            ...self::foreignDirectories($graph, $sourceRoot, self::FEATURE, $resolver->features(), 'not a layer directory of a feature'),
            ...self::foreignDirectories($graph, $sourceRoot, self::CORE, $resolver->coreModulesOnDisk(), 'not a directory of a core module'),
        ];

        foreach (self::phpFiles($sourceRoot) as $file) {
            $unit = $resolver->resolve($file);
            if (null === $unit) {
                $violations[] = $file.': belongs to no unit';
            } elseif (null !== $unit->core && !isset($graph->coreModules()[$unit->core])) {
                $violations[] = sprintf('%s: core module %s is not declared', $file, $unit->core);
            }
        }
        sort($violations);

        return $violations;
    }

    /**
     * Reports the directories in each feature or core module root that no
     * unit path starts with.
     *
     * @param list<string> $modules the feature or core module directories on disk
     *
     * @return list<string>
     */
    private static function foreignDirectories(Graph $graph, string $sourceRoot, string $placeholder, array $modules, string $problem): array
    {
        $parent = null;
        $allowed = [];
        foreach ($graph->units() as $unit) {
            $segments = $unit->segments();
            $index = array_search($placeholder, $segments, true);
            if (false === $index || !isset($segments[$index + 1])) {
                continue;
            }
            $parent = implode('/', array_slice($segments, 0, $index));
            $allowed[$segments[$index + 1]] = true;
        }
        if (null === $parent) {
            return [];
        }
        $allowed = array_keys($allowed);
        sort($allowed);

        $violations = [];
        foreach ($modules as $module) {
            $relative = ('' === $parent ? '' : $parent.'/').$module;
            foreach (scandir($sourceRoot.'/'.$relative) ?: [] as $entry) {
                if ('.' === $entry || '..' === $entry || !is_dir($sourceRoot.'/'.$relative.'/'.$entry) || in_array($entry, $allowed, true)) {
                    continue;
                }
                $violations[] = sprintf('%s/%s: %s; allowed: %s', $relative, $entry, $problem, implode(', ', $allowed));
            }
        }

        return $violations;
    }

    /**
     * @return list<string> paths relative to the source root
     */
    private static function phpFiles(string $sourceRoot): array
    {
        $files = [];
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($sourceRoot, \FilesystemIterator::SKIP_DOTS));
        foreach ($iterator as $file) {
            if ($file instanceof \SplFileInfo && $file->isFile() && 'php' === $file->getExtension()) {
                $files[] = substr($file->getPathname(), strlen(rtrim($sourceRoot, '/')) + 1);
            }
        }
        sort($files);

        return $files;
    }
}
