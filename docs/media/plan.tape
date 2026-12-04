# Renders the README demo and its text copy. From the repository root: vhs docs/media/plan.tape
# The GIF bytes differ on every render; check the demo with: git diff --exit-code docs/media/plan.txt
# It clones the committed HEAD into /tmp/harness-demo and runs the plan against an empty HOME there, so the GIF
# shows no real home directory and the plan writes nothing.
Output docs/media/plan.gif
Output docs/media/plan.txt

Set Shell "bash"
Set FontSize 14
Set Width 1200
Set Height 640
Set Padding 16
Set TypingSpeed 50ms

Hide
Type "export MISE_DATA_DIR=${MISE_DATA_DIR:-$HOME/.local/share/mise} && rm -rf /tmp/harness-demo && mkdir -p /tmp/harness-demo/home && git clone -q . /tmp/harness-demo/harness && cd /tmp/harness-demo/harness && export HOME=/tmp/harness-demo/home PS1='$ ' && mise trust -q && clear"
Enter
Sleep 3s
Show

Type "mise run plan"
Sleep 500ms
Enter
Sleep 6s
