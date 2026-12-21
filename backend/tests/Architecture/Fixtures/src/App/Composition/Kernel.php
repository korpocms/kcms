<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Result\PublicApi\Unrecoverable;

final readonly class Kernel
{
    /**
     * @param \Closure(): void $work
     */
    public function run(\Closure $work): string
    {
        try {
            $work();
        } catch (\Exception) { // Forbidden: a root of the exception hierarchy.
            return 'failed';
        } catch (Unrecoverable) { // Forbidden: a KCMS type.
            return 'bug';
        }

        try {
            json_decode('{', flags: JSON_THROW_ON_ERROR);
        } catch (\JsonException) { // Allowed: a specific PHP exception.
            return 'not json';
        }

        return $this->guard($work);
    }

    /**
     * @param \Closure(): void $work
     */
    private function guard(\Closure $work): string
    {
        try {
            $work();
        } catch (\Throwable) { // Allowed: the crash handler.
            return 'crashed';
        }

        return 'done';
    }
}
