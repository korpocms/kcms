<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Network;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\Runtime\StreamWrapperProbe;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class FrontControllersRemoveUrlWrappers extends ArchitectureTestCase
{
    private const string FRONT_CONTROLLERS = 'public';

    public function matrixId(): string
    {
        return 'ARCH-12';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Every front controller in public/ requires backend/bootstrap.php as its first statement, so the http, https, ftp, and ftps stream wrappers are removed before application code runs.',
            why: 'Filesystem functions such as file_get_contents() accept URLs, and static analysis cannot tell a URL from a path. With the wrappers registered, any code, including plugins, could send requests past the core networking module, for example to the instance itself (ADR 024).',
            howToFix: 'Add the require of backend/bootstrap.php directly after declare(strict_types=1) in the front controller. Send outgoing requests through the core Network module, never through filesystem functions.',
            bad: <<<'PHP'
                <?php

                declare(strict_types=1);

                $page = file_get_contents('https://example.org/');
                PHP,
            good: <<<'PHP'
                <?php

                declare(strict_types=1);

                require dirname(__DIR__).'/backend/bootstrap.php';
                PHP,
        );
    }

    public function testFrontControllersRemoveUrlWrappers(): void
    {
        $frontControllers = self::frontControllers(self::repositoryPath(self::FRONT_CONTROLLERS));
        self::assertNotEmpty($frontControllers, 'No front controller found in public/.');

        $this->assertNoViolations(
            self::violations($frontControllers),
            'Checked: '.implode(', ', array_keys($frontControllers)),
        );
    }

    public function testFixtureWithoutBootstrapIsReported(): void
    {
        $this->assertViolationsFound(self::violations(['Fixtures/front-controllers/index.php' => __DIR__.'/../../Fixtures/front-controllers/index.php']));
    }

    /**
     * @param array<string, string> $frontControllers display path => absolute path
     *
     * @return list<string>
     */
    private static function violations(array $frontControllers): array
    {
        $violations = [];
        foreach ($frontControllers as $displayPath => $path) {
            $registered = StreamWrapperProbe::urlWrappersAfter($path);
            if ([] !== $registered) {
                $violations[] = sprintf('%s leaves these URL stream wrappers registered: %s', $displayPath, implode(', ', $registered));
            }
        }

        return $violations;
    }

    /**
     * @return array<string, string> path from the repository root => absolute path
     */
    private static function frontControllers(string $directory): array
    {
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS));
        $frontControllers = [];
        foreach ($files as $file) {
            if ($file instanceof \SplFileInfo && $file->isFile() && 'php' === $file->getExtension()) {
                $frontControllers[self::FRONT_CONTROLLERS.'/'.substr($file->getPathname(), strlen($directory) + 1)] = $file->getPathname();
            }
        }
        ksort($frontControllers);

        return $frontControllers;
    }
}
