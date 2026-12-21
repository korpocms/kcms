<?php

declare(strict_types=1);

namespace KcmsPlugin\Example;

use Kcms\PluginApi\PluginContext;
use Kcms\PluginApi\PluginError;
use Kcms\PluginApi\PluginRequest;

/**
 * The notes of the example plugin in its table plugin_example_note.
 */
final readonly class Notes
{
    private const int MAX_TEXT_LENGTH = 500;

    public function __construct(private PluginContext $context) {}

    /**
     * v1/notes.list: every note, newest first.
     *
     * @return array<string, mixed>
     */
    public function list(PluginRequest $request): array
    {
        if ([] !== $request->body) {
            throw PluginError::badRequest('The request takes no fields.');
        }
        $database = $this->context->database();
        $rows = $database->fetchAll('SELECT id, text, author, created_at FROM '.$database->table('note').' ORDER BY id DESC');

        return ['notes' => array_map(self::note(...), $rows)];
    }

    /**
     * v1/notes.add: stores a note of the caller.
     *
     * @return array<string, mixed>
     */
    public function add(PluginRequest $request): array
    {
        $text = $request->body['text'] ?? null;
        if (!is_string($text) || '' === trim($text) || mb_strlen($text) > self::MAX_TEXT_LENGTH || 1 !== count($request->body)) {
            throw PluginError::badRequest(sprintf('Send {"text": "…"} with 1 to %d characters.', self::MAX_TEXT_LENGTH));
        }
        $database = $this->context->database();
        $table = $database->table('note');
        $createdAt = gmdate('Y-m-d H:i:s');
        $database->execute('INSERT INTO '.$table.' (text, author, created_at) VALUES (?, ?, ?)', [trim($text), $request->userId, $createdAt]);
        $rows = $database->fetchAll('SELECT id, text, author, created_at FROM '.$table.' WHERE id = LAST_INSERT_ID()');
        $this->context->logger()->info('Note added', ['note' => $rows[0]['id'] ?? null]);

        return ['note' => self::note($rows[0] ?? [])];
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return array{id: int, text: string, author: null|string, createdAt: string}
     */
    private static function note(array $row): array
    {
        $author = $row['author'] ?? null;

        return [
            'id' => is_numeric($row['id'] ?? null) ? (int) $row['id'] : 0,
            'text' => is_string($row['text'] ?? null) ? $row['text'] : '',
            'author' => is_string($author) ? $author : null,
            'createdAt' => is_string($row['created_at'] ?? null) ? str_replace(' ', 'T', $row['created_at']).'Z' : '',
        ];
    }
}
