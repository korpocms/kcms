# Publishing Checklist

The repository is developed privately and published once it reaches a
usable state. The public repository starts with a single commit that
contains the current tree and none of the private history.

Work through this list before the first public push. Keep any notes that
name people, such as the list of contributor names to search for,
outside the repository.

## 1. Review the Content

The public commit drops the history but keeps every file as it is.
Personal data in file contents survives the squash.

- [ ] Search the tree for the names, user names, handles, and email
  addresses of every contributor. Remove each hit that should not be
  public.
- [ ] Search for absolute paths from personal machines, such as
  `/Users/` or `/home/`, in configuration files, snapshots, and test
  output.
- [ ] Check ADRs and PRDs: decision makers and revision history authors
  read "Project stakeholders", not personal names.
- [ ] Check code comments for personal markers such as `TODO(name)`.
- [ ] Check test fixtures, seed data, and Playwright screenshot
  baselines for personal or real-world data.
- [ ] Remove internal host names, IP addresses, and domains of private
  test environments.
- [ ] Check `docs/research/` and other working notes for content that
  is only meant for the core team.

```sh
git grep -n -i -e 'name-1' -e 'handle-1' -e 'email-1@'   # one -e per term
git grep -n -e '/Users/' -e '/home/'
git grep -n -E '([0-9]{1,3}\.){3}[0-9]{1,3}'
```

## 2. Check Secrets

- [ ] No `.env` file, private key, certificate, token, or password is
  tracked. Only `.env.example` holds settings, with placeholder values.
- [ ] No signing key, SFTP key, or deployment configuration from
  private tooling is tracked.
- [ ] Secrets that were ever committed to the private history are
  rotated, even though the public commit no longer contains them.

```sh
git grep -n -I -e 'PRIVATE KEY' -e 'password' -e 'secret' -e 'token'
```

## 3. Check Licensing

- [ ] Every contributor to the private history has agreed that their
  contributions are published under the
  [GNU Affero General Public License v3.0](../LICENSE) and has confirmed
  that they have the right to do so. Keep this record privately.
- [ ] Third-party code, assets, and agent skills in the tree, such as
  `.agents/skills/`, have licenses that allow redistribution, and the
  required notices are included.
- [ ] Copyright and author fields in `LICENSE`, `composer.json`, and
  `package.json` name only people who agreed to be named.

## 4. Create the Public Commit

Build the public commit in a new repository from an export of the
tree. A new repository contains no objects from the private history, so
nothing old can be pushed by accident.

```sh
git -C /path/to/private-repo status --short   # must be empty
mkdir /path/to/public-repo
git -C /path/to/private-repo archive main | tar -x -C /path/to/public-repo
cd /path/to/public-repo
git init --initial-branch=main
git config user.name "Publishing Name"
git config user.email "publishing-address@example.com"
git add -A
git commit -m "🎉 Initial public release"
```

- [ ] The export comes from the reviewed state of `main`. `git archive`
  includes only tracked files, so ignored and untracked files stay
  behind.
- [ ] Author and committer of the commit are the publishing identity.
  The commit message carries no `Co-Authored-By` or other trailers that
  name people.
- [ ] The new repository holds exactly one commit and no tags:

```sh
git rev-list --all --count                      # 1
git tag                                         # empty
git log --format='%an <%ae> | %cn <%ce>'        # publishing identity only
```

## 5. Push to the Public Remote

- [ ] Create a new, empty repository on GitHub without a README,
  license, or `.gitignore`, so its history starts with the pushed
  commit.
- [ ] Add the GitHub remote only to the new repository, never to the
  private one. Push only `main`:

```sh
git remote add origin git@github.com:OWNER/kcms.git
git push origin main
```

- [ ] Never push branches or tags from the private repository to GitHub.
  Once pushed, old commits stay reachable by their hash, in forks, and
  in caches, even after a force-push.

## 6. After Publishing

- [ ] Check the GitHub Actions workflows on the public repository: they
  run without private secrets or private hosts.
- [ ] Continue development in the public repository. Archive the private
  repository and keep it private.
- [ ] Packages published to update repositories before this point
  were built from the private history. Check that they contain no
  repository metadata and no personal data, or remove them.
