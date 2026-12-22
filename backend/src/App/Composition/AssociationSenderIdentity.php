<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Mail\PublicApi\SenderIdentity;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\NameFailure;
use Psr\Log\LoggerInterface;

/**
 * The installation's mail comes from the association: its name is the
 * sender's display name and stands in the layout of every mail
 * (ADR 031). Without a name, mails have no display name and the layout
 * names KCMS. So does a name that cannot be read: the mail still goes
 * out, and the log says why it carries no name.
 *
 * It lives in Composition, not Workflows: Workflows may use only
 * cross-cutting core modules, and Mail is a data access module
 * (docs/architecture/dependencies.json).
 */
final readonly class AssociationSenderIdentity implements SenderIdentity
{
    public function __construct(
        private AssociationFacade $association,
        private LoggerInterface $logger,
    ) {}

    public function name(): ?string
    {
        $name = $this->association->name();
        if ($name instanceof NameFailure) {
            $this->logger->warning('Reading the sender name failed', ['failure' => $name]);

            return null;
        }

        return $name->name;
    }
}
