# Fluence

Live at https://trixwotel.github.io/Fluence/

## Branches

Every branch is one part of the site. A push to any of them puts the whole site back together and deploys it. The workflow that does that is .github/workflows/pages.yml on this branch, and every other branch's copy of that file only asks this one to deploy, since this is the branch the site's deploy rules allow. A new subject needs adding to that file here, and nowhere else.

## License

Apache License 2.0, see LICENSE. The geography map comes from Natural Earth (public domain).
