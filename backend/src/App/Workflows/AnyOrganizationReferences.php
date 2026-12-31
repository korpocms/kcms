<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Organizations\Domain\Extensions\OrganizationReferences;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;

/**
 * The references of several features as one: an organization is referred
 * to as soon as one of them refers to it. If none does but one could not
 * tell, the answer is that failure, so the register never deletes an
 * organization that may still be in use.
 */
final readonly class AnyOrganizationReferences implements OrganizationReferences
{
    /**
     * @param list<OrganizationReferences> $references
     */
    public function __construct(private array $references) {}

    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        $answer = false;
        foreach ($this->references as $references) {
            $refers = $references->refersTo($organizationId);
            if (true === $refers) {
                return true;
            }
            if ($refers instanceof RefersToFailure) {
                $answer = $refers;
            }
        }

        return $answer;
    }
}
