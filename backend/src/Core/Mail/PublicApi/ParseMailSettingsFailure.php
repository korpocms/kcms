<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why mail settings were refused: a value, or one of the headers.
 *
 * @phpstan-sealed MailSettingsInvalid|MailHeaderRefused
 */
interface ParseMailSettingsFailure extends Failure {}
