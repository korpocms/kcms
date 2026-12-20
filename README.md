# KCMS

KCMS, the Korporations-CMS, is a content management system for German
student associations (Studentenverbindungen, also called Korporationen).
It brings together what an association needs to run: a public website,
the member directory with addresses, shared files, event photos, and room
reservations. Each association runs its own instance on ordinary,
inexpensive web hosting, keeps its data in its own hands, and can add
features through plugins.

## Getting Started

You need [Docker](https://docs.docker.com/get-docker/).

```sh
cp .env.example .env
docker compose up --build
```

Open the public site at <http://localhost:5173/> and the application at
<http://localhost:5173/app/>.

## Contributing

Report bugs and suggest features in the [issue tracker](../../issues).
Read [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup, quality
checks, and contribution guidelines.

## License

KCMS is free software: you can redistribute it and modify it under the
terms of the [GNU Affero General Public License](LICENSE) as published by
the Free Software Foundation, either version 3 of the License, or (at your
option) any later version.
