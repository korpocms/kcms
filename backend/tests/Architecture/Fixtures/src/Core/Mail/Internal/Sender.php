<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

final readonly class Sender
{
    public function send(string $to): bool
    {
        // Allowed: mail functions in Mail/Internal.
        return mail($to, 'Subject', 'Body');
    }

    public function connect(): void
    {
        // Forbidden: Mail/Internal sends mail, but opens no sockets itself.
        stream_socket_client('tcp://mail.example.org:587');
    }
}
