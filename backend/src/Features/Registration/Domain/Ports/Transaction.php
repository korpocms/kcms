<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Ports;

/**
 * One database transaction, which every feature's writes of this request
 * join while it is open. The caller commits it after a success and rolls
 * it back otherwise, also when a bug unwinds the work.
 */
interface Transaction
{
    #[\NoDiscard]
    public function begin(): ?BeginTransactionFailure;

    #[\NoDiscard]
    public function commit(): ?CommitTransactionFailure;

    /**
     * Undoes the writes since begin(), if the transaction is still open.
     * A failure is logged, as the caller can do nothing about it.
     */
    public function rollBack(): void;
}
