<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Notfallkontakte\Domain\Model\Contact;
use Kcms\Features\Notfallkontakte\Domain\Ports\ContactsOfMemberFailure;
use Kcms\Features\Notfallkontakte\Domain\Ports\ContactStore;
use Kcms\Features\Notfallkontakte\Domain\Ports\ReplaceContactsFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of notfallkontakte_contact, read and written with plain SQL.
 *
 * A failed statement is logged here, with the details the failures leave
 * out.
 */
final readonly class SqlContactStore implements ContactStore
{
    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function ofMember(string $memberRef): array|ContactsOfMemberFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT id, name, phone, email, comment FROM notfallkontakte_contact WHERE member_ref = ? ORDER BY sort_order',
            [$memberRef],
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Emergency contacts not read', ['failure' => $rows]);

            return ContactsOfMemberFailure::DatabaseFailed;
        }

        return array_map(self::contactOf(...), $rows);
    }

    #[\NoDiscard]
    public function replace(string $memberRef, array $contacts): ?ReplaceContactsFailure
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Emergency contacts not saved', ['exception' => $e]);

            return ReplaceContactsFailure::DatabaseFailed;
        }
        $failure = $this->execute('DELETE FROM notfallkontakte_contact WHERE member_ref = ?', [$memberRef]);
        foreach ($contacts as $order => $contact) {
            $failure ??= $this->execute(
                'INSERT INTO notfallkontakte_contact (id, member_ref, sort_order, name, phone, email, comment) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [$contact->id, $memberRef, $order, $contact->name, $contact->phone, $contact->email, $contact->comment],
            );
        }

        try {
            if (null === $failure) {
                $connection->commit();

                return null;
            }
            $connection->rollBack();
        } catch (DbalException $e) {
            $failure = $e;
            if ($connection->isTransactionActive()) {
                try {
                    $connection->rollBack();
                } catch (DbalException) {
                    // The first error is the one to log.
                }
            }
        }
        $this->logger->error('Emergency contacts not saved', [$failure instanceof DbalException ? 'exception' : 'failure' => $failure]);

        return ReplaceContactsFailure::DatabaseFailed;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function contactOf(array $row): Contact
    {
        $id = $row['id'] ?? null;
        $name = $row['name'] ?? null;
        $phone = $row['phone'] ?? null;
        $email = $row['email'] ?? null;
        $comment = $row['comment'] ?? null;
        if (!is_string($id) || !is_string($name) || !self::isOptionalString($phone) || !self::isOptionalString($email) || !self::isOptionalString($comment)) {
            throw new Unrecoverable('the columns of notfallkontakte_contact are strings or NULL: the query selects them and the schema declares them so');
        }

        return new Contact($id, $name, $phone, $email, $comment);
    }

    /**
     * @phpstan-assert-if-true null|string $value
     */
    private static function isOptionalString(mixed $value): bool
    {
        return null === $value || is_string($value);
    }

    /**
     * @param list<null|int|string> $parameters
     */
    #[\NoDiscard]
    private function execute(string $sql, array $parameters): ?ExecuteStatementFailure
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);

        return $affected instanceof ExecuteStatementFailure ? $affected : null;
    }
}
