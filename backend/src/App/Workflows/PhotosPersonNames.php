<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Files\Domain\Extensions\NamesOfFailure as FilesNamesOfFailure;
use Kcms\Features\Photos\Domain\Extensions\NamesOfFailure;
use Kcms\Features\Photos\Domain\Extensions\PersonNames;

/**
 * The names of the accounts that uploaded photos, named the same way as
 * the people of the Dateiablage: the linked member's name, otherwise the
 * account's display name, and "Unbekannt" for an account that no longer
 * exists.
 */
final readonly class PhotosPersonNames implements PersonNames
{
    public function __construct(private FilesPersonNames $names) {}

    #[\NoDiscard]
    public function namesOf(array $userRefs): array|NamesOfFailure
    {
        $names = $this->names->namesOf($userRefs);

        return $names instanceof FilesNamesOfFailure ? NamesOfFailure::Failed : $names;
    }
}
