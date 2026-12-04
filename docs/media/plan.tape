# Renders the README demo. From the repository root: vhs docs/media/plan.tape
# Render again when the plan's output changes. No render is byte-stable: GIF frames follow a wall-clock timer, and
# a .txt output snapshots the screen right after each command, so it varies with output timing (vhs #417).
# It clones the committed HEAD into a new /tmp/harness-demo (the shell exits, so nothing later runs, if that path exists) and runs the
# plan with an empty HOME and no inherited agent or XDG directories, so no real path reaches the GIF. A plan that
# fails out of view, under a second empty HOME (the Claude CLI it calls creates ~/.claude.json), ends the shell
# before anything is shown; a conflict can print host paths. Once it has
# created that directory, it removes only that directory, at the end or when the shell exits early.
Output docs/media/plan.gif

Set Shell "bash"
Set FontSize 14
Set Width 1200
Set Height 640
Set Padding 16
Set TypingSpeed 50ms
Set CursorBlink false

Hide
Type "{ export MISE_DATA_DIR=${MISE_DATA_DIR:-$HOME/.local/share/mise} && mkdir /tmp/harness-demo && trap 'rm -rf /tmp/harness-demo' EXIT && mkdir /tmp/harness-demo/home && git clone -q . /tmp/harness-demo/harness && cd /tmp/harness-demo/harness && unset CLAUDE_CONFIG_DIR CODEX_HOME XDG_CONFIG_HOME XDG_STATE_HOME XDG_DATA_HOME XDG_CACHE_HOME && export HOME=/tmp/harness-demo/home PS1='$ ' && mise trust -q && mkdir /tmp/harness-demo/check && HOME=/tmp/harness-demo/check mise run plan >/dev/null 2>&1 && clear; } || exit 1"
Enter
Sleep 3s
Show

Type "mise run plan | grep -v ' skill: '"
Sleep 500ms
Enter
Sleep 6s

Hide
Type "cd / && rm -rf /tmp/harness-demo"
Enter
Sleep 1s
