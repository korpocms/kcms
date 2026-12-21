<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a repository index was not accepted (ADR 016). Every case fails
 * closed: nothing from the rejected index is used or stored.
 *
 * @phpstan-sealed IndexRejected|IndexFieldsRejected|IndexPackageRejected|IndexKeyVersionRollback|IndexSequenceRollback|IndexRepositoryMismatch|IndexExpired
 */
interface VerifyIndexFailure extends Failure {}
