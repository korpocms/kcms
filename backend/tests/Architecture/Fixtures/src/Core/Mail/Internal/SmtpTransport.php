<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

use PHPMailer\PHPMailer\PHPMailer;

// Allowed: the Mail Internal unit uses PHPMailer.
final readonly class SmtpTransport
{
    public function __construct(public PHPMailer $mailer) {}
}
