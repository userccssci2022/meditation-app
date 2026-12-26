#!/bin/bash
# usage: index-voice.sh [voice|voice2|voice3]. Writes audio/<folder>/index.json: clip hash -> length in seconds
cd "$(dirname "$0")/../audio/${1:-voice}" && ls *.mp3 | xargs -P4 -I{} sh -c 'echo "{} $(ffprobe -v error -show_entries format=duration -of csv=p=0 {})"' | sort | awk 'BEGIN{printf "{"}{sub(".mp3","",$1);printf "%s\"%s\":%.2f",(NR>1?",":""),$1,$2}END{print "}"}' > index.json
