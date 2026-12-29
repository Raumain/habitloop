#!/usr/bin/env bash
# Lance le dashboard local HabitLoop.
exec node "$(cd "$(dirname "$0")" && pwd)/dashboard/server.mjs" "$@"
