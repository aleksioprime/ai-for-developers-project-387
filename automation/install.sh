#!/usr/bin/env bash
set -euo pipefail
npm install --global opencode-ai@1.19.6
revision=$(node -p 'require("./skills-lock.json").skills["to-spec"].commit')
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
mkdir -p .agents/skills
curl --fail --silent --show-error --location --retry 2 "https://codeload.github.com/mattpocock/skills/tar.gz/$revision" |
  tar xz --strip-components=3 -C .agents/skills "skills-$revision/skills/engineering"
for name in to-spec to-tickets implement-spec; do
  test -s ".agents/skills/$name/SKILL.md"
done
