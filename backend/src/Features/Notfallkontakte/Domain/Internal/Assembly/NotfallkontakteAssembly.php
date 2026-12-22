<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Notfallkontakte\DataAccess\SqlContactStore;
use Kcms\Features\Notfallkontakte\Domain\Internal\Contacts;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Notfallkontakte feature (ADR 026).
 */
final class NotfallkontakteAssembly
{
    private ?Contacts $contacts = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
    ) {}

    public function contacts(): Contacts
    {
        return $this->contacts ??= new Contacts(new SqlContactStore($this->persistence, $this->logger));
    }
}
