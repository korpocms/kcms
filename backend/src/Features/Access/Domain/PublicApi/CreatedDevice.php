<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A device that was just added, with what its contacts app asks for. The
 * password is a secret and never available again.
 */
final readonly class CreatedDevice
{
    /**
     * @param string $username the e-mail address of the account; apps ask for a username, the server does not check it
     */
    public function __construct(
        public DeviceView $device,
        public string $username,
        #[\SensitiveParameter]
        public string $password,
    ) {}
}
