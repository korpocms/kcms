<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

final readonly class WrapperRestorer
{
    public function restore(): void
    {
        // Forbidden: changing stream wrappers, even in Network/Internal.
        stream_wrapper_restore('https');
        stream_wrapper_unregister('phar');
        stream_register_wrapper('kcms', self::class);
    }
}
