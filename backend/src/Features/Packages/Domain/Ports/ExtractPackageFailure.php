<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a package archive was not extracted (ADR 014). Nothing is extracted
 * before every entry has passed its checks.
 *
 * @phpstan-sealed ExtractPackageError|ArchiveLimitExceeded|ArchiveEntryRejected|ArchiveEntryOutsideRoleDirectories|ExtractDirectoryFailed
 */
interface ExtractPackageFailure extends Failure {}
