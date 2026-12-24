<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Routing;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class WebRootHasOnlyKnownEntries extends ArchitectureTestCase
{
    private const string WEB_ROOT = 'public';

    /** The entries of the web root in the repository (ADR 021, ADR 038, ADR 041, ADR 046). */
    private const array ENTRIES = ['.htaccess', 'api', 'content', 'dav', 'feeds', 'index.php'];

    /** The directories the root .htaccess passes to their own entry: the entries and the built React app. */
    private const array PASSED_THROUGH = ['api', 'app', 'content', 'dav', 'feeds'];

    /** Generated files that are not part of the repository: the built app, the paths file, the setup code file. */
    private const array GENERATED = ['app', 'kcms-paths.php', 'kcms-setup-code.php', '.DS_Store'];

    public function matrixId(): string
    {
        return 'ARCH-39';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'The web root public/ holds only the agreed entries: index.php for public pages and the directories api/, content/, dav/, and feeds/ with their front controllers. The root .htaccess passes exactly api, app, content, dav, and feeds to their own entries. A feature that delivers content registers a prefix below /content/ instead of adding a top-level entry.',
            why: 'Every top-level entry reserves a page path, needs its own rewrite rule, and must be copied by the installer and the updater (ADR 041). One /content/ entry with owner prefixes keeps the routes of ADR 021 closed and the deployment unchanged when a feature adds content.',
            howToFix: 'Implement ContentEntry of core Http in the feature\'s Presentation/Content/ directory with its own prefix, register it in App/Composition (Kernel::contentEntries()), and remove the new directory from public/. A new top-level entry needs an ADR first; then add it here.',
            bad: <<<'TEXT'
                public/media/index.php
                RewriteRule ^(?:api|app|content|dav|feeds|media)(?:/|$) - [L]
                TEXT,
            good: <<<'TEXT'
                Features/Media/Presentation/Content/MediaContentEntry.php  (prefix "media")
                → /content/media/<id>/<name>
                TEXT,
        );
    }

    public function testWebRootHasOnlyKnownEntries(): void
    {
        $directory = self::repositoryPath(self::WEB_ROOT);

        $this->assertNoViolations(
            self::violations($directory),
            'Entries: '.implode(', ', self::entries($directory)),
        );
    }

    public function testFixtureWithAFeatureEntryIsReported(): void
    {
        $violations = self::violations(__DIR__.'/../../Fixtures/web-root');

        $this->assertViolationsFound($violations);
        self::assertContains('public/media is no agreed entry of the web root', $violations);
        self::assertContains('public/.htaccess passes media to its own entry', $violations);
        self::assertContains('public/.htaccess does not pass content to its own entry', $violations);
        self::assertContains('public/.htaccess does not pass dav to its own entry', $violations);
    }

    /**
     * @return list<string>
     */
    private static function violations(string $directory): array
    {
        $entries = self::entries($directory);
        $violations = [];
        foreach (array_diff($entries, self::ENTRIES, self::GENERATED) as $unknown) {
            $violations[] = sprintf('%s/%s is no agreed entry of the web root', self::WEB_ROOT, $unknown);
        }
        foreach (array_diff(self::ENTRIES, $entries) as $missing) {
            $violations[] = sprintf('%s/%s is missing', self::WEB_ROOT, $missing);
        }

        $htaccess = (string) @file_get_contents($directory.'/.htaccess');
        if (1 !== preg_match('/^RewriteRule \^\(\?:([a-z|]+)\)\(\?:\/\|\$\) - \[L\]$/m', $htaccess, $match)) {
            return [...$violations, sprintf('%s/.htaccess has no rule that passes the entries through', self::WEB_ROOT)];
        }
        $passed = explode('|', $match[1]);
        foreach (array_diff($passed, self::PASSED_THROUGH) as $unknown) {
            $violations[] = sprintf('%s/.htaccess passes %s to its own entry', self::WEB_ROOT, $unknown);
        }
        foreach (array_diff(self::PASSED_THROUGH, $passed) as $missing) {
            $violations[] = sprintf('%s/.htaccess does not pass %s to its own entry', self::WEB_ROOT, $missing);
        }

        return $violations;
    }

    /**
     * The names directly in the directory.
     *
     * @return list<string>
     */
    private static function entries(string $directory): array
    {
        $entries = array_values(array_diff(scandir($directory) ?: [], ['.', '..']));
        sort($entries);

        return $entries;
    }
}
