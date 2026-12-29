<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Presentation\ContentRouter;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Presentation\Content\AppearanceContentEntry;
use Psr\Log\NullLogger;

/**
 * The entry of an installation whose paths file or configuration is
 * invalid. The reason is already in the PHP error log; every request is
 * answered with a 500 problem without details, and every cron run ends
 * with exit code 1. Only the style sheet of the colour theme is still
 * served, if the paths file is valid (ADR 041).
 */
final readonly class FailedBoot implements Entry
{
    /**
     * @param null|InstallationPaths $paths null if the paths file is invalid
     */
    public function __construct(private ?InstallationPaths $paths = null) {}

    public function handleApi(): void
    {
        self::answer();
    }

    public function handlePublicPage(): void
    {
        self::answer();
    }

    public function handleFeed(): void
    {
        self::answer();
    }

    public function handleDav(): void
    {
        self::answer();
    }

    public function handleContent(): void
    {
        $request = Request::fromGlobals();
        $this->respondToContent($request)->send('HEAD' !== $request->method);
    }

    /**
     * The response to a request below /content/, without sending it. The
     * tests call it directly.
     */
    public function respondToContent(Request $request): Response
    {
        if (null !== $this->paths && in_array($request->method, ['GET', 'HEAD'], true)) {
            $appearance = new ContentRouter([new AppearanceContentEntry(self::association($this->paths))]);
            if (null !== $appearance->registeredPrefix($request->path)) {
                return $appearance->route($request);
            }
        }

        return Problem::internalError()->toResponse();
    }

    public function runCron(): int
    {
        return 1;
    }

    /**
     * The Association facade for the colour theme only. It logs nothing:
     * why the configuration is invalid is already in the PHP error log.
     */
    private static function association(InstallationPaths $paths): AssociationFacade
    {
        return new AssociationFacade(
            null,
            new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory())),
            new SystemClock(),
            new Security(new NullLogger()),
            new NullLogger(),
            $paths->storageDirectory().'/core/association',
        );
    }

    private static function answer(): void
    {
        $request = Request::fromGlobals();
        Problem::internalError()->toResponse()->send('HEAD' !== $request->method);
    }
}
