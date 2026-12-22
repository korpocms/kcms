<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a mail was not sent: before it reached the server, or because the
 * server could not be reached or refused it.
 *
 * @phpstan-sealed MailNotSent|MailNotDelivered
 */
interface SendMailFailure extends Failure {}
