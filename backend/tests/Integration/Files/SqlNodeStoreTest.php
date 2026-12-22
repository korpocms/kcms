<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\Features\Files\DataAccess\SqlNodeStore;
use Kcms\Features\Files\Domain\Model\Grant;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodeKind;
use Kcms\Features\Files\Domain\Model\NodeName;
use Kcms\Features\Files\Domain\Model\NodePath;
use Kcms\Features\Files\Domain\Ports\ChildByKeyFailure;
use Kcms\Features\Files\Domain\Ports\InsertNodeFailure;
use Kcms\Features\Files\Domain\Ports\PathFailure;
use Kcms\Features\Files\Domain\Ports\UpdateNodeFailure;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * The tree of the Dateiablage in MariaDB or MySQL (ADR 040): a path is
 * one recursive query with the grants of its directories, and names are
 * unique per directory, roots included, without regard to letter case.
 * The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class SqlNodeStoreTest extends DatabaseTestCase
{
    private const string SENIOR = 'semesters.position:senior';

    private const string BURSCH = 'members.status:bursch';

    private SqlNodeStore $store;

    private string $suffix;

    /** @var list<string> */
    private array $created = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->store = new SqlNodeStore($this->persistence, new NullLogger());
        $this->suffix = bin2hex(random_bytes(4));
    }

    protected function tearDown(): void
    {
        foreach (array_reverse($this->created) as $id) {
            $this->persistence->connection()->executeStatement('DELETE FROM files_node WHERE id = ?', [$id]);
        }
        parent::tearDown();
    }

    public function testAPathRunsFromTheRootWithTheGrantsOfItsDirectories(): void
    {
        $root = $this->insert(null, 'Vorstand', [new Grant(self::SENIOR, Level::Write), new Grant(self::BURSCH, Level::Read)]);
        $child = $this->insert($root, 'Protokolle', [new Grant(self::SENIOR, Level::Write)]);
        $file = $this->insert($child, 'Convent.pdf', kind: NodeKind::File);

        $path = $this->store->path($file);

        self::assertInstanceOf(NodePath::class, $path);
        self::assertSame([$root, $child, $file], array_map(static fn (Node $node): string => $node->id, $path->nodes));
        self::assertEquals([self::SENIOR => Level::Write, self::BURSCH => Level::Read], $path->grants[$root] ?? null);
        self::assertSame([self::SENIOR => Level::Write], $path->grants[$child] ?? null);
        self::assertArrayNotHasKey($file, $path->grants, 'Files carry no grants.');
        self::assertSame(['application/pdf', 4], [$path->node()->mediaType, $path->node()->size]);
        self::assertSame([$root, $child], array_map(static fn ($step): string => $step->directoryId, $path->parentSteps()));
    }

    public function testAnUnknownNodeHasNoPath(): void
    {
        self::assertSame(PathFailure::NotFound, $this->store->path('00000000-0000-4000-8000-00000000f11e'));
    }

    public function testChildrenAreTheDirectAndOnlyTheDirectNodes(): void
    {
        $root = $this->insert(null, 'Fuchsmajor');
        $child = $this->insert($root, 'Fuxenstunden');
        $this->insert($child, 'Wappen.png', kind: NodeKind::File);

        $children = $this->store->children($root);
        self::assertIsArray($children);
        self::assertSame([$child], array_map(static fn (Node $node): string => $node->id, $children));

        $roots = $this->store->children(null);
        self::assertIsArray($roots);
        self::assertContains($root, array_map(static fn (Node $node): string => $node->id, $roots));
        self::assertNotContains($child, array_map(static fn (Node $node): string => $node->id, $roots));
    }

    public function testNamesAreUniquePerDirectoryWithoutRegardToCase(): void
    {
        $root = $this->insert(null, 'Kasse');
        $this->insert($root, 'Haushalt.xlsx', kind: NodeKind::File);

        self::assertSame(InsertNodeFailure::NameTaken, $this->store->insert(self::node(self::id(), $root, 'HAUSHALT.XLSX', NodeKind::File)));
        self::assertSame(InsertNodeFailure::NameTaken, $this->store->insert(self::node(self::id(), null, 'KASSE'.$this->suffix)), 'Two roots may not share a name either.');
        $this->insert($root, 'Haushält.xlsx', kind: NodeKind::File);
        $other = $this->insert(null, 'Bierwart');
        $this->insert($other, 'Haushalt.xlsx', kind: NodeKind::File);
    }

    public function testChildrenAreFoundByTheirNameKey(): void
    {
        $root = $this->insert(null, 'Archiv');
        $file = $this->insert($root, 'Chronik.pdf', kind: NodeKind::File);

        $found = $this->store->childByKey($root, self::parse('CHRONIK.PDF')->key());
        self::assertInstanceOf(Node::class, $found);
        self::assertSame($file, $found->id);
        self::assertSame(ChildByKeyFailure::NotFound, $this->store->childByKey($root, self::parse('Chrönik.pdf')->key()));

        $foundRoot = $this->store->childByKey(null, self::parse('archiv'.$this->suffix)->key());
        self::assertInstanceOf(Node::class, $foundRoot);
        self::assertSame($root, $foundRoot->id);
    }

    public function testAnUpdateKeepsTheNamesUnique(): void
    {
        $root = $this->insert(null, 'Senior');
        $first = $this->insert($root, 'Rede.docx', kind: NodeKind::File);
        $this->insert($root, 'Gruß.docx', kind: NodeKind::File);
        $path = $this->store->path($first);
        self::assertInstanceOf(NodePath::class, $path);
        $node = $path->node();

        self::assertSame(UpdateNodeFailure::NameTaken, $this->store->update(new Node($node->id, $node->parentId, $node->kind, self::parse('gruß.DOCX'), $node->mediaType, $node->size, $node->createdBy, $node->createdAt, 'u-2', $node->updatedAt)));
        self::assertNull($this->store->update(new Node($node->id, $node->parentId, $node->kind, self::parse('Festrede.docx'), $node->mediaType, 7, $node->createdBy, $node->createdAt, 'u-2', $node->updatedAt)));

        $changed = $this->store->path($first);
        self::assertInstanceOf(NodePath::class, $changed);
        self::assertSame(['Festrede.docx', 7, 'u-2'], [$changed->node()->name->value(), $changed->node()->size, $changed->node()->updatedBy]);
    }

    /**
     * @param list<Grant> $grants
     */
    private function insert(?string $parentId, string $name, array $grants = [], NodeKind $kind = NodeKind::Directory): string
    {
        $id = self::id();
        // Roots carry a suffix, so a run does not collide with roots of the development data.
        self::assertNull($this->store->insert(self::node($id, $parentId, null === $parentId ? $name.$this->suffix : $name, $kind), $grants));
        $this->created[] = $id;

        return $id;
    }

    private static function node(string $id, ?string $parentId, string $name, NodeKind $kind = NodeKind::Directory): Node
    {
        $now = new \DateTimeImmutable('2026-12-22 10:00:00');
        $file = NodeKind::File === $kind;

        return new Node($id, $parentId, $kind, self::parse($name), $file ? 'application/pdf' : null, $file ? 4 : null, 'u-1', $now, 'u-1', $now);
    }

    private static function parse(string $raw): NodeName
    {
        $name = NodeName::parse($raw);
        self::assertInstanceOf(NodeName::class, $name);

        return $name;
    }

    private static function id(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0F) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3F) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }
}
