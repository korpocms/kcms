<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;

/**
 * The entry of an installation whose paths file or configuration is
 * invalid. The reason is already in the PHP error log; every request is
 * answered with a 500 problem without details, and every cron run ends
 * with exit code 1.
 */
final readonly class FailedBoot implements Entry
{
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
        self::answer();
    }

    public function runCron(): int
    {
        return 1;
    }

    private static function answer(): void
    {
        $request = Request::fromGlobals();
        Problem::internalError()->toResponse()->send('HEAD' !== $request->method);
    }
}
